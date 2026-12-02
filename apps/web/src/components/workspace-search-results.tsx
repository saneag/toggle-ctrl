import { WorkspaceCard } from "./workspace-card.js";
import type { WorkspaceSearchResultsProps } from "./workspace-home.types.js";

export function WorkspaceSearchResults({
  isSearching,
  isError,
  workspaces,
  favoriteIds,
  isFavoritePending,
  onToggleFavorite,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
}: WorkspaceSearchResultsProps) {
  return (
    <section aria-label="Workspace search results">
      {isSearching ? (
        <p className="text-muted-foreground py-5 text-sm">Searching workspaces…</p>
      ) : isError ? (
        <p className="text-muted-foreground py-5 text-sm" role="alert">
          Could not load workspaces.
        </p>
      ) : workspaces.length === 0 ? (
        <p className="text-muted-foreground py-5 text-sm">No matching workspaces.</p>
      ) : (
        <ul
          className="border-border bg-card divide-border max-h-96 divide-y overflow-y-auto rounded-xl border"
          onScroll={(event) => {
            const list = event.currentTarget;
            if (
              list.scrollHeight - list.scrollTop - list.clientHeight < 120 &&
              hasNextPage &&
              !isFetchingNextPage
            ) {
              onFetchNextPage();
            }
          }}
        >
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <WorkspaceCard
                layout="list"
                workspace={workspace}
                isFavorite={favoriteIds.includes(workspace.id)}
                isFavoritePending={isFavoritePending}
                onToggleFavorite={onToggleFavorite}
                showFavoriteAction
              />
            </li>
          ))}
          {isFetchingNextPage && (
            <li className="text-muted-foreground px-4 py-3 text-center text-sm" role="status">
              Loading more workspaces…
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
