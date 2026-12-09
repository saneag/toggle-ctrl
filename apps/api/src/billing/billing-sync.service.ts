import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";

import { BillingService } from "./billing.service.js";

const syncIntervalMs = 24 * 60 * 60 * 1000;

@Injectable()
export class BillingSyncService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(BillingSyncService.name);
  private interval: NodeJS.Timeout | undefined;

  constructor(private readonly billing: BillingService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.run();
    this.interval = setInterval(() => void this.run(), syncIntervalMs);
    this.interval.unref();
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  private async run(): Promise<void> {
    try {
      await this.billing.syncDue();
    } catch (error) {
      this.logger.error(
        "Could not sync plans with subscriptions",
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
