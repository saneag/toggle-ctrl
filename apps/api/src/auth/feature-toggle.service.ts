import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import {
  findActiveFeatureToggle,
  findFeatureToggle,
  requireFeatureToggleAdmin,
  requireFeatureToggleManager,
  requireFeatureToggleMembership,
} from "./feature-toggle-access.util.js";
import { assertSdkKey, ensureSdkKey, generateSdkKey } from "./feature-toggle-sdk-key.util.js";
import {
  featureTogglePageSize,
  featureToggleRetentionMs,
  featureToggleUserInclude,
  readFeatureTogglePatch,
  readFeatureToggleState,
  snapshotFeatureToggle,
  throwOnDuplicateFeatureToggleName,
  toFeatureToggleView,
  toTargetingData,
} from "./feature-toggle.util.js";
import { readEvaluationUser, readTargeting } from "./targeting-validation.util.js";
import { evaluateToggle } from "./targeting.util.js";
import type {
  DeletedFeatureToggleView,
  FeatureToggleAuditView,
  FeatureToggleInput,
  FeatureTogglePageView,
  FeatureToggleState,
} from "./types/feature-toggle.types.js";
import type { SessionUser } from "./types/session-user.js";
import type { EvaluationResult, Targeting } from "./types/targeting.types.js";

export { featureToggleRetentionMs };

