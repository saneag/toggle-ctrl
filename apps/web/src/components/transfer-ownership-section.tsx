import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { getMembers } from "../utils/get-members.js";
import { showApiError } from "../utils/show-api-error.js";
import { transferOwnership } from "../utils/transfer-ownership.js";
import type { TransferOwnershipSectionProps } from "./plan.types.js";
import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select.js";

export function TransferOwnershipSection({
  organization,
  onTransferred,
}: TransferOwnershipSectionProps) {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const membersQuery = useQuery({
    queryKey: ["transfer-candidates", organization.id],
    queryFn: () =>
      getMembers(
        organization.id,
        { search: "", roles: ["MANAGER", "VIEWER"], statuses: ["ACTIVE"] },
        1,
      ),
  });
  const candidates = membersQuery.data?.members ?? [];
  const selected = candidates.find((member) => member.user.id === selectedUserId);
  const mutation = useMutation({
    mutationFn: () =>
      transferOwnership({ organizationId: organization.id, userId: selectedUserId }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["organization", organization.id] }),
        queryClient.invalidateQueries({ queryKey: ["members", organization.id] }),
        queryClient.invalidateQueries({ queryKey: ["organization-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["workspace-search"] }),
        queryClient.invalidateQueries({ queryKey: ["plan"] }),
      ]);
      setIsConfirmOpen(false);
      toast.success("Ownership transferred.");
      onTransferred();
    },
    onError: (error) => {
      setIsConfirmOpen(false);
      showApiError(error);
    },
  });

  return (
    <section aria-labelledby="transfer-ownership-title" className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold" id="transfer-ownership-title">
          Transfer ownership
        </h3>
        <p className="text-muted-foreground text-xs">
          The new owner becomes the admin and their plan applies to this workspace. You become a
          manager.
        </p>
      </div>
      {candidates.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Add another member to this workspace before transferring ownership.
        </p>
      ) : (
        <div className="flex items-center gap-2">
          <Select onValueChange={setSelectedUserId} value={selectedUserId}>
            <SelectTrigger aria-label="New owner" className="flex-1">
              <SelectValue placeholder="Choose a member" />
            </SelectTrigger>
            <SelectContent position="popper">
              {candidates.map((member) => (
                <SelectItem key={member.user.id} value={member.user.id}>
                  {member.user.name} ({member.user.email})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            disabled={!selected}
            onClick={() => setIsConfirmOpen(true)}
            type="button"
            variant="outline"
          >
            Transfer
          </Button>
        </div>
      )}
      <Dialog onOpenChange={setIsConfirmOpen} open={isConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer ownership?</DialogTitle>
            <DialogDescription>
              {selected?.user.name} will own {organization.name} and manage its plan limits. You
              will become a manager and cannot undo this yourself.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setIsConfirmOpen(false)} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={mutation.isPending} onClick={() => mutation.mutate()} type="button">
              {mutation.isPending ? "Transferring…" : "Transfer ownership"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
