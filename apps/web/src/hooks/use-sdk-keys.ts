import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { SdkKeyInput } from "../types.js";
import {
  createSdkKey,
  getSdkKeys,
  revokeSdkKey,
  rotateSdkKey,
  updateSdkKey,
} from "../utils/sdk-keys.js";

export function useSdkKeys(organizationId: string, environmentId: string) {
  const queryClient = useQueryClient();
  const queryKey = ["sdk-keys", organizationId, environmentId];
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const onError = (error: Error) => toast.error(error.message);

  const keysQuery = useQuery({
    queryKey,
    queryFn: () => getSdkKeys(organizationId, environmentId),
  });
  const createMutation = useMutation({
    mutationFn: (input: SdkKeyInput) => createSdkKey(organizationId, environmentId, input),
    onSuccess: refresh,
    onError,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: SdkKeyInput }) =>
      updateSdkKey(organizationId, environmentId, id, input),
    onSuccess: async () => {
      await refresh();
      toast.success("Key updated.");
    },
    onError,
  });
  const rotateMutation = useMutation({
    mutationFn: ({ id, immediately }: { id: string; immediately: boolean }) =>
      rotateSdkKey(organizationId, environmentId, id, immediately),
    onSuccess: refresh,
    onError,
  });
  const revokeMutation = useMutation({
    mutationFn: (id: string) => revokeSdkKey(organizationId, environmentId, id),
    onSuccess: async () => {
      await refresh();
      toast.success("Key revoked.");
    },
    onError,
  });

  return { keysQuery, createMutation, updateMutation, rotateMutation, revokeMutation };
}
