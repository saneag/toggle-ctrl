import { ArrowUpRight } from "lucide-react";

import type { PendingInvitationsProps } from "./dashboard.types.js";
import { Button } from "./ui/button.js";

export function PendingInvitations({
  invitations,
  isAccepting,
  onAccept,
}: PendingInvitationsProps) {
  return (
    <section className="border-border bg-secondary mb-8 flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <strong className="text-sm font-semibold">
          You have {invitations.length} pending invitation
          {invitations.length > 1 ? "s" : ""}
        </strong>
        <p className="text-muted-foreground mt-1 text-sm">
          Review and accept your team invitations.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {invitations.map((item) => (
          <div
            className="border-border bg-card flex items-center gap-2 rounded-md border px-3 py-1 text-sm"
            key={item.id}
          >
            <span className="text-foreground">{item.organization.name}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAccept(item.id)}
              disabled={isAccepting}
            >
              Accept <ArrowUpRight aria-hidden="true" className="ml-1 inline size-4" />
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}
