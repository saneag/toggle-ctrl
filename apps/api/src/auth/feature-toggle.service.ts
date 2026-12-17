import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { type EvaluationResult, type Targeting, evaluateToggle } from "@toggle-ctrl/evaluator";

import type { Prisma } from "../generated/prisma/client.js";
import { PlanLimitsService } from "../plans/plan-limits.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { RulesCacheService } from "../sdk/rules-cache.service.js";
import {
  canChangeEnvironmentState,
  canDeleteToggle,
  pickDefaultEnvironment,
} from "./environment.util.js";
import {
  findActiveFeatureToggle,
  findFeatureToggle,
  requireFeatureToggleManager,
  requireFeatureToggleMembership,
} from "./feature-toggle-access.util.js";
import { assertSdkKey } from "./feature-toggle-sdk-key.util.js";
import {
  featureTogglePageSize,
  featureToggleRetentionMs,
  featureToggleUserInclude,
  readEnvironmentStatePatch,
  readFeatureToggleFields,
  readFeatureToggleListFilters,
  readFeatureTogglePatch,
  snapshotFeatureToggle,
  throwOnDuplicateFeatureToggleName,
  toFeatureToggleView,
  toTargetingData,
} from "./feature-toggle.util.js";
import { readId, readIds } from "./http.util.js";
import { lockOrganization } from "./organization-lock.util.js";
import { readEvaluationUser, readTargeting } from "./targeting-validation.util.js";
import type { EnvironmentSummary } from "./types/environment.types.js";
import type {
  DeletedFeatureToggleView,
  FeatureToggleAuditView,
  FeatureToggleEnvironmentInput,
  FeatureToggleInput,
  FeatureToggleListFilters,
  FeatureTogglePageView,
  FeatureToggleSnapshot,
} from "./types/feature-toggle.types.js";
import type { MemberRole } from "./types/member-directory.js";
import type { SessionUser } from "./types/session-user.js";

export { featureToggleRetentionMs };

const environmentSummarySelect = {
  id: true,
  name: true,
  position: true,
  isProtected: true,
} as const;

