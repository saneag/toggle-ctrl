import { BadRequestException } from "@nestjs/common";

import {
  type EvaluationUser,
  type ParseResult,
  type Targeting,
  parseEvaluationUser,
  parseTargeting,
} from "@toggle-ctrl/evaluator";

function unwrap<T>(result: ParseResult<T>): T {
  if (!result.ok) throw new BadRequestException(result.message);
  return result.value;
}

export function readTargeting(value: unknown): Targeting | null {
  return unwrap(parseTargeting(value));
}

export function readEvaluationUser(value: unknown): EvaluationUser {
  return unwrap(parseEvaluationUser(value));
}
