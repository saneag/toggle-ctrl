import { useRef } from "react";

import { ArrowLeft, RefreshCw, UserPlus } from "lucide-react";

import type { DashboardSectionHeaderProps } from "./dashboard.types.js";
import { LimitNotice } from "./limit-notice.js";
import { Button } from "./ui/button.js";

const sectionText = {
  members: { title: "Members", description: "People who can access this workspace." },
  "feature-toggles": {
    title: "Feature toggles",
    description: "Feature toggles for this workspace.",
  },
  connect: {
    title: "Connect your app",
    description: "Install the SDK and copy a snippet for your framework.",
  },
};

export function DashboardSectionHeader({
  section,
  isAdmin,
  inviteLimitMessage,
  onBack,
  onRefresh,
  onInvite,
}: DashboardSectionHeaderProps) {
  const refreshIconRef = useRef<SVGSVGElement>(null);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Button
          aria-label="Back to workspace sections"
          className="border-border bg-card text-foreground hover:bg-accent"
          onClick={onBack}
          size="icon-sm"
          variant="outline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </Button>
        <div>
          <h1 className="font-semibold">{sectionText[section].title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">{sectionText[section].description}</p>
        </div>
      </div>
      {section === "members" && (
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            className="border-border bg-card text-foreground hover:bg-accent"
            variant="outline"
            size="sm"
            onClick={() => {
              refreshIconRef.current?.animate(
                [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
                { duration: 500, easing: "linear" },
              );
              onRefresh();
            }}
          >
            <RefreshCw ref={refreshIconRef} aria-hidden="true" className="size-4" />
            Refresh
          </Button>
          {isAdmin && (
            <LimitNotice message={inviteLimitMessage}>
              <Button disabled={Boolean(inviteLimitMessage)} onClick={onInvite}>
                <UserPlus aria-hidden="true" className="size-4" />
                Invite member
              </Button>
            </LimitNotice>
          )}
        </div>
      )}
    </div>
  );
}
