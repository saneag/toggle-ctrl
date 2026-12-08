import type { PlanBadgeProps } from "./plan.types.js";
import { Badge } from "./ui/badge.js";

export function PlanBadge({ user }: PlanBadgeProps) {
  const isPro = user.plan === "PRO" || user.isSuperAdmin;
  return <Badge variant={isPro ? "default" : "secondary"}>{isPro ? "Pro" : "Free"}</Badge>;
}
