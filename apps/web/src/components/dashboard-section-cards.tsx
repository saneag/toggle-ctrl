import { Plug, ToggleLeft, Users } from "lucide-react";

import type { DashboardSectionCardsProps } from "./dashboard.types.js";

export function DashboardSectionCards({ onSelectSection }: DashboardSectionCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <button
        className="border-border bg-card hover:bg-accent/50 focus-visible:ring-ring rounded-xl border p-6 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
        onClick={() => onSelectSection("members")}
        type="button"
      >
        <Users aria-hidden="true" className="text-primary mb-5 size-6" />
        <h2 className="font-semibold">Members</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          View and manage people who can access this workspace.
        </p>
      </button>
      <button
        className="border-border bg-card hover:bg-accent/50 focus-visible:ring-ring rounded-xl border p-6 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
        onClick={() => onSelectSection("feature-toggles")}
        type="button"
      >
        <ToggleLeft aria-hidden="true" className="text-primary mb-5 size-6" />
        <h2 className="font-semibold">Feature toggles</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          View the feature toggles for this workspace.
        </p>
      </button>
      <button
        className="border-border bg-card hover:bg-accent/50 focus-visible:ring-ring rounded-xl border p-6 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
        onClick={() => onSelectSection("connect")}
        type="button"
      >
        <Plug aria-hidden="true" className="text-primary mb-5 size-6" />
        <h2 className="font-semibold">Connect your app</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Install the SDK and copy a snippet with your client key.
        </p>
      </button>
    </div>
  );
}
