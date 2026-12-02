import { useEffect, useState } from "react";

import { useInfiniteQuery } from "@tanstack/react-query";

import type { WorkspaceMembersState } from "../components/dashboard.types.js";
import type { MemberRole, MemberStatus } from "../types.js";
import { getMembers } from "../utils/get-members.js";

export function useWorkspaceMembers(activeId: string): WorkspaceMembersState {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<MemberRole[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<MemberStatus[]>([]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  const membersQuery = useInfiniteQuery({
    queryKey: ["members", activeId, debouncedSearch, selectedRoles, selectedStatuses],
    queryFn: ({ pageParam }) =>
      getMembers(
        activeId,
        { search: debouncedSearch, roles: selectedRoles, statuses: selectedStatuses },
        pageParam,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: Boolean(activeId),
    retry: false,
  });

  return {
    members: membersQuery.data?.pages.flatMap((page) => page.members) ?? [],
    isPending: membersQuery.isPending,
    hasNextPage: membersQuery.hasNextPage ?? false,
    isFetchingNextPage: membersQuery.isFetchingNextPage,
    loadNextMembers: async () => {
      await membersQuery.fetchNextPage();
    },
    refetch: () => {
      void membersQuery.refetch();
    },
    searchQuery,
    setSearchQuery,
    selectedRoles,
    setSelectedRoles,
    selectedStatuses,
    setSelectedStatuses,
  };
}
