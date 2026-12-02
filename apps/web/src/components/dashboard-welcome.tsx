import { MoreHorizontal, Pencil, ShieldCheck, Trash2 } from "lucide-react";

import type { DashboardWelcomeProps } from "./dashboard.types.js";
import { Button } from "./ui/button.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu.js";

export function DashboardWelcome({
  userName,
  organization,
  isAdmin,
  onEdit,
  onDelete,
}: DashboardWelcomeProps) {
  return (
    <div className="mb-9">
      <div>
        <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-wider">YOUR TEAM</p>
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Good morning, {userName.split(" ")[0]}
            </h1>
          </div>
          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label="Workspace actions"
                  className="border-border bg-card text-foreground hover:bg-accent shrink-0"
                  size="icon-sm"
                  variant="outline"
                >
                  <MoreHorizontal aria-hidden="true" className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="border-border bg-card w-48">
                <DropdownMenuItem className="cursor-pointer" onSelect={onEdit}>
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit workspace
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive cursor-pointer"
                  onSelect={onDelete}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Delete workspace
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <p>
            {organization
              ? `Manage access to ${organization.name}.`
              : "Create or join a workspace to manage feature flags with your team."}
          </p>
          {organization?.role && (
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" className="text-primary size-4" />
              <span>Your role:</span>
              <span className="text-foreground font-medium">
                {organization.role.charAt(0) + organization.role.slice(1).toLowerCase()}
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
