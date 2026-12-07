import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";

import type { PrismaService } from "../prisma/prisma.service.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { membershipMissingError, resolveWorkspaceRole } from "./workspace-access.util.js";

function prismaWith(organization: { id: string } | null): PrismaService {
  return {
    organization: { findUnique: async () => organization },
  } as unknown as PrismaService;
}

describe("membershipMissingError", () => {
  it("returns 403 when the workspace exists but the user is not a member", async () => {
    const error = await membershipMissingError(prismaWith({ id: "org" }), "org");
    expect(error).toBeInstanceOf(ForbiddenException);
  });

  it("returns 404 when the workspace does not exist", async () => {
    const error = await membershipMissingError(prismaWith(null), "org");
    expect(error).toBeInstanceOf(NotFoundException);
  });
});

describe("IdParamPipe", () => {
  it("rejects malformed ids with 400", () => {
    expect(() => new IdParamPipe().transform("not-a-uuid")).toThrow(BadRequestException);
  });

  it("accepts a valid uuid", () => {
    const id = "70943ed6-93e5-49a1-8d6b-2e955c1c3456";
    expect(new IdParamPipe().transform(id)).toBe(id);
  });
});

describe("resolveWorkspaceRole", () => {
  function prismaFor(options: {
    isSuperAdmin?: boolean;
    organization?: { id: string } | null;
    membership?: { role: string } | null;
  }): PrismaService {
    return {
      user: { findUnique: async () => ({ isSuperAdmin: options.isSuperAdmin ?? false }) },
      organization: { findUnique: async () => options.organization ?? null },
      membership: { findUnique: async () => options.membership ?? null },
    } as unknown as PrismaService;
  }

  it("returns the membership role for a regular user", async () => {
    const prisma = prismaFor({ membership: { role: "VIEWER" } });
    expect(await resolveWorkspaceRole(prisma, "user", "org")).toBe("VIEWER");
  });

  it("returns null for a non-member", async () => {
    expect(await resolveWorkspaceRole(prismaFor({}), "user", "org")).toBeNull();
  });

  it("treats a super admin as ADMIN in any existing workspace, even as a lower-role member", async () => {
    const prisma = prismaFor({
      isSuperAdmin: true,
      organization: { id: "org" },
      membership: { role: "VIEWER" },
    });
    expect(await resolveWorkspaceRole(prisma, "user", "org")).toBe("ADMIN");
  });

  it("returns null for a super admin when the workspace does not exist", async () => {
    expect(await resolveWorkspaceRole(prismaFor({ isSuperAdmin: true }), "user", "org")).toBeNull();
  });
});
