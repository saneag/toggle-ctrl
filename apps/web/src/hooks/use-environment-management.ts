import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { EnvironmentInput } from "../types.js";
import {
  createEnvironment,
  deleteEnvironment,
  getEnvironments,
  reorderEnvironments,
  updateEnvironment,
} from "../utils/environments.js";
import { showApiError } from "../utils/show-api-error.js";

export function useEnvironmentManagement(organizationId: string) {
  const queryClient = useQueryClient();
  const environmentsKey = ["environments", organizationId];
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: environmentsKey }),
      queryClient.invalidateQueries({ queryKey: ["plan"] }),
      queryClient.invalidateQueries({ queryKey: ["feature-toggles", organizationId] }),
    ]);
  };
  const onError = showApiError;

  const environmentsQuery = useQuery({
    queryKey: environmentsKey,
    queryFn: () => getEnvironments(organizationId),
  });
  const createMutation = useMutation({
    mutationFn: (input: EnvironmentInput) => createEnvironment(organizationId, input),
    onSuccess: async () => {
      await refresh();
      toast.success("Environment created.");
    },
    onError,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: EnvironmentInput }) =>
      updateEnvironment(organizationId, id, input),
    onSuccess: refresh,
    onError,
  });
  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => reorderEnvironments(organizationId, ids),
    onSuccess: refresh,
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      deleteEnvironment(organizationId, id, name),
    onSuccess: async () => {
      await refresh();
      toast.success("Environment deleted.");
    },
    onError,
  });

  return {
    environmentsQuery,
    createMutation,
    updateMutation,
    reorderMutation,
    deleteMutation,
  };
}
