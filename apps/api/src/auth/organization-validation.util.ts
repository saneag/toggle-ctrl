import { HttpException, HttpStatus } from "@nestjs/common";

import { readRequiredText } from "./security.util.js";
import type { OrganizationSearchScope } from "./types/organization-search.js";
import type { OrganizationUpdateData } from "./types/organization-update.js";
import type { UpdateOrganizationInput } from "./types/request-payloads.js";

const organizationIcons = [
  "flag",
  "zap",
  "rocket",
  "flask",
  "target",
  "layers",
  "code",
  "building",
  "bell",
  "book",
  "briefcase",
  "cloud",
  "compass",
  "database",
  "flame",
  "globe",
  "heart",
  "key",
  "lightbulb",
  "lock",
  "message",
  "package",
  "puzzle",
  "shield",
  "users",
  "wrench",
  "workflow",
  "coffee",
] as const;
const organizationColors = [
  "teal",
  "blue",
  "indigo",
  "violet",
  "rose",
  "orange",
  "amber",
  "slate",
] as const;

export function readOrganizationUpdate(input: UpdateOrganizationInput): OrganizationUpdateData {
  const data: OrganizationUpdateData = {};
  if (input.name !== undefined) data.name = readRequiredText(input.name, "Workspace name");
  if (input.icon !== undefined) {
    if (
      typeof input.icon !== "string" ||
      !organizationIcons.includes(input.icon as (typeof organizationIcons)[number])
    ) {
      throw new HttpException("Choose a valid workspace icon", HttpStatus.BAD_REQUEST);
    }
    data.icon = input.icon as (typeof organizationIcons)[number];
  }
  if (input.color !== undefined) {
    if (
      typeof input.color !== "string" ||
      !organizationColors.includes(input.color as (typeof organizationColors)[number])
    ) {
      throw new HttpException("Choose a valid workspace color", HttpStatus.BAD_REQUEST);
    }
    data.color = input.color as (typeof organizationColors)[number];
  }
  if (!Object.keys(data).length)
    throw new HttpException("Workspace name, icon, or color is required", HttpStatus.BAD_REQUEST);
  return data;
}

export function assertValidOrganizationSearch(
  search: string,
  scopes: string[],
  page: number,
  pageSize: number,
): void {
  if (typeof search !== "string") {
    throw new HttpException("Search must be text", HttpStatus.BAD_REQUEST);
  }
  if (search.length > 120) {
    throw new HttpException("Search must be 120 characters or fewer", HttpStatus.BAD_REQUEST);
  }
  if (!Number.isInteger(page) || page < 1) {
    throw new HttpException("Page must be a positive integer", HttpStatus.BAD_REQUEST);
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new HttpException("Page size must be between 1 and 50", HttpStatus.BAD_REQUEST);
  }
  const allowedScopes: OrganizationSearchScope[] = ["favorites", "admin", "assigned"];
  if (
    !Array.isArray(scopes) ||
    scopes.some((scope) => !allowedScopes.includes(scope as OrganizationSearchScope))
  ) {
    throw new HttpException("Choose a valid workspace search filter", HttpStatus.BAD_REQUEST);
  }
}
