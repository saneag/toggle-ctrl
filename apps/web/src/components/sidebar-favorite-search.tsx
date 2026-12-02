import { Search, Star } from "lucide-react";

import type { SidebarFavoriteSearchProps } from "./sidebar.types.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";

export function SidebarFavoriteSearch({
  searchQuery,
  onSearchQueryChange,
  isSearching,
  isError,
  workspaces,
  favoriteIds,
  isFavoritePending,
  onToggleFavorite,
}: SidebarFavoriteSearchProps) {
  return (
    <div
      className="border-border/70 mb-3 rounded-xl border bg-white/80 p-2 shadow-sm"
      id="favorite-workspace-search"
    >
      <label className="sr-only" htmlFor="favorite-workspace-query">
        Search workspaces to add to favorites
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
        />
        <Input
          autoFocus
          className="h-9 border-0 bg-transparent pr-2 pl-9 shadow-none focus-visible:ring-0 dark:bg-transparent"
          id="favorite-workspace-query"
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search workspaces"
          value={searchQuery}
        />
      </div>
      <div className="mt-1 max-h-40 overflow-y-auto">
        {isSearching ? (
          <p className="text-muted-foreground px-2 py-2 text-xs">Searching workspaces…</p>
        ) : isError ? (
          <p className="text-muted-foreground px-2 py-2 text-xs" role="alert">
            Could not load workspaces.
          </p>
        ) : workspaces.length > 0 ? (
          workspaces.map((organization) => {
            const isFavorite = favoriteIds.includes(organization.id);
            return (
              <Button
                aria-label={`${isFavorite ? "Remove" : "Add"} ${organization.name} ${isFavorite ? "from" : "to"} favorites`}
                className="text-muted-foreground hover:bg-accent hover:text-accent-foreground group flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm"
                key={organization.id}
                disabled={isFavoritePending}
                onClick={() => onToggleFavorite(organization.id)}
                title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                variant="ghost"
                type="button"
              >
                <span className="min-w-0 flex-1 truncate">{organization.name}</span>
                <Star
                  aria-hidden="true"
                  className={`text-primary size-4 ${isFavorite ? "fill-current group-hover:fill-none" : "group-hover:fill-current"}`}
                />
              </Button>
            );
          })
        ) : (
          <p className="text-muted-foreground px-2 py-2 text-xs">No matching workspaces.</p>
        )}
      </div>
    </div>
  );
}
