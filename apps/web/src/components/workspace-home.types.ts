import type { FormEvent } from "react";

import type { Organization } from "../types.js";
import type { WorkspaceGroupId, WorkspaceSearchScope } from "./workspace.types.js";

export type HomeWorkspaceSectionOptions = {
  section: WorkspaceGroupId;
  enabled: boolean;
  initialItems?: Organization[];
  initialTotal?: number;
};

export type WorkspaceSearchBarProps = {
  search: string;
  onSearchChange: (search: string) => void;
  scopes: WorkspaceSearchScope[];
  onScopesChange: (update: (scopes: WorkspaceSearchScope[]) => WorkspaceSearchScope[]) => void;
};

export type WorkspaceSearchResultsProps = {
  isSearching: boolean;
  isError: boolean;
  workspaces: Organization[];
  favoriteIds: string[];
  isFavoritePending: boolean;
  onToggleFavorite: (organizationId: string, isCurrentlyFavorite?: boolean) => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
};

export type WorkspaceHomeCreateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (name: string) => void;
  isPending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};
