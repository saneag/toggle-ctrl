import { BadRequestException } from "@nestjs/common";

import type {
  MemberDirectoryEntry,
  MemberDirectoryInvitation,
  MemberDirectoryMembership,
} from "./types/member-directory.js";

export function parseMemberFilters<T extends string>(
  value: string,
  allowed: readonly T[],
  label: string,
): T[] {
  const values = value
    .split(",")
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  if (values.some((item) => !allowed.includes(item as T))) {
    throw new BadRequestException(`Invalid member ${label} filter`);
  }
  return [...new Set(values as T[])];
}

export function sortDirectoryEntries(
  memberships: MemberDirectoryMembership[],
  invitations: MemberDirectoryInvitation[],
): MemberDirectoryEntry[] {
  return [
    ...memberships.map((membership) => ({
      id: membership.userId,
      role: membership.role,
      status: membership.user.deactivatedAt ? ("DEACTIVATED" as const) : ("ACTIVE" as const),
      user: {
        id: membership.user.id,
        email: membership.user.email,
        name: membership.user.name,
      },
    })),
    ...invitations.map((invitation) => ({
      id: invitation.id,
      role: invitation.role,
      status: "INVITED" as const,
      user: { id: invitation.id, email: invitation.email, name: invitation.email },
    })),
  ].sort(
    (left, right) =>
      left.user.name.localeCompare(right.user.name) || left.user.id.localeCompare(right.user.id),
  );
}
