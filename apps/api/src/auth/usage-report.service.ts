import { BadRequestException, Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { QuotaService } from "../usage/quota.service.js";
import type { UsageReport } from "../usage/types/usage.types.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

const maxRangeDays = 93;
const dayMs = 24 * 60 * 60 * 1000;

function readDate(value: unknown, label: string): Date {
  const date = typeof value === "string" ? new Date(`${value}T00:00:00.000Z`) : undefined;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !date ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${label} must be a date in the format YYYY-MM-DD`);
  }
  return date;
}

@Injectable()
export class UsageReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quota: QuotaService,
  ) {}

  async get(
    userId: string,
    organizationId: string,
    fromValue: unknown,
    toValue: unknown,
  ): Promise<UsageReport> {
    await requireWorkspaceRole(this.prisma, userId, organizationId);
    const from = readDate(fromValue, "from");
    const to = readDate(toValue, "to");
    if (to < from) throw new BadRequestException("from must not be after to");
    if ((to.getTime() - from.getTime()) / dayMs + 1 > maxRangeDays) {
      throw new BadRequestException(`The range must be at most ${maxRangeDays} days`);
    }

    const rows = await this.prisma.sdkUsageDaily.groupBy({
      by: ["date", "environmentId"],
      where: { organizationId, date: { gte: from, lte: to } },
      _sum: { requests: true, rateLimited: true, rejected: true },
      orderBy: { date: "asc" },
    });
    const summary = await this.quota.summary(organizationId);
    return {
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      items: rows.map((row) => ({
        date: row.date.toISOString().slice(0, 10),
        environmentId: row.environmentId,
        requests: row._sum.requests ?? 0,
        rateLimited: row._sum.rateLimited ?? 0,
        rejected: row._sum.rejected ?? 0,
      })),
      monthToDate: summary.monthToDate,
      quota: summary.quota,
      resetsAt: summary.resetsAt.toISOString(),
    };
  }
}
