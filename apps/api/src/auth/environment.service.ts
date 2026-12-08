import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PlanLimitsService } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { RulesCacheService } from "../sdk/rules-cache.service.js";
import { generatePublicId, readEnvironmentName, readProtectedFlag } from "./environment.util.js";
import { isUniqueConstraintError } from "./feature-toggle.util.js";
import { readIds } from "./http.util.js";
import { lockOrganization } from "./organization-lock.util.js";
import { revokeEnvironmentKeys } from "./sdk-key-audit.util.js";
import { generateSdkKey, sdkKeyRecord } from "./sdk-key.util.js";
import type { EnvironmentInput, EnvironmentView } from "./types/environment.types.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

const environmentSelect = {
  id: true,
  publicId: true,
  name: true,
  position: true,
  isProtected: true,
  rulesVersion: true,
  createdAt: true,
  updatedAt: true,
} as const;

const duplicateNameMessage = "An environment with this name already exists";

@Injectable()
export class EnvironmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rulesCache: RulesCacheService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async list(userId: string, organizationId: string): Promise<EnvironmentView[]> {
    await requireWorkspaceRole(this.prisma, userId, organizationId);
    return this.prisma.environment.findMany({
      where: { organizationId },
      orderBy: { position: "asc" },
      select: environmentSelect,
    });
  }

  async create(
    userId: string,
    organizationId: string,
    input: EnvironmentInput,
  ): Promise<EnvironmentView> {
    await this.requireAdmin(userId, organizationId);
    const name = readEnvironmentName(input.name);
    const isProtected =
      input.isProtected === undefined ? false : readProtectedFlag(input.isProtected);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockOrganization(tx, organizationId);
        await this.planLimits.assertCanCreate("environments", { organizationId }, tx);
        const last = await tx.environment.aggregate({
          where: { organizationId },
          _max: { position: true },
        });
        const environment = await tx.environment.create({
          data: {
            organizationId,
            name,
            isProtected,
            publicId: generatePublicId(),
            position: (last._max.position ?? -1) + 1,
          },
          select: environmentSelect,
        });
        await tx.sdkKey.create({
          data: {
            environmentId: environment.id,
            ...sdkKeyRecord(generateSdkKey("CLIENT"), userId),
          },
        });
        const toggles = await tx.featureToggle.findMany({
          where: { organizationId },
          select: { id: true },
        });
        if (toggles.length) {
          await tx.featureToggleEnvironmentState.createMany({
            data: toggles.map((toggle) => ({
              featureToggleId: toggle.id,
              environmentId: environment.id,
              enabled: false,
              updatedById: userId,
            })),
          });
        }
        return environment;
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new ConflictException(duplicateNameMessage);
      throw error;
    }
  }

  async update(
    userId: string,
    organizationId: string,
    environmentId: string,
    input: EnvironmentInput,
  ): Promise<EnvironmentView> {
    await this.requireAdmin(userId, organizationId);
    await this.find(organizationId, environmentId);
    const data: { name?: string; isProtected?: boolean; rulesVersion?: { increment: number } } = {};
    if (input.name !== undefined) data.name = readEnvironmentName(input.name);
    if (input.isProtected !== undefined) data.isProtected = readProtectedFlag(input.isProtected);
    if (!Object.keys(data).length) {
      throw new BadRequestException("At least one environment field is required");
    }
    // The name is part of the SDK rules, so a rename changes their ETag.
    if (data.name !== undefined) data.rulesVersion = { increment: 1 };
    try {
      const updated = await this.prisma.environment.update({
        where: { id: environmentId },
        data,
        select: environmentSelect,
      });
      this.rulesCache.invalidate([environmentId]);
      return updated;
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new ConflictException(duplicateNameMessage);
      throw error;
    }
  }

  async reorder(userId: string, organizationId: string, input: { ids?: unknown }) {
    await this.requireAdmin(userId, organizationId);
    const ids = readIds(input.ids, "Environment ID");
    const existing = await this.prisma.environment.findMany({
      where: { organizationId },
      select: { id: true },
    });
    const sameSet =
      ids.length === existing.length && existing.every((item) => ids.includes(item.id));
    if (!sameSet) {
      throw new BadRequestException("Order must list every environment in this workspace once");
    }
    await this.prisma.$transaction(
      ids.map((id, position) =>
        this.prisma.environment.update({ where: { id }, data: { position } }),
      ),
    );
    return this.list(userId, organizationId);
  }

  async delete(
    userId: string,
    organizationId: string,
    environmentId: string,
    input: { name?: unknown },
  ) {
    await this.requireAdmin(userId, organizationId);
    const environment = await this.find(organizationId, environmentId);
    if (input.name !== environment.name) {
      throw new BadRequestException("Type the environment name to confirm deletion");
    }
    const result = await this.prisma.$transaction(async (tx) => {
      await lockOrganization(tx, organizationId);
      const count = await tx.environment.count({ where: { organizationId } });
      if (count <= 1) {
        throw new HttpException("The last environment cannot be deleted", HttpStatus.CONFLICT);
      }
      await revokeEnvironmentKeys(tx, organizationId, environmentId, userId);
      await tx.environment.delete({ where: { id: environmentId } });
      const remaining = await tx.environment.findMany({
        where: { organizationId },
        orderBy: { position: "asc" },
        select: { id: true },
      });
      for (const [position, item] of remaining.entries()) {
        await tx.environment.update({ where: { id: item.id }, data: { position } });
      }
      return { id: environmentId };
    });
    this.rulesCache.invalidate([environmentId]);
    return result;
  }

  private async requireAdmin(userId: string, organizationId: string): Promise<void> {
    const { role } = await requireWorkspaceRole(this.prisma, userId, organizationId);
    if (role !== "ADMIN") {
      throw new ForbiddenException("Admin access is required");
    }
    await this.planLimits.assertWritable(organizationId);
  }

  private async find(organizationId: string, environmentId: string) {
    const environment = await this.prisma.environment.findFirst({
      where: { id: environmentId, organizationId },
      select: environmentSelect,
    });
    if (!environment) throw new NotFoundException("Environment not found");
    return environment;
  }
}
