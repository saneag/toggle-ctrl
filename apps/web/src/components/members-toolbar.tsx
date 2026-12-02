import { Filter, Search } from "lucide-react";

import type { MemberRole, MemberStatus } from "../types.js";
import type { MembersToolbarProps } from "./members-panel.types.js";
import { Button } from "./ui/button.js";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu.js";
import { Input } from "./ui/input.js";

export function MembersToolbar({
  searchQuery,
  onSearchQueryChange,
  selectedRoles,
  onSelectedRolesChange,
  selectedStatuses,
  onSelectedStatusesChange,
}: MembersToolbarProps) {
  const activeFilterCount = selectedRoles.length + selectedStatuses.length;

  function toggleRole(role: MemberRole, checked: boolean) {
    onSelectedRolesChange(
      checked ? [...selectedRoles, role] : selectedRoles.filter((value) => value !== role),
    );
  }

  function toggleStatus(status: MemberStatus, checked: boolean) {
    onSelectedStatusesChange(
      checked
        ? [...selectedStatuses, status]
        : selectedStatuses.filter((value) => value !== status),
    );
  }

  return (
    <div className="border-border flex items-center gap-3 border-b p-3">
      <label className="sr-only" htmlFor="member-search">
        Search members by name or email
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden="true"
          className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          className="h-9 bg-white/80 pl-9"
          id="member-search"
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search members"
          value={searchQuery}
        />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            className="border-border bg-card text-foreground hover:bg-accent shrink-0"
            variant="outline"
          >
            <Filter aria-hidden="true" className="size-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="bg-secondary text-secondary-foreground grid size-5 place-items-center rounded-full text-[0.7rem]">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Role</DropdownMenuLabel>
          {(["ADMIN", "MANAGER", "VIEWER"] as const).map((role) => (
            <DropdownMenuCheckboxItem
              checked={selectedRoles.includes(role)}
              key={role}
              onCheckedChange={(checked) => toggleRole(role, checked)}
            >
              {role.charAt(0) + role.slice(1).toLowerCase()}
            </DropdownMenuCheckboxItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          {(["ACTIVE", "DEACTIVATED", "INVITED"] as const).map((status) => (
            <DropdownMenuCheckboxItem
              checked={selectedStatuses.includes(status)}
              key={status}
              onCheckedChange={(checked) => toggleStatus(status, checked)}
            >
              {status === "ACTIVE"
                ? "Active"
                : status === "DEACTIVATED"
                  ? "Deactivated"
                  : "Invited"}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
