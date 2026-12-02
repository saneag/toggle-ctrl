import type { Member, MemberRole, MemberStatus } from "../types.js";

export type MembersToolbarProps = {
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  selectedRoles: MemberRole[];
  onSelectedRolesChange: (roles: MemberRole[]) => void;
  selectedStatuses: MemberStatus[];
  onSelectedStatusesChange: (statuses: MemberStatus[]) => void;
};

export type MemberRowProps = {
  member: Member;
  columns: string;
  isSelectable: boolean;
  isSelected: boolean;
  isRemoving: boolean;
  onToggle: (member: Member, checked: boolean) => void;
};

export type DeleteMembersDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCount: number;
  isRemoving: boolean;
  onConfirm: () => void;
};
