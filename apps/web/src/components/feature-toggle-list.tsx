import { Clock3, Pencil, ToggleLeft, Trash2, Users } from "lucide-react";

import { featureToggleDateFormatter as dateFormatter } from "./feature-toggle-format.js";
import type { FeatureToggleListProps, LockedControlProps } from "./feature-toggle-panel.types.js";
import { Badge } from "./ui/badge.js";
import { Button } from "./ui/button.js";
import { Switch } from "./ui/switch.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip.js";

function LockedControl({ isLocked, reason, children }: LockedControlProps) {
  if (!isLocked) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>{children}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

export function FeatureToggleList({
  toggles,
  hasFilters,
  onClearFilters,
  environments,
  environment,
  canManage,
  canChangeState,
  isStatePending,
  isDeletePending,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  onToggleState,
  onViewHistory,
  onEdit,
  onEditTargeting,
  onDelete,
}: FeatureToggleListProps) {
  if (toggles.length === 0 && hasFilters) {
    return (
      <div className="border-border bg-card rounded-xl border p-10 text-center">
        <p className="font-medium">No toggles match</p>
        <Button className="mt-3" onClick={onClearFilters} variant="outline">
          Clear filters
        </Button>
      </div>
    );
  }

  if (toggles.length === 0) {
    return (
      <div className="border-border bg-card rounded-xl border p-10 text-center">
        <ToggleLeft aria-hidden="true" className="text-muted-foreground mx-auto mb-3 size-8" />
        <p className="font-medium">No active feature toggles</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {canManage
            ? "Create a toggle to control a feature for this workspace."
            : "Feature toggles will appear here when your team creates them."}
        </p>
      </div>
    );
  }

  const lockedReason = `Only admins can change ${environment.name}`;

  return (
    <div
      aria-label="Active feature toggles"
      className="border-border bg-card max-h-[24rem] overflow-y-auto rounded-xl border"
      onScroll={(event) => {
        const list = event.currentTarget;
        const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
        if (nearBottom && hasNextPage && !isFetchingNextPage) onFetchNextPage();
      }}
      role="region"
      tabIndex={0}
    >
      <ul className="divide-border divide-y">
        {toggles.map((toggle) => (
          <li
            className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            key={toggle.id}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{toggle.name}</h2>
                <Badge variant={toggle.enabled ? "default" : "outline"}>
                  {toggle.enabled ? "On" : "Off"}
                </Badge>
                {toggle.targeting && <Badge variant="secondary">Targeted</Badge>}
                <ul
                  aria-label="State in every environment"
                  className="ml-1 flex items-center gap-1.5"
                >
                  {environments.map((item) => {
                    const isOn = toggle.states.some(
                      (state) => state.environmentId === item.id && state.enabled,
                    );
                    return (
                      <li
                        aria-label={`${item.name}: ${isOn ? "on" : "off"}`}
                        className={`size-2.5 rounded-full border ${
                          isOn ? "border-primary bg-primary" : "border-muted-foreground"
                        }`}
                        key={item.id}
                        title={`${item.name}: ${isOn ? "on" : "off"}`}
                      />
                    );
                  })}
                </ul>
              </div>
              <p className="text-muted-foreground mt-1 text-sm">
                {toggle.description || "No description"}
              </p>
              <p className="text-muted-foreground mt-2 text-xs">
                Created by {toggle.createdBy} · {dateFormatter.format(new Date(toggle.createdAt))}
                {" · "}Updated by {toggle.updatedBy} ·{" "}
                {dateFormatter.format(new Date(toggle.updatedAt))}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {canManage && (
                <LockedControl isLocked={!canChangeState} reason={lockedReason}>
                  <Switch
                    aria-label={`${toggle.enabled ? "Turn off" : "Turn on"} ${toggle.name}`}
                    checked={toggle.enabled}
                    disabled={isStatePending || !canChangeState}
                    onCheckedChange={() => onToggleState(toggle)}
                  />
                </LockedControl>
              )}
              <Button
                aria-label={`View history for ${toggle.name}`}
                onClick={() => onViewHistory(toggle)}
                size="icon-sm"
                variant="ghost"
              >
                <Clock3 aria-hidden="true" className="size-4" />
              </Button>
              {canManage && (
                <>
                  <LockedControl isLocked={!canChangeState} reason={lockedReason}>
                    <Button
                      aria-label={`Edit targeting for ${toggle.name}`}
                      disabled={!canChangeState}
                      onClick={() => onEditTargeting(toggle)}
                      size="icon-sm"
                      variant="ghost"
                    >
                      <Users aria-hidden="true" className="size-4" />
                    </Button>
                  </LockedControl>
                  <Button
                    aria-label={`Edit ${toggle.name}`}
                    onClick={() => onEdit(toggle)}
                    size="icon-sm"
                    variant="ghost"
                  >
                    <Pencil aria-hidden="true" className="size-4" />
                  </Button>
                  <Button
                    aria-label={`Delete ${toggle.name}`}
                    className="text-muted-foreground hover:text-destructive"
                    disabled={isDeletePending}
                    onClick={() => onDelete(toggle.id)}
                    size="icon-sm"
                    variant="ghost"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {isFetchingNextPage && (
        <p className="text-muted-foreground p-4 text-center text-sm" role="status">
          Loading more feature toggles…
        </p>
      )}
    </div>
  );
}
