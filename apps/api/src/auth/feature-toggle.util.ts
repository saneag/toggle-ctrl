import { ConflictException, HttpException, HttpStatus } from "@nestjs/common";

import { Prisma } from "../generated/prisma/client.js";
import { readTargeting } from "./targeting-validation.util.js";
import type {
  FeatureToggleInput,
  FeatureToggleRecord,
  FeatureToggleState,
  FeatureToggleView,
} from "./types/feature-toggle.types.js";
import type { Targeting } from "./types/targeting.types.js";

const namePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const featureToggleRetentionMs = 7 * 24 * 60 * 60 * 1000;
export const featureTogglePageSize = 50;
export const featureToggleUserInclude = {
  createdBy: { select: { name: true } },
  updatedBy: { select: { name: true } },
  archivedBy: { select: { name: true } },
} as const;

export function readFeatureToggleState(input: FeatureToggleInput): FeatureToggleState {
  return {
    name: readName(input.name),
    description: input.description === undefined ? null : readDescription(input.description),
    enabled: input.enabled === undefined ? false : readEnabled(input.enabled),
    targeting: input.targeting === undefined ? null : readTargeting(input.targeting),
  };
}

export function readFeatureTogglePatch(input: FeatureToggleInput): Partial<FeatureToggleState> {
  const patch: Partial<FeatureToggleState> = {};
  if (input.name !== undefined) patch.name = readName(input.name);
  if (input.description !== undefined) patch.description = readDescription(input.description);
  if (input.enabled !== undefined) patch.enabled = readEnabled(input.enabled);
  if (input.targeting !== undefined) patch.targeting = readTargeting(input.targeting);
  if (!Object.keys(patch).length) {
    throw new HttpException("At least one toggle field is required", HttpStatus.BAD_REQUEST);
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

export function snapshotFeatureToggle(
  toggle: Omit<FeatureToggleState, "targeting"> & { targeting?: unknown },
): FeatureToggleState {
  return {
    name: toggle.name,
    description: toggle.description,
    enabled: toggle.enabled,
    targeting: (toggle.targeting ?? null) as Targeting | null,
  };
}

export function toTargetingData(targeting: Targeting | null) {
  return targeting ? (targeting as Prisma.InputJsonValue) : Prisma.JsonNull;
}

export function toFeatureToggleView(toggle: FeatureToggleRecord): FeatureToggleView {
  return {
    id: toggle.id,
    ...snapshotFeatureToggle(toggle),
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
