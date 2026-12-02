import { useInfiniteQuery } from "@tanstack/react-query";

import type { HomeWorkspaceSectionOptions } from "../components/workspace-home.types.js";
import { searchWorkspaces } from "../utils/search-workspaces.js";

export const workspacePageSize = 50;

export function useHomeWorkspaceSection({
  section,
  enabled,
  initialItems,
  initialTotal,
}: HomeWorkspaceSectionOptions) {
  return useInfiniteQuery({
    queryKey: ["workspace-search", "home-section", section],
    queryFn: ({ pageParam }) =>
      searchWorkspaces("", {
        scopes: [section],
        excludeFavorites: section !== "favorites" ? true : undefined,
        page: pageParam,
        pageSize: workspacePageSize,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.total ? lastPage.page + 1 : undefined,
    initialData: initialItems
      ? {
          pages: [
            {
              items: initialItems,
              total: initialTotal ?? initialItems.length,
              page: 1,
              pageSize: workspacePageSize,
            },
          ],
          pageParams: [1],
        }
      : undefined,
    enabled,
    staleTime: 30_000,
  });
}
