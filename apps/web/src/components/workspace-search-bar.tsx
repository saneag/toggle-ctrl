import { useRef } from "react";

import { Filter, Search, X } from "lucide-react";

import { Button } from "./ui/button.js";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu.js";
import { Input } from "./ui/input.js";
import type { WorkspaceSearchBarProps } from "./workspace-home.types.js";
import type { WorkspaceSearchScope } from "./workspace.types.js";

export function WorkspaceSearchBar({
  search,
  onSearchChange,
  scopes,
  onScopesChange,
}: WorkspaceSearchBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  function scopeItem(scope: WorkspaceSearchScope, label: string) {
    return (
      <DropdownMenuCheckboxItem
        checked={scopes.includes(scope)}
        onCheckedChange={(checked) => {
          onScopesChange((current) =>
            checked ? [...current, scope] : current.filter((item) => item !== scope),
          );
        }}
      >
        {label}
      </DropdownMenuCheckboxItem>
    );
  }

  return (
    <div className="mb-8 flex items-center gap-2">
      <div className="border-border bg-card/50 flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3">
        <label className="sr-only" htmlFor="home-workspace-search">
          Search workspaces
        </label>
        <Search aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />
        <Input
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          id="home-workspace-search"
          ref={searchInputRef}
          onChange={(event) => {
            onSearchChange(event.target.value);
          }}
          placeholder="Search workspaces"
          type="text"
          value={search}
        />
        {search && (
          <Button
            aria-label="Clear workspace search"
            className="text-muted-foreground shrink-0"
            onClick={() => {
              onSearchChange("");
              searchInputRef.current?.focus();
            }}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={
              scopes.length > 1
                ? `Filter workspaces, ${scopes.length} filters active`
                : "Filter workspaces"
            }
            aria-pressed={scopes.length > 0}
            className={`border-border h-11 shrink-0 gap-2 rounded-lg border px-3 ${
              scopes.length === 0
                ? "bg-card/50 text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/90"
            }`}
            size="default"
            title="Filter workspaces"
            variant="ghost"
          >
            <Filter aria-hidden="true" className="size-4" />
            <span>Filters</span>
            {scopes.length > 1 && (
              <span className="bg-primary text-primary-foreground flex size-5 items-center justify-center rounded-full text-xs font-semibold">
                {scopes.length}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="border-border bg-card w-56 rounded-xl p-1.5 shadow-lg">
          <DropdownMenuCheckboxItem
            checked={scopes.length === 0}
            onCheckedChange={() => {
              onScopesChange(() => []);
            }}
          >
            All workspaces
          </DropdownMenuCheckboxItem>
          {scopeItem("favorites", "Favorites")}
          {scopeItem("admin", "Admin")}
          {scopeItem("assigned", "Viewer/Manager")}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
