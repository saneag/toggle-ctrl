import { type FormEvent, useState } from "react";

import { useNavigate } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { createOrganization } from "../utils/create-organization.js";

export function useWorkspaceCreation(onError: (message: string) => void) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const mutation = useMutation({
    mutationFn: createOrganization,
    onSuccess: async (created) => {
      void queryClient.invalidateQueries({ queryKey: ["organization-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-search"] });
      void queryClient.invalidateQueries({ queryKey: ["plan"] });
      navigate("/workspaces/" + created.id);
      setIsOpen(false);
      setName("");
      toast.success("New workspace was created.");
    },
    onError: (error) => onError(error.message),
  });

  function open() {
    setName("");
    setIsOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    mutation.mutate(trimmedName);
  }

  return { isOpen, setIsOpen, name, setName, mutation, open, submit };
}
