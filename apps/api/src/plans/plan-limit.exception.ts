import { HttpException, HttpStatus } from "@nestjs/common";

import { limitReachedMessage } from "./plan-limits.js";
import type { PlanLimitKind } from "./types/plans.types.js";

export class PlanLimitException extends HttpException {
  constructor(limit: PlanLimitKind, max: number) {
    super(
      { message: limitReachedMessage(limit, max), code: "PLAN_LIMIT", limit, max },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}

export class WorkspaceReadOnlyException extends HttpException {
  constructor() {
    super(
      {
        message:
          "This workspace is read-only because your plan includes one workspace. Upgrade to Pro to edit it again.",
        code: "WORKSPACE_READ_ONLY",
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
