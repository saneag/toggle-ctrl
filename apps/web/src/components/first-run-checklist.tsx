import { Link } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, X } from "lucide-react";

import { useChecklistDismissal } from "../hooks/use-checklist-dismissal.js";
import { useUsageReport } from "../hooks/use-usage-report.js";
import { getFeatureToggles } from "../utils/feature-toggles.js";
import type { ChecklistItem, FirstRunChecklistProps } from "./first-run-checklist.types.js";
import { Button } from "./ui/button.js";

export function FirstRunChecklist({ organizationId, userId }: FirstRunChecklistProps) {
  const { isDismissed, dismiss } = useChecklistDismissal(userId, organizationId);
  const togglesQuery = useQuery({
    queryKey: ["feature-toggles", organizationId, "checklist"],
    queryFn: () => getFeatureToggles(organizationId, 1),
    enabled: !isDismissed,
  });
  const usageQuery = useUsageReport(organizationId);

  if (isDismissed || !togglesQuery.data || !usageQuery.data) return null;

  const hasToggle = togglesQuery.data.total > 0;
  const hasRequest = usageQuery.data.items.some((item) => item.requests > 0);
  const base = `/workspaces/${organizationId}`;
  // A first request proves the key was copied and the SDK installed.
  const items: ChecklistItem[] = [
    {
      id: "toggle",
      label: "Create your first toggle",
      isDone: hasToggle,
      to: `${base}/feature-toggles`,
    },
    {
      id: "key",
      label: "Copy your client key",
      isDone: hasRequest,
      to: `${base}/feature-toggles?view=keys`,
    },
    { id: "sdk", label: "Install the SDK", isDone: hasRequest, to: `${base}/connect` },
    {
      id: "request",
      label: "Your app made its first request",
      isDone: hasRequest,
      to: `${base}/connect`,
    },
  ];
  if (items.every((item) => item.isDone)) return null;

  return (
    <section
      aria-labelledby="checklist-title"
      className="border-border bg-card mt-6 rounded-xl border p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold" id="checklist-title">
            Get started
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Four steps to your first feature flag in production.
          </p>
        </div>
        <Button aria-label="Dismiss checklist" onClick={dismiss} size="icon-sm" variant="ghost">
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li className="flex items-center gap-2 text-sm" key={item.id}>
            {item.isDone ? (
              <CheckCircle2 aria-label="Done" className="text-primary size-4" />
            ) : (
              <Circle aria-label="Not done" className="text-muted-foreground size-4" />
            )}
            <Link
              className={item.isDone ? "text-muted-foreground line-through" : "hover:underline"}
              to={item.to}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
