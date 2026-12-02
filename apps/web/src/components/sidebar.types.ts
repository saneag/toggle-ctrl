import type { CurrentUser, Organization } from "../types.js";

export type SidebarFavoriteSearchProps = {
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  isSearching: boolean;
  isError: boolean;
  workspaces: Organization[];
  favoriteIds: string[];
  isFavoritePending: boolean;
  onToggleFavorite: (organizationId: string) => void;
};

export type SidebarFavoritesListProps = {
  favorites: Organization[];
  visibleFavorites: Organization[];
  activeId: string;
  isFavoritePending: boolean;
  showAllFavorites: boolean;
  onSelect: (id: string) => void;
  onToggleFavorite: (organizationId: string) => void;
  onFindWorkspace: () => void;
  onToggleShowAll: () => void;
};

export type SidebarAccountPanelProps = {
  user: CurrentUser;
  onLogout: () => void;
};
