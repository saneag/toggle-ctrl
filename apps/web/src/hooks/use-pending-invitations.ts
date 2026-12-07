import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { acceptInvitation } from "../utils/accept-invitation.js";
import { getInvitations } from "../utils/get-invitations.js";

export function usePendingInvitations() {
  const queryClient = useQueryClient();
  const invitationsQuery = useQuery({
    queryKey: ["invitations"],
    queryFn: getInvitations,
    retry: false,
  });
  const acceptMutation = useMutation({
    mutationFn: acceptInvitation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["invitations"] }),
        queryClient.invalidateQueries({ queryKey: ["organization-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-search"] }),
      ]);
      toast.success("Invitation accepted.");
    },
    onError: (error) => toast.error(error.message),
  });

  return {
    invitations: invitationsQuery.data ?? [],
    isAccepting: acceptMutation.isPending,
    accept: (invitationId: string) => acceptMutation.mutate(invitationId),
  };
}