@Injectable()
export class FeatureToggleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rulesCache: RulesCacheService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async list(
    userId: string,
    organizationId: string,
    page = 1,
    environmentId?: string,
    filters: FeatureToggleListFilters = {},
  ): Promise<FeatureTogglePageView> {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10_000) {
      throw new BadRequestException("Feature toggle page must be between 1 and 10,000");
    }
    const environment = await this.resolveEnvironment(organizationId, environmentId);
    const where = {
      organizationId,
      archivedAt: null,
      ...readFeatureToggleListFilters(filters, environment.id),
    };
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
      toggles: toggles
        .slice(0, featureTogglePageSize)
        .map((toggle) => toFeatureToggleView(toggle, environment.id)),
      page,
      total,
      hasMore: toggles.length > featureTogglePageSize,
    };
  }

  async listDeleted(
    userId: string,
    organizationId: string,
    environmentId?: string,
  ): Promise<DeletedFeatureToggleView[]> {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    const environment = await this.resolveEnvironment(organizationId, environmentId);
    const retentionCutoff = new Date(Date.now() - featureToggleRetentionMs);
    const toggles = await this.prisma.featureToggle.findMany({
      where: { organizationId, archivedAt: { gt: retentionCutoff } },
      orderBy: [{ archivedAt: "desc" }, { name: "asc" }],
      include: featureToggleUserInclude,
    });
    return toggles.map((toggle) => ({
      ...toFeatureToggleView(toggle, environment.id),
      deletedAt: toggle.archivedAt!,
      deletedBy: toggle.archivedBy?.name ?? "Unknown",
    }));
  }

  async create(
    user: SessionUser,
    organizationId: string,
    input: FeatureToggleInput,
    environmentId?: string,
  ) {
    const { role } = await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    await this.planLimits.assertWritable(organizationId);
    const fields = readFeatureToggleFields(input);
    const enabledIn =
      input.enabledIn === undefined ? [] : readIds(input.enabledIn, "Environment ID");
    const environments = await this.prisma.environment.findMany({
      where: { organizationId },
      select: environmentSummarySelect,
    });
    const view = await this.resolveEnvironment(organizationId, environmentId, environments);
    for (const id of enabledIn) {
      const environment = environments.find((item) => item.id === id);
      if (!environment) throw new BadRequestException("Environment not found in this workspace");
      this.assertCanChange(role, environment);
    }
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        await lockOrganization(tx, organizationId);
        const currentEnvironments = await tx.environment.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const created = await tx.featureToggle.create({
          data: {
            organizationId,
            ...fields,
            createdById: user.id,
            updatedById: user.id,
          },
        });
        await tx.featureToggleEnvironmentState.createMany({
          data: currentEnvironments.map((environment) => ({
            featureToggleId: created.id,
            environmentId: environment.id,
            enabled: enabledIn.includes(environment.id),
            updatedById: user.id,
          })),
        });
        await tx.environment.updateMany({
          where: { organizationId },
          data: { rulesVersion: { increment: 1 } },
        });
        const toggle = await tx.featureToggle.findUniqueOrThrow({
          where: { id: created.id },
          include: featureToggleUserInclude,
        });
        const viewState = toggle.environmentStates.find((s) => s.environmentId === view.id);
        await tx.featureToggleAuditEvent.create({
          data: {
            featureToggleId: toggle.id,
            actorId: user.id,
            action: "CREATE",
            afterState: snapshotFeatureToggle(toggle, viewState) as object,
          },
        });
        return toFeatureToggleView(toggle, view.id);
      });
      this.rulesCache.invalidate(environments.map((item) => item.id));
      return result;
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
    environmentId?: string,
  ) {
    const { role } = await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    await this.planLimits.assertWritable(organizationId);
    const environment = await this.resolveEnvironment(organizationId, environmentId);
    const existing = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const patch = readFeatureTogglePatch(input);
    const beforeState = snapshotFeatureToggle(existing);
    const afterState = { ...beforeState, ...patch };
    if (JSON.stringify(beforeState) === JSON.stringify(afterState)) {
      return toFeatureToggleView(existing, environment.id);
    }

    const nameChanged = patch.name !== undefined && patch.name !== existing.name;
    // SDKs look flags up by name, so a rename changes what protected environments serve.
    if (nameChanged) {
      await this.assertCanRemoveFromProtected(
        role,
        organizationId,
        existing,
        "Only admins can rename a toggle that is on in a protected environment",
      );
    }
    try {
      let affected: string[] = [];
      const result = await this.prisma.$transaction(async (tx) => {
        if (nameChanged) affected = await this.bumpOrganizationRules(tx, organizationId);
        const toggle = await tx.featureToggle.update({
          where: { id: toggleId },
          data: { ...patch, updatedById: user.id },
          include: featureToggleUserInclude,
        });
        await tx.featureToggleAuditEvent.create({
          data: {
            featureToggleId: toggle.id,
            actorId: user.id,
            action: "UPDATE",
            beforeState,
            afterState: snapshotFeatureToggle(toggle),
          },
        });
        return toFeatureToggleView(toggle, environment.id);
      });
      this.rulesCache.invalidate(affected);
      return result;
    } catch (error) {
      throwOnDuplicateFeatureToggleName(error);
      throw error;
    }
  }

  async updateEnvironmentState(
    user: SessionUser,
    organizationId: string,
    toggleId: string,
    environmentId: string,
    input: FeatureToggleEnvironmentInput,
  ) {
    const { role } = await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    await this.planLimits.assertWritable(organizationId);
    const environment = await this.resolveEnvironment(organizationId, readId(environmentId, "ID"));
    this.assertCanChange(role, environment);
    const existing = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const patch = readEnvironmentStatePatch(input);
    const current = existing.environmentStates.find(
      (state) => state.environmentId === environment.id,
    );
    const before = { enabled: current?.enabled ?? false, targeting: current?.targeting ?? null };
    const after = {
      enabled: patch.enabled ?? before.enabled,
      targeting: patch.targeting === undefined ? before.targeting : patch.targeting,
    };
    if (JSON.stringify(before) === JSON.stringify(after)) {
      return toFeatureToggleView(existing, environment.id);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const changes = {
        ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
        ...(patch.targeting === undefined ? {} : { targeting: toTargetingData(patch.targeting) }),
        updatedById: user.id,
      };
      const data = {
        enabled: after.enabled,
        targeting: toTargetingData(after.targeting as Targeting | null),
        updatedById: user.id,
      };
      await tx.featureToggleEnvironmentState.upsert({
        where: {
          featureToggleId_environmentId: {
            featureToggleId: toggleId,
            environmentId: environment.id,
          },
        },
        create: { featureToggleId: toggleId, environmentId: environment.id, ...data },
        update: changes,
      });
      await tx.environment.update({
        where: { id: environment.id },
        data: { rulesVersion: { increment: 1 } },
      });
      const toggle = await tx.featureToggle.update({
        where: { id: toggleId },
        data: { updatedById: user.id },
        include: featureToggleUserInclude,
      });
      await tx.featureToggleAuditEvent.create({
        data: {
          featureToggleId: toggleId,
          actorId: user.id,
          environmentId: environment.id,
          action: patch.targeting === undefined ? "TOGGLE" : "UPDATE",
          beforeState: snapshotFeatureToggle(existing, before) as object,
          afterState: snapshotFeatureToggle(toggle, after) as object,
        },
      });
      return toFeatureToggleView(toggle, environment.id);
    });
    this.rulesCache.invalidate([environment.id]);
    return result;
  }

  async delete(user: SessionUser, organizationId: string, toggleId: string) {
    const { role } = await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    await this.planLimits.assertWritable(organizationId);
    const existing = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    await this.assertCanRemoveFromProtected(
      role,
      organizationId,
      existing,
      "Only admins can delete a toggle that is on in a protected environment",
    );
    let affected: string[] = [];
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.featureToggleEnvironmentState.updateMany({
        where: { featureToggleId: toggleId, enabled: true },
        data: { enabled: false, updatedById: user.id },
      });
      affected = await this.bumpOrganizationRules(tx, organizationId);
      const toggle = await tx.featureToggle.update({
        where: { id: toggleId },
        data: { archivedAt: new Date(), archivedById: user.id, updatedById: user.id },
        include: featureToggleUserInclude,
      });
      await tx.featureToggleAuditEvent.create({
        data: {
          featureToggleId: toggle.id,
          actorId: user.id,
          action: "DELETE",
          beforeState: snapshotFeatureToggle(existing),
          afterState: snapshotFeatureToggle(toggle),
        },
      });
      return { id: toggle.id, deletedAt: toggle.archivedAt };
    });
    this.rulesCache.invalidate(affected);
    return result;
  }

  async restore(
    user: SessionUser,
    organizationId: string,
    toggleId: string,
    environmentId?: string,
  ) {
    await requireFeatureToggleManager(this.prisma, user.id, organizationId);
    await this.planLimits.assertWritable(organizationId);
    const environment = await this.resolveEnvironment(organizationId, environmentId);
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
      let affected: string[] = [];
      const result = await this.prisma.$transaction(async (tx) => {
        affected = await this.bumpOrganizationRules(tx, organizationId);
        const toggle = await tx.featureToggle.update({
          where: { id: toggleId },
          data: { archivedAt: null, archivedById: null, updatedById: user.id },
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
        return toFeatureToggleView(toggle, environment.id);
      });
      this.rulesCache.invalidate(affected);
      return result;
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
      include: { actor: { select: { name: true } }, environment: { select: { name: true } } },
    });
    return events.map((event) => ({
      id: event.id,
      action: event.action,
      actor: event.actor?.name ?? "System",
      environmentId: event.environmentId,
      environmentName: event.environment?.name ?? null,
      beforeState: event.beforeState as FeatureToggleSnapshot | null,
      afterState: event.afterState as FeatureToggleSnapshot | null,
      createdAt: event.createdAt,
    }));
  }

  async listPublic(organizationId: string, sdkKey?: string) {
    await assertSdkKey(this.prisma, organizationId, sdkKey);
    const environment = await this.resolveEnvironment(organizationId);
    const states = await this.prisma.featureToggleEnvironmentState.findMany({
      where: { environmentId: environment.id, featureToggle: { archivedAt: null } },
      select: {
        enabled: true,
        featureToggle: { select: { id: true, name: true, description: true } },
      },
      orderBy: { featureToggle: { name: "asc" } },
    });
    return {
      toggles: states.map(({ enabled, featureToggle }) => ({ ...featureToggle, enabled })),
    };
  }

  async evaluatePublic(organizationId: string, sdkKey: string | undefined, body: unknown) {
    await assertSdkKey(this.prisma, organizationId, sdkKey);
    const user = readEvaluationUser((body as { user?: unknown } | null)?.user);
    const environment = await this.resolveEnvironment(organizationId);
    const states = await this.prisma.featureToggleEnvironmentState.findMany({
      where: { environmentId: environment.id, featureToggle: { archivedAt: null } },
      select: {
        enabled: true,
        targeting: true,
        featureToggle: { select: { id: true, name: true } },
      },
      orderBy: { featureToggle: { name: "asc" } },
    });
    const flags: Record<string, EvaluationResult> = {};
    for (const state of states) {
      flags[state.featureToggle.name] = evaluateToggle(
        {
          id: state.featureToggle.id,
          enabled: state.enabled,
          targeting: state.targeting as Targeting | null,
        },
        user,
      );
    }
    return { flags };
  }

  async evaluateDraft(userId: string, organizationId: string, toggleId: string, body: unknown) {
    await requireFeatureToggleMembership(this.prisma, userId, organizationId);
    const input = (body ?? {}) as { user?: unknown; targeting?: unknown; environmentId?: unknown };
    if (input.environmentId === undefined) {
      throw new BadRequestException("environmentId is required");
    }
    const environment = await this.resolveEnvironment(
      organizationId,
      readId(input.environmentId, "Environment ID"),
    );
    const toggle = await findActiveFeatureToggle(this.prisma, organizationId, toggleId);
    const state = toggle.environmentStates.find((item) => item.environmentId === environment.id);
    const user = readEvaluationUser(input.user);
    const targeting =
      input.targeting === undefined
        ? ((state?.targeting ?? null) as Targeting | null)
        : readTargeting(input.targeting);
    return evaluateToggle({ id: toggle.id, enabled: state?.enabled ?? false, targeting }, user);
  }

  // Active toggles appear in every environment's flags, so any change to the set bumps all of them.
  private async bumpOrganizationRules(
    tx: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<string[]> {
    const environments = await tx.environment.findMany({
      where: { organizationId },
      select: { id: true },
    });
    await tx.environment.updateMany({
      where: { organizationId },
      data: { rulesVersion: { increment: 1 } },
    });
    return environments.map((item) => item.id);
  }

  private assertCanChange(role: "ADMIN" | "MANAGER" | "VIEWER", environment: EnvironmentSummary) {
    if (!canChangeEnvironmentState(role, environment)) {
      throw new ForbiddenException(
        environment.isProtected
          ? `Only admins can change ${environment.name}`
          : "Manager or Admin access is required",
      );
    }
  }

  private async resolveEnvironment(
    organizationId: string,
    environmentId?: string,
    known?: EnvironmentSummary[],
  ): Promise<EnvironmentSummary> {
    const environments =
      known ??
      (await this.prisma.environment.findMany({
        where: { organizationId },
        select: environmentSummarySelect,
      }));
    if (environmentId === undefined) {
      if (!environments.length) throw new NotFoundException("Environment not found");
      return pickDefaultEnvironment(environments);
    }
    const environment = environments.find((item) => item.id === readId(environmentId, "ID"));
    if (!environment) throw new NotFoundException("Environment not found");
    return environment;
  }

  private async assertCanRemoveFromProtected(
    role: MemberRole,
    organizationId: string,
    toggle: { environmentStates: { environmentId: string; enabled: boolean }[] },
    message: string,
  ): Promise<void> {
    const protectedEnvironments = await this.prisma.environment.findMany({
      where: { organizationId, isProtected: true },
      select: { id: true },
    });
    const protectedStates = toggle.environmentStates.filter((state) =>
      protectedEnvironments.some((environment) => environment.id === state.environmentId),
    );
    if (!canDeleteToggle(role, protectedStates)) throw new ForbiddenException(message);
  }
}
