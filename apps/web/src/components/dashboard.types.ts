import type { FormEvent } from "react";

import type {
  Invitation,
  Member,
  MemberRole,
  MemberStatus,
  Organization,
  WorkspaceColor,
  WorkspaceIcon,
} from "../types.js";
import type { WorkspaceSection } from "./workspace.types.js";

export type CreateWorkspaceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (name: string) => void;
  isPending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export type WorkspaceSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: Organization | undefined;
  name: string;
  onNameChange: (name: string) => void;
  icon: WorkspaceIcon;
  onIconChange: (icon: WorkspaceIcon) => void;
  color: WorkspaceColor;
  onColorChange: (color: WorkspaceColor) => void;
  isPending: boolean;
  onSubmit: () => void;
};

export type DeleteWorkspaceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: Organization | undefined;
  confirmationName: string;
  onConfirmationNameChange: (name: string) => void;
  isPending: boolean;
  onConfirm: () => void;
};

export type PendingInvitationsProps = {
  invitations: Invitation[];
  isAccepting: boolean;
  onAccept: (invitationId: string) => void;
};

export type DashboardWelcomeProps = {
  userName: string;
  organization: Organization | undefined;
  isAdmin: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

export type DashboardSectionHeaderProps = {
  section: WorkspaceSection;
  isAdmin: boolean;
  inviteLimitMessage: string | null;
  onBack: () => void;
  onRefresh: () => void;
  onInvite: () => void;
};

export type DashboardSectionCardsProps = {
  onSelectSection: (section: WorkspaceSection) => void;
};

export type DashboardHeaderProps = {
  workspaceName: string | undefined;
  saveStatus: string;
  saveStatusColor: string;
};

export type WorkspaceMembersState = {
  members: Member[];
  isPending: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  loadNextMembers: () => Promise<void>;
  refetch: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedRoles: MemberRole[];
  setSelectedRoles: (roles: MemberRole[]) => void;
  selectedStatuses: MemberStatus[];
  setSelectedStatuses: (statuses: MemberStatus[]) => void;
};

export type WorkspaceUnavailableProps = { message: string };
