import { ConflictException, HttpException, HttpStatus } from "@nestjs/common";

import type { Targeting } from "@toggle-ctrl/evaluator";

import { Prisma } from "../generated/prisma/client.js";
import { readTargeting } from "./targeting-validation.util.js";
import type {
  FeatureToggleEnvironmentInput,
  FeatureToggleEnvironmentPatch,
  FeatureToggleFields,
  FeatureToggleInput,
  FeatureToggleListFilters,
  FeatureToggleRecord,
  FeatureToggleSnapshot,
  FeatureToggleView,
} from "./types/feature-toggle.types.js";

const namePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const featureToggleRetentionMs = 7 * 24 * 60 * 60 * 1000;
export const featureTogglePageSize = 50;
export const featureToggleUserInclude = {
  createdBy: { select: { name: true } },
  updatedBy: { select: { name: true } },
  archivedBy: { select: { name: true } },
  environmentStates: { select: { environmentId: true, enabled: true, targeting: true } },
} as const;

export function readFeatureToggleFields(input: FeatureToggleInput): FeatureToggleFields {
  return {
    name: readName(input.name),
    description: input.description === undefined ? null : readDescription(input.description),
  };
}

export function readFeatureTogglePatch(input: FeatureToggleInput): Partial<FeatureToggleFields> {
  const patch: Partial<FeatureToggleFields> = {};
  if (input.name !== undefined) patch.name = readName(input.name);
  if (input.description !== undefined) patch.description = readDescription(input.description);
  if (!Object.keys(patch).length) {
    throw new HttpException("At least one toggle field is required", HttpStatus.BAD_REQUEST);
  }
  return patch;
}

export function readFeatureToggleListFilters(
  filters: FeatureToggleListFilters,
  environmentId: string,
): Prisma.FeatureToggleWhereInput {
  const where: Prisma.FeatureToggleWhereInput = {};
  if (filters.search !== undefined && typeof filters.search !== "string") {
    throw new HttpException("Search must be text", HttpStatus.BAD_REQUEST);
  }
  const search = filters.search?.trim();
  if (search) {
    if (search.length > 120) {
      throw new HttpException("Search must be 120 characters or fewer", HttpStatus.BAD_REQUEST);
    }
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  if (filters.state !== undefined && filters.state !== "on" && filters.state !== "off") {
    throw new HttpException("State must be on or off", HttpStatus.BAD_REQUEST);
  }
  if (filters.targeted !== undefined && filters.targeted !== "true") {
    throw new HttpException("Targeted must be true", HttpStatus.BAD_REQUEST);
  }
  const stateFilter: Prisma.FeatureToggleEnvironmentStateWhereInput = { environmentId };
  if (filters.state) stateFilter.enabled = filters.state === "on";
  if (filters.targeted) stateFilter.targeting = { not: Prisma.JsonNull };
  if (filters.state || filters.targeted) where.environmentStates = { some: stateFilter };
  return where;
}

export function readEnvironmentStatePatch(
  input: FeatureToggleEnvironmentInput,
): FeatureToggleEnvironmentPatch {
  const patch: FeatureToggleEnvironmentPatch = {};
  if (input.enabled !== undefined) patch.enabled = readEnabled(input.enabled);
  if (input.targeting !== undefined) patch.targeting = readTargeting(input.targeting);
  if (!Object.keys(patch).length) {
    throw new HttpException("Enabled or targeting is required", HttpStatus.BAD_REQUEST);
  }
  return patch;
}

function readName(value: unknown): string {
  if (typeof value !== "string" || value.length > 120 || !namePattern.test(value)) {
    throw new HttpException(
      "Use lowercase letters and numbers, separated by hyphens, like test-feature-toggle",
      HttpStatus.BAD_REQUEST,
    );
  }
  return value;
}

function readDescription(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length > 500) {
    throw new HttpException("Description must be 500 characters or fewer", HttpStatus.BAD_REQUEST);
  }
  return value.trim() || null;
}

function readEnabled(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new HttpException("Enabled must be true or false", HttpStatus.BAD_REQUEST);
  }
  return value;
}

export function toTargetingData(targeting: Targeting | null) {
  return targeting ? (targeting as Prisma.InputJsonValue) : Prisma.JsonNull;
}

export function snapshotFeatureToggle(
  fields: FeatureToggleFields,
  state?: { enabled: boolean; targeting: unknown },
): FeatureToggleSnapshot {
  return {
    name: fields.name,
    description: fields.description,
    ...(state
      ? { enabled: state.enabled, targeting: (state.targeting ?? null) as Targeting | null }
      : {}),
  };
}

export function toFeatureToggleView(
  toggle: FeatureToggleRecord,
  environmentId: string,
): FeatureToggleView {
  const state = toggle.environmentStates.find((item) => item.environmentId === environmentId);
  return {
    id: toggle.id,
    name: toggle.name,
    description: toggle.description,
    environmentId,
    enabled: state?.enabled ?? false,
    targeting: (state?.targeting ?? null) as Targeting | null,
    states: toggle.environmentStates.map((item) => ({
      environmentId: item.environmentId,
      enabled: item.enabled,
      hasTargeting: item.targeting != null,
    })),
    createdAt: toggle.createdAt,
    updatedAt: toggle.updatedAt,
    createdBy: toggle.createdBy.name,
    updatedBy: toggle.updatedBy.name,
  };
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export function throwOnDuplicateFeatureToggleName(error: unknown): void {
  if (isUniqueConstraintError(error)) {
    throw new ConflictException("An active feature toggle with this name already exists");
  }
}
