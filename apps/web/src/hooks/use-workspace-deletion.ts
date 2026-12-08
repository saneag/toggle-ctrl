import { useState } from "react";

import { useNavigate } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { deleteOrganization } from "../utils/delete-organization.js";

export function useWorkspaceDeletion(activeId: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmationName, setConfirmationName] = useState("");
  const mutation = useMutation({
    mutationFn: () => deleteOrganization(activeId, confirmationName),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["organization-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-search"] }),
        queryClient.invalidateQueries({ queryKey: ["plan"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-favorites"] }),
      ]);
      setIsOpen(false);
      setConfirmationName("");
      toast.success("Workspace deleted.");
      navigate("/");
    },
    onError: (error) => toast.error(error.message),
  });

  function open() {
    setConfirmationName("");
    mutation.reset();
    setIsOpen(true);
  }

  return { isOpen, setIsOpen, confirmationName, setConfirmationName, mutation, open };
}
