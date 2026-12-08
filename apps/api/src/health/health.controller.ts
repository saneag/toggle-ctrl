import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { PrismaService } from "../prisma/prisma.service.js";
import type { HealthStatus } from "./health.types.js";

const readyTimeoutMs = 1000;

@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("live")
  @ApiOperation({ summary: "Check that the API process is running." })
  live(): HealthStatus {
    return { status: "ok" };
  }

  @Get("ready")
  @ApiOperation({ summary: "Check that the database is reachable." })
  async ready(): Promise<HealthStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Database check timed out")), readyTimeoutMs);
    });

    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException({ status: "unavailable" });
    } finally {
      clearTimeout(timer);
    }
  }
}
