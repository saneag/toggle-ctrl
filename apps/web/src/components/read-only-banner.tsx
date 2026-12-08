import { Link } from "react-router-dom";

import { Lock } from "lucide-react";

import type { ReadOnlyBannerProps } from "./plan.types.js";
import { Button } from "./ui/button.js";

export function ReadOnlyBanner({ organization }: ReadOnlyBannerProps) {
  return (
    <div
      className="border-border bg-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border p-4 text-sm"
      role="status"
    >
      <p className="flex items-start gap-2">
        <Lock aria-hidden="true" className="text-primary mt-0.5 size-4 shrink-0" />
        <span>
          {organization.name} is read-only because your plan includes one workspace. Its SDKs keep
          working. Upgrade to Pro to edit it again.
        </span>
      </p>
      <Button asChild size="sm">
        <Link to="/settings/plan">View plans</Link>
      </Button>
    </div>
  );
}
