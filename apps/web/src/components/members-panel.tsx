import { useRef, useState } from "react";

import { LoaderCircle, Trash2 } from "lucide-react";

import type { Member } from "../types.js";
import { DeleteMembersDialog } from "./delete-members-dialog.js";
import { MemberRow } from "./member-row.js";
import { MembersToolbar } from "./members-toolbar.js";
import { Button } from "./ui/button.js";
import { Card } from "./ui/card.js";
import { Checkbox } from "./ui/checkbox.js";
import type { MembersPanelProps } from "./workspace.types.js";

export function MembersPanel({
  members,
  isLoading,
  hasMoreMembers,
  isLoadingMoreMembers,
  onLoadMoreMembers,
  isAdmin,
  currentUserId,
  isRemovingMembers,
  onRemoveMembers,
  searchQuery,
  onSearchQueryChange,
  selectedRoles,
  onSelectedRolesChange,
  selectedStatuses,
  onSelectedStatusesChange,
}: MembersPanelProps) {
  const isLoadingMoreRef = useRef(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedInvitationIds, setSelectedInvitationIds] = useState<string[]>([]);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const activeFilterCount = selectedRoles.length + selectedStatuses.length;
  const selectableMembers = isAdmin
    ? members.filter((member) => member.role !== "ADMIN" && member.user.id !== currentUserId)
    : [];
  const selectableUserIds = selectableMembers
    .filter((member) => member.status !== "INVITED")
    .map((member) => member.user.id);
  const selectableInvitationIds = selectableMembers
    .filter((member) => member.status === "INVITED")
    .map((member) => member.id);
  const selectedVisibleCount =
    selectableUserIds.filter((id) => selectedUserIds.includes(id)).length +
    selectableInvitationIds.filter((id) => selectedInvitationIds.includes(id)).length;
  const selectedCount = selectedUserIds.length + selectedInvitationIds.length;
  const isAllVisibleSelected =
    selectableMembers.length > 0 && selectedVisibleCount === selectableMembers.length;
  const memberColumns = "grid-cols-[minmax(0,1fr)_7rem_6rem]";

  async function loadMoreMembers() {
    if (!hasMoreMembers || isLoadingMoreMembers || isLoadingMoreRef.current) return;
    isLoadingMoreRef.current = true;
    try {
      await onLoadMoreMembers();
    } finally {
      isLoadingMoreRef.current = false;
    }
  }

  function toggleMember(member: Member, checked: boolean) {
    if (member.status === "INVITED") {
      setSelectedInvitationIds((current) =>
        checked ? [...new Set([...current, member.id])] : current.filter((id) => id !== member.id),
      );
      return;
    }

    setSelectedUserIds((current) =>
      checked
        ? [...new Set([...current, member.user.id])]
        : current.filter((id) => id !== member.user.id),
    );
  }

  function toggleVisibleMembers(checked: boolean) {
    const visibleUserIds = new Set(selectableUserIds);
    const visibleInvitationIds = new Set(selectableInvitationIds);
    setSelectedUserIds((current) => {
      if (checked) return [...new Set([...current, ...selectableUserIds])];
      return current.filter((id) => !visibleUserIds.has(id));
    });
    setSelectedInvitationIds((current) => {
      if (checked) return [...new Set([...current, ...selectableInvitationIds])];
      return current.filter((id) => !visibleInvitationIds.has(id));
    });
  }

  async function handleDeleteSelected() {
    try {
      await onRemoveMembers({ userIds: selectedUserIds, invitationIds: selectedInvitationIds });
      setSelectedUserIds([]);
      setSelectedInvitationIds([]);
      setIsDeleteDialogOpen(false);
    } catch {
      return;
    }
  }

  return (
    <>
      <Card className="border-border overflow-visible p-0">
        <MembersToolbar
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
          selectedRoles={selectedRoles}
          onSelectedRolesChange={onSelectedRolesChange}
          selectedStatuses={selectedStatuses}
          onSelectedStatusesChange={onSelectedStatusesChange}
        />
        <div
          className="h-[28rem] overflow-y-auto overscroll-contain"
          onScroll={(event) => {
            const element = event.currentTarget;
            if (element.scrollHeight - element.scrollTop - element.clientHeight < 160) {
              void loadMoreMembers();
            }
          }}
        >
          <div
            className={`border-border text-muted-foreground bg-card sticky top-0 z-10 grid ${memberColumns} items-center gap-4 border-b px-5 py-3 text-[0.7rem] font-semibold tracking-wider`}
          >
            <span className="flex items-center gap-2">
              {isAdmin && (
                <Checkbox
                  aria-label="Select all loaded non-admin members"
                  checked={
                    isAllVisibleSelected ? true : selectedVisibleCount > 0 ? "indeterminate" : false
                  }
                  disabled={selectableMembers.length === 0 || isRemovingMembers}
                  onCheckedChange={(checked) => toggleVisibleMembers(checked === true)}
                />
              )}
              MEMBER
            </span>
            <span>ROLE</span>
            <span>STATUS</span>
          </div>
          {isLoading ? (
            <div
              className="text-muted-foreground flex items-center justify-center gap-2 px-5 py-8 text-sm"
              role="status"
            >
              <LoaderCircle aria-hidden="true" className="text-primary size-4 animate-spin" />
              Loading members…
            </div>
          ) : (
            members.map((member) => {
              const isSelected =
                member.status === "INVITED"
                  ? selectedInvitationIds.includes(member.id)
                  : selectedUserIds.includes(member.user.id);

              return (
                <MemberRow
                  columns={memberColumns}
                  isRemoving={isRemovingMembers}
                  isSelectable={
                    isAdmin && member.role !== "ADMIN" && member.user.id !== currentUserId
                  }
                  isSelected={isSelected}
                  key={member.status === "INVITED" ? member.id : member.user.id}
                  member={member}
                  onToggle={toggleMember}
                />
              );
            })
          )}
          {!isLoading && members.length === 0 && (
            <p className="text-muted-foreground px-5 py-8 text-center text-sm" role="status">
              {searchQuery.trim() || activeFilterCount > 0
                ? "No members or invitations match your search and filters."
                : "Your team is taking shape. Invite a teammate to start collaborating here."}
            </p>
          )}
          {isLoadingMoreMembers && (
            <div
              className="text-muted-foreground flex items-center justify-center gap-2 px-5 py-4 text-sm"
              role="status"
            >
              <LoaderCircle aria-hidden="true" className="text-primary size-4 animate-spin" />
              Loading more members…
            </div>
          )}
          {selectedCount > 0 && isAdmin && (
            <div className="border-border sticky bottom-0 z-10 flex items-center justify-between gap-3 rounded-b-xl border-t bg-white/85 px-5 py-3 shadow-[0_-8px_20px_rgba(23,24,54,0.08)] backdrop-blur-md">
              <span className="text-muted-foreground text-sm">{selectedCount} selected</span>
              <Button
                disabled={isRemovingMembers}
                onClick={() => setIsDeleteDialogOpen(true)}
                size="sm"
                variant="destructive"
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Delete {selectedCount === 1 ? "member" : "members"}
              </Button>
            </div>
          )}
        </div>
      </Card>
      <DeleteMembersDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        selectedCount={selectedCount}
        isRemoving={isRemovingMembers}
        onConfirm={() => void handleDeleteSelected()}
      />
    </>
  );
}
