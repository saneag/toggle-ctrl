import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";

import type { PrismaService } from "../prisma/prisma.service.js";
import { IdParamPipe } from "./id-param.pipe.js";
import { membershipMissingError } from "./workspace-access.util.js";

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
