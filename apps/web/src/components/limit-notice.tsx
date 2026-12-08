import { Link } from "react-router-dom";

import type { LimitNoticeProps } from "./plan.types.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip.js";

// Wraps a disabled control so the reached limit is explained on hover and focus.
export function LimitNotice({ message, children }: LimitNoticeProps) {
  if (!message) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>{children}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {message}{" "}
        <Link className="font-medium underline" to="/settings/plan">
          View plans
        </Link>
      </TooltipContent>
    </Tooltip>
  );
}
