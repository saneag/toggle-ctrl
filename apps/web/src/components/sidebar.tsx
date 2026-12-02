import { useEffect, useState } from "react";

import { Link } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";

import { useWorkspaceFavorites } from "../hooks/use-workspace-favorites.js";
import { searchWorkspaces } from "../utils/search-workspaces.js";
import { BrandMark } from "./brand-mark.js";
import { SidebarAccountPanel } from "./sidebar-account-panel.js";
import { SidebarFavoriteSearch } from "./sidebar-favorite-search.js";
import { SidebarFavoritesList } from "./sidebar-favorites-list.js";
import { Button } from "./ui/button.js";
import type { SidebarProps } from "./workspace.types.js";

export const workspaceLimitMessage =
  "Your free tier includes only one workspace. Please upgrade to Pro for unlimited workspaces.";

export function Sidebar({ user, activeId, onSelect, onCreate, canCreate, onLogout }: SidebarProps) {
  const { favoriteIds, favoriteWorkspaces, isFavoritePending, toggleFavorite } =
    useWorkspaceFavorites(user.id);
  const [isAddFavoriteOpen, setIsAddFavoriteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [showAllFavorites, setShowAllFavorites] = useState(false);
  useEffect(() => {
    if (!isAddFavoriteOpen) {
      setDebouncedSearchQuery("");
      return;
    }

    const debounceTimer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 350);
    return () => window.clearTimeout(debounceTimer);
  }, [isAddFavoriteOpen, searchQuery]);

  const workspaceSearch = useQuery({
    queryKey: ["workspace-search", "sidebar-favorites", debouncedSearchQuery],
    queryFn: () => searchWorkspaces(debouncedSearchQuery, { scopes: ["favorites"] }),
    enabled: isAddFavoriteOpen && favoriteIds.length > 5,
    staleTime: 30_000,
  });

  const favorites = favoriteWorkspaces;
  const visibleFavorites = showAllFavorites ? favorites : favorites.slice(0, 5);
  const searchedWorkspaces = workspaceSearch.data?.items ?? [];

  useEffect(() => {
    if (!isAddFavoriteOpen || favoriteIds.length > 5) return;
    setIsAddFavoriteOpen(false);
    setSearchQuery("");
  }, [favoriteIds.length, isAddFavoriteOpen]);

  return (
    <aside className="text-card-foreground relative flex w-full flex-col border-b border-white/80 bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_28px_color-mix(in_srgb,var(--primary)_10%,transparent)] backdrop-blur-2xl backdrop-saturate-150 md:fixed md:inset-y-3 md:left-3 md:z-20 md:w-60 md:rounded-2xl md:border md:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_40px_color-mix(in_srgb,var(--primary)_14%,transparent)]">
      <Link
        to="/"
        aria-label="Toggle Ctrl home"
        className="mb-7 flex items-center justify-center gap-3 rounded-xl px-1 py-2 md:mb-8"
      >
        <BrandMark />
        <span className="text-base font-semibold tracking-tight">Toggle Ctrl</span>
      </Link>

      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em]">
          FAVORITES
        </h2>
        <div className="flex items-center gap-1">
          {favoriteIds.length > 5 && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                setIsAddFavoriteOpen((open) => !open);
                setSearchQuery("");
              }}
              aria-label={
                isAddFavoriteOpen ? "Close favorite workspace search" : "Search favorites"
              }
              aria-expanded={isAddFavoriteOpen}
              aria-controls={isAddFavoriteOpen ? "favorite-workspace-search" : undefined}
              title={isAddFavoriteOpen ? "Close search" : "Search favorite workspaces"}
            >
              {isAddFavoriteOpen ? (
                <X aria-hidden="true" className="size-4" />
              ) : (
                <Search aria-hidden="true" className="size-4" />
              )}
            </Button>
          )}
          <span title={canCreate ? undefined : workspaceLimitMessage}>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onCreate}
              aria-label="Create workspace"
              disabled={!canCreate}
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </span>
        </div>
      </div>

      {isAddFavoriteOpen && (
        <SidebarFavoriteSearch
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          isSearching={
            searchQuery.trim() !== debouncedSearchQuery ||
            workspaceSearch.isPending ||
            workspaceSearch.isFetching
          }
          isError={workspaceSearch.isError}
          workspaces={searchedWorkspaces}
          favoriteIds={favoriteIds}
          isFavoritePending={isFavoritePending}
          onToggleFavorite={toggleFavorite}
        />
      )}

      <SidebarFavoritesList
        favorites={favorites}
        visibleFavorites={visibleFavorites}
        activeId={activeId}
        isFavoritePending={isFavoritePending}
        showAllFavorites={showAllFavorites}
        onSelect={onSelect}
        onToggleFavorite={toggleFavorite}
        onFindWorkspace={() => setIsAddFavoriteOpen(true)}
        onToggleShowAll={() => setShowAllFavorites((showing) => !showing)}
      />

      <SidebarAccountPanel user={user} onLogout={onLogout} />
    </aside>
  );
}