@Injectable()
export class FeatureToggleService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, organizationId: string, page = 1): Promise<FeatureTogglePageView> {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10_000) {
      throw new BadRequestException("Feature toggle page must be between 1 and 10,000");
    }
    const where = { organizationId, archivedAt: null };
    const [total, toggles] = await Promise.all([
      this.prisma.featureToggle.count({ where }),
      this.prisma.featureToggle.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * featureTogglePageSize,
        take: featureTogglePageSize + 1,
        include: featureToggleUserInclude,
      }),
    ]);
    return {
      toggles: toggles.slice(0, featureTogglePageSize).map((toggle) => toFeatureToggleView(toggle)),
      page,
      total,
      hasMore: toggles.length > featureTogglePageSize,
    };
  }

  async listDeleted(userId: string, organizationId: string): Promise<DeletedFeatureToggleView[]> {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    const retentionCutoff = new Date(Date.now() - featureToggleRetentionMs);
    const toggles = await this.prisma.featureToggle.findMany({
      where: { organizationId, archivedAt: { gt: retentionCutoff } },
      orderBy: [{ archivedAt: "desc" }, { name: "asc" }],
      include: featureToggleUserInclude,
    });
    return toggles.map((toggle) => ({
      ...toFeatureToggleView(toggle),
      deletedAt: toggle.archivedAt!,
      deletedBy: toggle.archivedBy?.name ?? "Unknown",
    }));
  }

  async create(user: SessionUser, organizationId: string, input: FeatureToggleInput) {
    await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    const state = readFeatureToggleState(input);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const toggle = await tx.featureToggle.create({
          data: {
            organizationId,
            name: state.name,
            description: state.description,
            enabled: state.enabled,
            targeting: toTargetingData(state.targeting),
            createdById: user.id,
            updatedById: user.id,
          },
          include: featureToggleUserInclude,
        });
        await tx.featureToggleAuditEvent.create({
          data: {
            featureToggleId: toggle.id,
            actorId: user.id,
            action: "CREATE",
            afterState: snapshotFeatureToggle(toggle),
          },
        });
        return toFeatureToggleView(toggle);
      });
    } catch (error) {
      throwOnDuplicateFeatureToggleName(error);
      throw error;
    }
  }

  async update(
    user: SessionUser,
    organizationId: string,
    toggleId: string,
    input: FeatureToggleInput,
  ) {
    await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    const existing = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const patch = readFeatureTogglePatch(input);
    const beforeState = snapshotFeatureToggle(existing);
    const afterState = { ...beforeState, ...patch };
    if (JSON.stringify(beforeState) === JSON.stringify(afterState)) {
      return toFeatureToggleView(existing);
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const { targeting, ...fields } = patch;
        const toggle = await tx.featureToggle.update({
          where: { id: toggleId },
          data: {
            ...fields,
            ...(targeting !== undefined ? { targeting: toTargetingData(targeting) } : {}),
            updatedById: user.id,
          },
          include: featureToggleUserInclude,
        });
        await tx.featureToggleAuditEvent.create({
          data: {
            featureToggleId: toggle.id,
            actorId: user.id,
            action:
              patch.enabled !== undefined && Object.keys(patch).length === 1 ? "TOGGLE" : "UPDATE",
            beforeState,
            afterState: snapshotFeatureToggle(toggle),
          },
        });
        return toFeatureToggleView(toggle);
      });
    } catch (error) {
      throwOnDuplicateFeatureToggleName(error);
      throw error;
    }
  }

  async delete(user: SessionUser, organizationId: string, toggleId: string) {
    await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    const existing = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const beforeState = snapshotFeatureToggle(existing);
    return this.prisma.$transaction(async (tx) => {
      const toggle = await tx.featureToggle.update({
        where: { id: toggleId },
        data: {
          archivedAt: new Date(),
          archivedById: user.id,
          enabled: false,
          updatedById: user.id,
        },
        include: featureToggleUserInclude,
      });
      await tx.featureToggleAuditEvent.create({
        data: {
          featureToggleId: toggle.id,
          actorId: user.id,
          action: "DELETE",
          beforeState,
          afterState: snapshotFeatureToggle(toggle),
        },
      });
      return { id: toggle.id, deletedAt: toggle.archivedAt };
    });
  }

  async restore(user: SessionUser, organizationId: string, toggleId: string) {
    await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    const retentionCutoff = new Date(Date.now() - featureToggleRetentionMs);
    const existing = await this.prisma.featureToggle.findFirst({
      where: {
        id: toggleId,
        organizationId,
        archivedAt: { gt: retentionCutoff },
      },
      include: featureToggleUserInclude,
    });
    if (!existing) throw new NotFoundException("Deleted feature toggle is no longer available");

    const beforeState = snapshotFeatureToggle(existing);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const toggle = await tx.featureToggle.update({
          where: { id: toggleId },
          data: {
            archivedAt: null,
            archivedById: null,
            enabled: false,
            updatedById: user.id,
          },
          include: featureToggleUserInclude,
        });
        await tx.featureToggleAuditEvent.create({
          data: {
            featureToggleId: toggle.id,
            actorId: user.id,
            action: "RESTORE",
            beforeState,
            afterState: snapshotFeatureToggle(toggle),
          },
        });
        return toFeatureToggleView(toggle);
      });
    } catch (error) {
      throwOnDuplicateFeatureToggleName(error);
      throw error;
    }
  }

  async history(
    userId: string,
    organizationId: string,
    toggleId: string,
  ): Promise<FeatureToggleAuditView[]> {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    await findFeatureToggle(this.prisma, organizationId, toggleId);
    const events = await this.prisma.featureToggleAuditEvent.findMany({
      where: { featureToggleId: toggleId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: { actor: { select: { name: true } } },
    });
    return events.map((event) => ({
      id: event.id,
      action: event.action,
      actor: event.actor?.name ?? "System",
      beforeState: event.beforeState as FeatureToggleState | null,
      afterState: event.afterState as FeatureToggleState | null,
      createdAt: event.createdAt,
    }));
  }

  async getSdkKey(userId: string, organizationId: string) {
    await requireFeatureToggleAdmin(this.prisma, userId, organizationId);
    const key = await ensureSdkKey(this.prisma, organizationId);
    return { key: key.key, rotatedAt: key.rotatedAt };
  }

  async rotateSdkKey(userId: string, organizationId: string) {
    await requireFeatureToggleAdmin(this.prisma, userId, organizationId);
    const key = generateSdkKey();
    const rotated = await this.prisma.featureToggleSdkKey.upsert({
      where: { organizationId },
      create: { organizationId, key },
      update: { key, rotatedAt: new Date() },
    });
    return { key: rotated.key, rotatedAt: rotated.rotatedAt };
  }

  async listPublic(organizationId: string, sdkKey?: string) {
    await assertSdkKey(this.prisma, organizationId, sdkKey);
    const toggles = await this.prisma.featureToggle.findMany({
      where: { organizationId, archivedAt: null },
      select: { id: true, name: true, description: true, enabled: true },
      orderBy: { name: "asc" },
    });
    return { toggles };
  }

  async evaluatePublic(organizationId: string, sdkKey: string | undefined, body: unknown) {
    await assertSdkKey(this.prisma, organizationId, sdkKey);
    const user = readEvaluationUser((body as { user?: unknown } | null)?.user);
    const toggles = await this.prisma.featureToggle.findMany({
      where: { organizationId, archivedAt: null },
      select: { id: true, name: true, enabled: true, targeting: true },
      orderBy: { name: "asc" },
    });
    const flags: Record<string, EvaluationResult> = {};
    for (const toggle of toggles) {
      flags[toggle.name] = evaluateToggle(
        { ...toggle, targeting: toggle.targeting as Targeting | null },
        user,
      );
    }
    return { flags };
  }

  async evaluateDraft(userId: string, organizationId: string, toggleId: string, body: unknown) {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    const toggle = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const input = (body ?? {}) as { user?: unknown; targeting?: unknown };
    const user = readEvaluationUser(input.user);
    const targeting =
      input.targeting === undefined
        ? (toggle.targeting as Targeting | null)
        : readTargeting(input.targeting);
    return evaluateToggle({ id: toggle.id, enabled: toggle.enabled, targeting }, user);
  }
}
