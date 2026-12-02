import { Check, ChevronRight, Search, Star } from "lucide-react";

import type { SidebarFavoritesListProps } from "./sidebar.types.js";
import { Button } from "./ui/button.js";
import { workspaceColorStyles } from "./workspace-appearance.js";
import { WorkspaceMark } from "./workspace-mark.js";

export function SidebarFavoritesList({
  favorites,
  visibleFavorites,
  activeId,
  isFavoritePending,
  showAllFavorites,
  onSelect,
  onToggleFavorite,
  onFindWorkspace,
  onToggleShowAll,
}: SidebarFavoritesListProps) {
  return (
    <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Favorite workspaces">
      {visibleFavorites.length > 0 ? (
        <ul className="space-y-1">
          {visibleFavorites.map((organization) => (
            <li className="group relative flex items-center gap-1" key={organization.id}>
              <Button
                className={`flex h-10 min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 text-left text-sm transition-colors ${activeId === organization.id ? "text-foreground bg-transparent hover:bg-black/[0.04]" : "text-muted-foreground hover:text-foreground hover:bg-black/[0.04]"}`}
                onClick={() => onSelect(organization.id)}
                variant="ghost"
                type="button"
              >
                <span
                  className={`relative grid size-7 shrink-0 place-items-center rounded-lg ${workspaceColorStyles[organization.color].icon} group-hover:invisible`}
                >
                  <>
                    <WorkspaceMark
                      icon={organization.icon}
                      className="size-4 transition-opacity group-hover:opacity-0"
                    />
                    <span className="pointer-events-none absolute -right-1 -bottom-1 grid size-3.5 place-items-center rounded-full bg-amber-100 text-amber-600 ring-1 ring-white">
                      <Star aria-hidden="true" className="size-2.5 fill-current" />
                    </span>
                  </>
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{organization.name}</span>
                {activeId === organization.id && (
                  <span className="grid size-4 shrink-0 place-items-center">
                    <ChevronRight aria-hidden="true" className="text-muted-foreground size-4" />
                  </span>
                )}
              </Button>
              <Button
                aria-label={`Remove ${organization.name} from favorites`}
                className="absolute left-2.5 grid size-7 place-items-center rounded-lg bg-amber-100 text-amber-600 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-amber-200 hover:text-amber-600 focus-visible:opacity-100"
                disabled={isFavoritePending}
                onClick={() => onToggleFavorite(organization.id)}
                title="Remove favorite"
                type="button"
                variant="ghost"
                size="icon-xs"
              >
                <Star aria-hidden="true" className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="border-border/60 rounded-xl border border-dashed bg-white/45 px-3 py-4 text-center">
          <Star aria-hidden="true" className="text-primary mx-auto mb-2 size-4" />
          <p className="text-muted-foreground text-xs leading-relaxed">
            Pin your go-to workspaces here for quick access.
          </p>
          <Button className="text-primary mt-2" variant="ghost" size="sm" onClick={onFindWorkspace}>
            <Search aria-hidden="true" className="size-3.5" />
            Find a workspace
          </Button>
        </div>
      )}
      {favorites.length > 5 && (
        <Button
          className="text-muted-foreground hover:text-foreground mt-2 w-full justify-center text-xs"
          variant="ghost"
          size="sm"
          onClick={onToggleShowAll}
        >
          {showAllFavorites ? "Show less" : `Show all ${favorites.length}`}
          {showAllFavorites && <Check aria-hidden="true" className="size-3.5" />}
        </Button>
      )}
    </nav>
  );
}
