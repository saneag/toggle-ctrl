import { Check } from "lucide-react";

import type { MemberRowProps } from "./members-panel.types.js";
import { Button } from "./ui/button.js";

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function MemberRow({
  member,
  columns,
  isSelectable,
  isSelected,
  isRemoving,
  onToggle,
}: MemberRowProps) {
  return (
    <div
      className={`border-border grid ${columns} items-center gap-4 border-b px-5 py-4 last:border-0 ${isSelected ? "bg-secondary/50" : ""}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {isSelectable ? (
          <Button
            aria-label={`${isSelected ? "Deselect" : "Select"} ${member.user.name}`}
            aria-pressed={isSelected}
            className="group relative size-10 overflow-hidden rounded-full bg-transparent p-0 hover:bg-transparent"
            disabled={isRemoving}
            onClick={() => onToggle(member, !isSelected)}
            title={isSelected ? "Deselect member" : "Select member"}
            type="button"
            variant="ghost"
          >
            <span className="bg-secondary text-foreground flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {initials(member.user.name)}
            </span>
            <span
              aria-hidden="true"
              className={`absolute inset-0 grid place-items-center rounded-full border opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${isSelected ? "border-primary/80 bg-primary/45 text-foreground opacity-100" : "text-muted-foreground border-white/60 bg-white/35"}`}
            >
              <Check
                aria-hidden="true"
                className={`size-7 ${isSelected ? "drop-shadow-sm" : "opacity-70"}`}
                strokeWidth={3}
              />
            </span>
          </Button>
        ) : (
          <span className="bg-secondary text-foreground flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
            {initials(member.user.name)}
          </span>
        )}
        <span>
          <span className="text-foreground block truncate text-sm font-medium">
            {member.user.name}
          </span>
          <span className="text-muted-foreground block truncate text-xs">{member.user.email}</span>
        </span>
      </div>
      <span className="text-foreground flex items-center gap-2 text-sm">
        <i className="bg-primary size-2 rounded-full" />
        {member.role.charAt(0) + member.role.slice(1).toLowerCase()}
      </span>
      <span className="text-muted-foreground flex items-center gap-2 text-sm">
        <i
          className={`${member.status === "ACTIVE" ? "bg-primary" : member.status === "INVITED" ? "bg-amber-500" : "bg-muted-foreground"} size-2 rounded-full`}
        />
        {member.status === "ACTIVE"
          ? "Active"
          : member.status === "DEACTIVATED"
            ? "Deactivated"
            : "Invited"}
      </span>
    </div>
  );
}
