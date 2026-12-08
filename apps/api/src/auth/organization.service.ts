import { HttpException, HttpStatus, Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";
import { defaultEnvironmentData } from "./environment.util.js";
import {
  assertValidOrganizationSearch,
  readOrganizationUpdate,
} from "./organization-validation.util.js";
import { readRequiredText } from "./security.util.js";
import type { OrganizationSearchPage } from "./types/organization-search-page.js";
import type { OrganizationSummary } from "./types/organization-summary.js";
import type {
  CreateOrganizationInput,
  DeleteOrganizationInput,
  UpdateOrganizationInput,
} from "./types/request-payloads.js";
import { requireWorkspaceRole } from "./workspace-access.util.js";

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async getFavoriteIds(userId: string): Promise<string[]> {
    const favorites = await this.prisma.workspaceFavorite.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { organizationId: true },
    });
    return favorites.map(({ organizationId }) => organizationId);
  }

  private async isSuperAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isSuperAdmin: true },
    });
    return user?.isSuperAdmin ?? false;
  }

  private async getSuperAdminSummary(userId: string): Promise<OrganizationSummary> {
    const [total, favorites] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.workspaceFavorite.count({ where: { userId } }),
    ]);
    return {
      total,
      admin: total,
      assigned: 0,
      adminUnfavorited: total - favorites,
      assignedUnfavorited: 0,
      favorites,
    };
  }

  private superAdminOrganizationFilter(
    scopes: string[],
    favoriteIds: string[],
    excludeFavorites: boolean,
  ) {
    const includesAll = scopes.length === 0 || scopes.includes("admin");
    const included = includesAll
      ? []
      : [{ id: { in: scopes.includes("favorites") ? favoriteIds : [] } }];
    const excluded =
      excludeFavorites && favoriteIds.length > 0 ? [{ id: { notIn: favoriteIds } }] : [];
    return { AND: [...included, ...excluded] };
  }

  async getSummary(userId: string): Promise<OrganizationSummary> {
    if (await this.isSuperAdmin(userId)) return this.getSuperAdminSummary(userId);
    const [roleCounts, favoriteRecords] = await Promise.all([
      this.prisma.membership.groupBy({
        by: ["role"],
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.workspaceFavorite.findMany({
        where: { userId },
        select: { organizationId: true },
      }),
    ]);
    const countForRole = (role: "ADMIN" | "MANAGER" | "VIEWER") =>
      roleCounts.find((item) => item.role === role)?._count._all ?? 0;
    const admin = countForRole("ADMIN");
    const assigned = countForRole("MANAGER") + countForRole("VIEWER");
    const favoriteIds = favoriteRecords.map((favorite) => favorite.organizationId);
    const [adminUnfavorited, assignedUnfavorited] = await Promise.all([
      this.prisma.membership.count({
        where: { userId, role: "ADMIN", organizationId: { notIn: favoriteIds } },
      }),
      this.prisma.membership.count({
        where: {
          userId,
          role: { in: ["MANAGER", "VIEWER"] },
          organizationId: { notIn: favoriteIds },
        },
      }),
    ]);
    return {
      total: admin + assigned,
      admin,
      assigned,
      adminUnfavorited,
      assignedUnfavorited,
      favorites: favoriteIds.length,
    };
  }

  async getById(userId: string, organizationId: string) {
    const { role } = await requireWorkspaceRole(this.prisma, userId, organizationId);
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { id: true, name: true, icon: true, color: true },
    });
    return { ...organization, role };
  }

  async setFavorite(userId: string, organizationId: string, isFavorite: boolean) {
    if (isFavorite) {
      await requireWorkspaceRole(this.prisma, userId, organizationId);

      await this.prisma.workspaceFavorite.upsert({
        where: { organizationId_userId: { organizationId, userId } },
        create: { organizationId, userId },
        update: {},
      });
    } else {
      await this.prisma.workspaceFavorite.deleteMany({ where: { organizationId, userId } });
    }
    return this.getFavoriteIds(userId);
  }

  async search(
    userId: string,
    search: string,
    scopes: string[],
    excludeFavorites = false,
    page = 1,
    pageSize = 50,
  ): Promise<OrganizationSearchPage> {
    assertValidOrganizationSearch(search, scopes, page, pageSize);
    const favoriteIds =
      scopes.includes("favorites") || excludeFavorites
        ? (
            await this.prisma.workspaceFavorite.findMany({
              where: { userId },
              select: { organizationId: true },
            })
          ).map(({ organizationId }) => organizationId)
        : [];
    if (scopes.includes("favorites") && favoriteIds.length === 0 && scopes.length === 1) {
      return { items: [], total: 0, page, pageSize };
    }

    const assignedRoles: ("MANAGER" | "VIEWER")[] = ["MANAGER", "VIEWER"];
    const membershipFilters = [
      ...(scopes.includes("admin") ? [{ role: "ADMIN" as const }] : []),
      ...(scopes.includes("assigned") ? [{ role: { in: assignedRoles } }] : []),
      ...(scopes.includes("favorites") && favoriteIds.length > 0
        ? [{ organizationId: { in: favoriteIds } }]
        : []),
    ];
    const superAdmin = await this.isSuperAdmin(userId);
    const memberships = superAdmin
      ? []
      : await this.prisma.membership.findMany({
          where: {
            userId,
            ...(excludeFavorites && favoriteIds.length > 0
              ? { organizationId: { notIn: favoriteIds } }
              : {}),
            ...(scopes.length > 0 ? { OR: membershipFilters } : {}),
          },
          select: { organizationId: true, role: true },
        });
    const organizationWhere = {
      ...(superAdmin
        ? this.superAdminOrganizationFilter(scopes, favoriteIds, excludeFavorites)
        : { id: { in: memberships.map(({ organizationId }) => organizationId) } }),
      name: { contains: search.trim(), mode: "insensitive" as const },
    };
    const [total, organizations] = await Promise.all([
      this.prisma.organization.count({ where: organizationWhere }),
      this.prisma.organization.findMany({
        where: organizationWhere,
        select: { id: true, name: true, icon: true, color: true, updatedAt: true },
        orderBy: [{ updatedAt: "desc" }, { name: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const rolesByOrganizationId = new Map(
      memberships.map(({ organizationId, role }) => [organizationId, role]),
    );
    return {
      items: organizations.map((organization) => ({
        ...organization,
        role: superAdmin ? ("ADMIN" as const) : rolesByOrganizationId.get(organization.id)!,
      })),
      total,
      page,
      pageSize,
    };
  }

  create(userId: string, input: CreateOrganizationInput) {
    const name = readRequiredText(input.name, "Organization name");
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { plan: true, isSuperAdmin: true },
      });
      if (user.plan === "FREE" && !user.isSuperAdmin) {
        const adminWorkspaceCount = await tx.membership.count({
          where: { userId, role: "ADMIN" },
        });
        if (adminWorkspaceCount >= 1) {
          throw new HttpException(
            "Your free tier includes only one workspace. Upgrade to Pro for unlimited workspaces.",
            HttpStatus.PAYMENT_REQUIRED,
          );
        }
      }

      const organization = await tx.organization.create({
        data: { name, environments: { create: defaultEnvironmentData(userId) } },
      });
      await tx.membership.create({
        data: { userId, organizationId: organization.id, role: "ADMIN" },
      });
      return organization;
    });
  }

  async update(userId: string, organizationId: string, input: UpdateOrganizationInput) {
    const membership = await requireWorkspaceRole(this.prisma, userId, organizationId);
    if (membership.role !== "ADMIN")
      throw new HttpException("Admin access is required", HttpStatus.FORBIDDEN);

    const data = readOrganizationUpdate(input);
    return this.prisma.organization.update({ where: { id: organizationId }, data });
  }

  async delete(userId: string, organizationId: string, input: DeleteOrganizationInput) {
    const membership = await requireWorkspaceRole(this.prisma, userId, organizationId);
    if (membership.role !== "ADMIN")
      throw new HttpException("Admin access is required", HttpStatus.FORBIDDEN);

    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });
    if (!organization) throw new HttpException("Workspace not found", HttpStatus.NOT_FOUND);
    if (typeof input.name !== "string" || input.name !== organization.name) {
      throw new HttpException(
        "Enter the workspace name exactly to confirm deletion",
        HttpStatus.BAD_REQUEST,
      );
    }

    const result = await this.prisma.organization.deleteMany({
      where: { id: organizationId, name: organization.name },
    });
    if (result.count === 0) {
      throw new HttpException("Workspace name changed. Please try again.", HttpStatus.CONFLICT);
    }
    return { id: organizationId };
  }
}
