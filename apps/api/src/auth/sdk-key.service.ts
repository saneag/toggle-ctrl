import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { recordSdkKeyEvent } from "./sdk-key-audit.util.js";
import { readAllowedOrigins } from "./sdk-key-origin.util.js";
import {
  fullClientKey,
  generateSdkKey,
  isKeyActive,
  rotationGraceMs,
  sdkKeyRecord,
} from "./sdk-key.util.js";
import type {
  CreatedSdkKeyView,
  RotatedSdkKeyView,
  SdkKeyInput,
  SdkKeyKind,
  SdkKeyRotateInput,
  SdkKeyView,
} from "./types/sdk-key.types.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

const labelMaxLength = 60;

const keyInclude = { createdBy: { select: { name: true } } } as const;

type KeyRow = {
  id: string;
  keyId: string;
  type: SdkKeyKind;
  label: string | null;
  secret: string | null;
  secretHint: string;
  allowedOrigins: string[];
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  usedFromBrowserAt: Date | null;
  createdAt: Date;
  createdBy: { name: string } | null;
};

function toView(row: KeyRow): SdkKeyView {
  return {
    id: row.id,
    keyId: row.keyId,
    type: row.type,
    label: row.label,
    key: row.type === "CLIENT" && row.secret ? fullClientKey(row.keyId, row.secret) : null,
    secretHint: row.secretHint,
    allowedOrigins: row.allowedOrigins,
    expiresAt: row.expiresAt,
    lastUsedAt: row.lastUsedAt,
    usedFromBrowser: row.usedFromBrowserAt !== null,
    createdBy: row.createdBy?.name ?? null,
    createdAt: row.createdAt,
  };
}

function readKeyType(value: unknown): SdkKeyKind {
  if (value !== "CLIENT" && value !== "SERVER") {
    throw new BadRequestException("Key type must be CLIENT or SERVER");
  }
  return value;
}

function readLabel(value: unknown): string | null {
  if (value === null) return null;
  const label = typeof value === "string" ? value.trim() : "";
  if (!label || label.length > labelMaxLength) {
    throw new BadRequestException(`Label must be 1 to ${labelMaxLength} characters`);
  }
  return label;
}

function readOriginsFor(type: SdkKeyKind, value: unknown): string[] {
  if (type === "SERVER" && value !== undefined) {
    throw new BadRequestException("Allowed origins only apply to client keys");
  }
  return readAllowedOrigins(value);
}

function readImmediately(value: unknown): boolean {
  if (value === undefined) return false;
  if (typeof value !== "boolean") {
    throw new BadRequestException("Immediately must be true or false");
  }
  return value;
}

@Injectable()
export class SdkKeyService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, organizationId: string, environmentId: string) {
    await requireWorkspaceRole(this.prisma, userId, organizationId);
    await this.requireEnvironment(organizationId, environmentId);
    const now = new Date();
    const rows = await this.prisma.sdkKey.findMany({
      where: {
        environmentId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: "asc" },
      include: keyInclude,
    });
    return rows.map(toView);
  }

  async create(
    userId: string,
    organizationId: string,
    environmentId: string,
    input: SdkKeyInput,
  ): Promise<CreatedSdkKeyView> {
    await this.requireAdmin(userId, organizationId);
    await this.requireEnvironment(organizationId, environmentId);
    const type = readKeyType(input.type);
    const label = input.label === undefined ? null : readLabel(input.label);
    const allowedOrigins = readOriginsFor(type, input.allowedOrigins);
    const created = generateSdkKey(type);
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.sdkKey.create({
        data: { environmentId, ...sdkKeyRecord(created, userId, { label, allowedOrigins }) },
        include: keyInclude,
      });
      await recordSdkKeyEvent(tx, {
        organizationId,
        environmentId,
        keyId: created.keyId,
        type,
        action: "CREATE",
        actorId: userId,
      });
      return saved;
    });
    return { ...toView(row), key: created.key };
  }

  async update(
    userId: string,
    organizationId: string,
    environmentId: string,
    id: string,
    input: SdkKeyInput,
  ): Promise<SdkKeyView> {
    await this.requireAdmin(userId, organizationId);
    const key = await this.findActiveKey(organizationId, environmentId, id);
    const data: { label?: string | null; allowedOrigins?: string[] } = {};
    if (input.label !== undefined) data.label = readLabel(input.label);
    if (input.allowedOrigins !== undefined) {
      data.allowedOrigins = readOriginsFor(key.type, input.allowedOrigins);
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException("A label or allowed origins are required");
    }
    const row = await this.prisma.sdkKey.update({ where: { id }, data, include: keyInclude });
    return toView(row);
  }

  async rotate(
    userId: string,
    organizationId: string,
    environmentId: string,
    id: string,
    input: SdkKeyRotateInput,
  ): Promise<RotatedSdkKeyView> {
    await this.requireAdmin(userId, organizationId);
    const immediately = readImmediately(input.immediately);
    const old = await this.findActiveKey(organizationId, environmentId, id);
    const now = new Date();
    const previousExpiresAt = immediately ? now : new Date(now.getTime() + rotationGraceMs);
    const created = generateSdkKey(old.type);
    const row = await this.prisma.$transaction(async (tx) => {
      const retired = await tx.sdkKey.updateMany({
        where: { id, revokedAt: null, expiresAt: null },
        data: immediately ? { revokedAt: now } : { expiresAt: previousExpiresAt },
      });
      if (retired.count === 0) {
        throw new ConflictException("This key is already being replaced");
      }
      const saved = await tx.sdkKey.create({
        data: {
          environmentId,
          ...sdkKeyRecord(created, userId, {
            label: old.label,
            allowedOrigins: old.allowedOrigins,
          }),
        },
        include: keyInclude,
      });
      const event = { organizationId, environmentId, type: old.type, actorId: userId };
      await recordSdkKeyEvent(tx, { ...event, keyId: old.keyId, action: "ROTATE" });
      await recordSdkKeyEvent(tx, { ...event, keyId: created.keyId, action: "CREATE" });
      return saved;
    });
    return { key: { ...toView(row), key: created.key }, previousExpiresAt };
  }

  async revoke(userId: string, organizationId: string, environmentId: string, id: string) {
    await this.requireAdmin(userId, organizationId);
    const key = await this.findActiveKey(organizationId, environmentId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.sdkKey.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordSdkKeyEvent(tx, {
        organizationId,
        environmentId,
        keyId: key.keyId,
        type: key.type,
        action: "REVOKE",
        actorId: userId,
      });
    });
    return { id };
  }

  async revokeLegacy(userId: string, organizationId: string) {
    await this.requireAdmin(userId, organizationId);
    const { count } = await this.prisma.featureToggleSdkKey.deleteMany({
      where: { organizationId },
    });
    return { revoked: count > 0 };
  }

  private async requireAdmin(userId: string, organizationId: string): Promise<void> {
    const { role } = await requireWorkspaceRole(this.prisma, userId, organizationId);
    if (role !== "ADMIN") throw new ForbiddenException("Admin access is required");
  }

  private async requireEnvironment(organizationId: string, environmentId: string) {
    const environment = await this.prisma.environment.findFirst({
      where: { id: environmentId, organizationId },
      select: { id: true },
    });
    if (!environment) throw new NotFoundException("Environment not found");
  }

  private async findActiveKey(organizationId: string, environmentId: string, id: string) {
    await this.requireEnvironment(organizationId, environmentId);
    const key = await this.prisma.sdkKey.findFirst({ where: { id, environmentId } });
    if (!key || !isKeyActive(key, new Date())) throw new NotFoundException("Key not found");
    return key;
  }
}
