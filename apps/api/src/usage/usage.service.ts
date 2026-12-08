import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { Clock } from "./clock.js";
import type { UsageCounter, UsageKey, UsageOutcome } from "./types/usage.types.js";

const flushIntervalMs = 60 * 1000;
const retentionIntervalMs = 24 * 60 * 60 * 1000;
const retentionMonths = 13;
export const maxPendingCounters = 100_000;

export function toDateString(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function toDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

@Injectable()
export class UsageService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(UsageService.name);
  private counters = new Map<string, UsageCounter>();
  private overflowLogged = false;
  private flushInterval: NodeJS.Timeout | undefined;
  private retentionInterval: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.flushInterval = setInterval(() => void this.flush(), flushIntervalMs);
    this.flushInterval.unref();
    await this.deleteOldRows();
    this.retentionInterval = setInterval(() => void this.deleteOldRows(), retentionIntervalMs);
    this.retentionInterval.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.flushInterval) clearInterval(this.flushInterval);
    if (this.retentionInterval) clearInterval(this.retentionInterval);
    await this.flush();
  }

  record(key: UsageKey, outcome: UsageOutcome): void {
    const date = toDateString(this.clock.now());
    const id = `${key.id}|${date}`;
    let counter = this.counters.get(id);
    if (!counter) {
      if (this.counters.size >= maxPendingCounters) {
        if (!this.overflowLogged) {
          this.logger.error("Too many pending usage counters, dropping new usage counts");
          this.overflowLogged = true;
        }
        return;
      }
      counter = {
        organizationId: key.organizationId,
        environmentId: key.environmentId,
        sdkKeyId: key.id,
        date,
        requests: 0,
        rateLimited: 0,
        rejected: 0,
      };
      this.counters.set(id, counter);
    }
    if (outcome === "counted") counter.requests += 1;
    else counter[outcome] += 1;
  }

  async flush(): Promise<void> {
    const batch = this.counters;
    if (batch.size === 0) return;
    this.counters = new Map();
    this.overflowLogged = false;
    try {
      await this.writeBatch([...batch.values()]);
    } catch (error) {
      this.logger.error(
        "Could not write usage counters, will retry",
        error instanceof Error ? error.stack : undefined,
      );
      this.restore(batch);
    }
  }

  async monthToDate(organizationId: string): Promise<number> {
    const month = toDateString(this.clock.now()).slice(0, 7);
    const stored = await this.prisma.sdkUsageDaily.aggregate({
      where: { organizationId, date: { gte: toDate(`${month}-01`) } },
      _sum: { requests: true },
    });
    let pending = 0;
    for (const counter of this.counters.values()) {
      if (counter.organizationId === organizationId && counter.date.startsWith(month)) {
        pending += counter.requests;
      }
    }
    return (stored._sum.requests ?? 0) + pending;
  }

  async deleteOldRows(): Promise<void> {
    const cutoff = new Date(this.clock.now());
    cutoff.setUTCMonth(cutoff.getUTCMonth() - retentionMonths);
    try {
      await this.prisma.sdkUsageDaily.deleteMany({ where: { date: { lt: cutoff } } });
    } catch (error) {
      this.logger.error(
        "Could not delete old usage rows",
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async writeBatch(batch: UsageCounter[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const keys = await tx.sdkKey.findMany({
        where: { id: { in: [...new Set(batch.map((item) => item.sdkKeyId))] } },
        select: { id: true },
      });
      const existing = new Set(keys.map((key) => key.id));
      for (const item of batch) {
        if (!existing.has(item.sdkKeyId)) continue;
        await tx.sdkUsageDaily.upsert({
          where: { sdkKeyId_date: { sdkKeyId: item.sdkKeyId, date: toDate(item.date) } },
          create: {
            organizationId: item.organizationId,
            environmentId: item.environmentId,
            sdkKeyId: item.sdkKeyId,
            date: toDate(item.date),
            requests: item.requests,
            rateLimited: item.rateLimited,
            rejected: item.rejected,
          },
          update: {
            requests: { increment: item.requests },
            rateLimited: { increment: item.rateLimited },
            rejected: { increment: item.rejected },
          },
        });
      }
      await tx.sdkKey.updateMany({
        where: { id: { in: [...existing] } },
        data: { lastUsedAt: new Date(this.clock.now()) },
      });
    });
  }

  private restore(batch: Map<string, UsageCounter>): void {
    for (const [id, item] of batch) {
      const current = this.counters.get(id);
      if (!current) {
        this.counters.set(id, item);
        continue;
      }
      current.requests += item.requests;
      current.rateLimited += item.rateLimited;
      current.rejected += item.rejected;
    }
  }
}
