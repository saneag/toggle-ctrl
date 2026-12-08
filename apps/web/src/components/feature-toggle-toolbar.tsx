import { Filter, Search } from "lucide-react";

import type { FeatureToggleToolbarProps } from "./feature-toggle-panel.types.js";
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

export function FeatureToggleToolbar({
  environmentName,
  searchInput,
  onSearchInputChange,
  filters,
  onStateChange,
  onTargetedChange,
}: FeatureToggleToolbarProps) {
  const activeFilterCount = Number(Boolean(filters.state)) + Number(filters.targeted);

  return (
    <div className="flex items-center gap-3">
      <label className="sr-only" htmlFor="toggle-search">
        Search feature toggles by name or description
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden="true"
          className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          className="h-9 bg-white/80 pl-9"
          id="toggle-search"
          onChange={(event) => onSearchInputChange(event.target.value)}
          placeholder="Search toggles"
          value={searchInput}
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
          <DropdownMenuLabel>State in {environmentName}</DropdownMenuLabel>
          <DropdownMenuCheckboxItem
            checked={filters.state === "on"}
            onCheckedChange={(checked) => onStateChange(checked ? "on" : null)}
          >
            On
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={filters.state === "off"}
            onCheckedChange={(checked) => onStateChange(checked ? "off" : null)}
          >
            Off
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem checked={filters.targeted} onCheckedChange={onTargetedChange}>
            Has targeting
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
