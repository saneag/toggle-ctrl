import { Link } from "react-router-dom";

import { LoaderCircle } from "lucide-react";

import type { DashboardHeaderProps } from "./dashboard.types.js";

export function DashboardHeader({
  workspaceName,
  saveStatus,
  saveStatusColor,
}: DashboardHeaderProps) {
  return (
    <header className="text-muted-foreground sticky top-3 z-10 mx-3 mt-3 flex h-14 items-center justify-between rounded-2xl border border-white/80 bg-white/55 px-4 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_28px_color-mix(in_srgb,var(--primary)_10%,transparent)] backdrop-blur-2xl backdrop-saturate-150 sm:px-8">
      <div>
        <Link
          to="/"
          className="text-muted-foreground hover:text-foreground text-xs font-semibold tracking-wider"
        >
          WORKSPACE
        </Link>
        <span className="text-border mx-3">/</span>
        <strong className="text-foreground font-medium">{workspaceName ?? "Overview"}</strong>
      </div>
      <div
        aria-live="polite"
        className="text-muted-foreground flex items-center gap-2 text-xs"
        role="status"
      >
        <span className={`${saveStatusColor} size-2 rounded-full`} /> {saveStatus}
      </div>
    </header>
  );
}

export function DashboardLoading() {
  return (
    <div
      className="border-border bg-card text-muted-foreground mt-5 flex items-center gap-3 rounded-lg border p-6 text-sm"
      role="status"
    >
      <LoaderCircle aria-hidden="true" className="text-primary size-4 animate-spin" />
      Loading workspace…
    </div>
  );
}
