import { Injectable } from "@nestjs/common";

import type { Targeting } from "@toggle-ctrl/evaluator";

import { PrismaService } from "../prisma/prisma.service.js";
import type { RulesCacheEntry } from "./types/sdk.types.js";

export const rulesCacheTtlMs = 60_000;

@Injectable()
export class RulesCacheService {
  private readonly entries = new Map<string, RulesCacheEntry>();

  constructor(private readonly prisma: PrismaService) {}

  async get(environmentId: string): Promise<RulesCacheEntry> {
    const cached = this.entries.get(environmentId);
    if (cached && Date.now() - cached.loadedAt < rulesCacheTtlMs) return cached;
    const entry = await this.load(environmentId);
    this.entries.set(environmentId, entry);
    return entry;
  }

  invalidate(environmentIds: string[]): void {
    for (const id of environmentIds) this.entries.delete(id);
  }

  // The version is read first, so a write in between can only make the cached version older.
  private async load(environmentId: string): Promise<RulesCacheEntry> {
    const environment = await this.prisma.environment.findUniqueOrThrow({
      where: { id: environmentId },
      select: { publicId: true, name: true, rulesVersion: true },
    });
    const states = await this.prisma.featureToggleEnvironmentState.findMany({
      where: { environmentId, featureToggle: { archivedAt: null } },
      select: {
        enabled: true,
        targeting: true,
        featureToggle: { select: { id: true, name: true } },
      },
      orderBy: { featureToggle: { name: "asc" } },
    });
    return {
      environment: { id: environment.publicId, name: environment.name },
      version: environment.rulesVersion,
      toggles: states.map((state) => ({
        id: state.featureToggle.id,
        name: state.featureToggle.name,
        enabled: state.enabled,
        targeting: state.targeting as Targeting | null,
      })),
      loadedAt: Date.now(),
    };
  }
}
