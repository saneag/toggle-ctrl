import request from "supertest";

import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, password, setPlan, signUp, uniqueEmail } from "./support/test-app.js";

describe("Plans and limits", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  async function firstWorkspaceId(client: TestClient) {
    const list = await api(client, "get", "/organizations?scopes=admin").expect(200);
    return list.body.items[0].id as string;
  }

  async function createWorkspace(client: TestClient, name: string) {
    return (await api(client, "post", "/organizations").send({ name }).expect(201)).body
      .id as string;
  }

  it("limits Free owners to one workspace and lets Pro and super admins create more", async () => {
    const owner = await signUp(context, { organizationName: "First" });
    const blocked = await api(owner, "post", "/organizations").send({ name: "Second" }).expect(402);
    expect(blocked.body).toMatchObject({ code: "PLAN_LIMIT", limit: "workspaces", max: 1 });

    await setPlan(context, owner, "PRO");
    await createWorkspace(owner, "Second");

    const admin = await signUp(context, { organizationName: "Admin one" });
    await context.app
      .get(PrismaService)
      .user.update({ where: { id: admin.userId }, data: { isSuperAdmin: true } });
    await createWorkspace(admin, "Admin two");
  });

  it("does not count workspaces where a Free user is only invited", async () => {
    const owner = await signUp(context, { organizationName: "Hosting" });
    const guest = await signUp(context, { organizationName: "Guest own" });
    const hosting = await firstWorkspaceId(owner);
    await api(owner, "post", `/organizations/${hosting}/members`)
      .send({ email: guest.email, role: "MANAGER" })
      .expect(201);
    await api(guest, "post", "/organizations").send({ name: "Another" }).expect(402);
  });

  it("limits Free workspaces to two environments", async () => {
    const owner = await signUp(context, { organizationName: "Envs" });
    const organizationId = await firstWorkspaceId(owner);
    const blocked = await api(owner, "post", `/organizations/${organizationId}/environments`)
      .send({ name: "Staging" })
      .expect(402);
    expect(blocked.body).toMatchObject({ code: "PLAN_LIMIT", limit: "environments", max: 2 });

    await setPlan(context, owner, "PRO");
    await api(owner, "post", `/organizations/${organizationId}/environments`)
      .send({ name: "Staging" })
      .expect(201);
  });

  it("limits Free workspaces to three members including pending invitations", async () => {
    const owner = await signUp(context, { organizationName: "Team" });
    const organizationId = await firstWorkspaceId(owner);
    const first = await signUp(context);
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: first.email, role: "VIEWER" })
      .expect(201);
    await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email: uniqueEmail("invited"), role: "VIEWER" })
      .expect(201);

    const memberLimit = { code: "PLAN_LIMIT", limit: "members", max: 3 };
    const invite = await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email: uniqueEmail("late"), role: "VIEWER" })
      .expect(402);
    expect(invite.body).toMatchObject(memberLimit);
    const added = await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: uniqueEmail("new"), name: "New", role: "VIEWER" })
      .expect(402);
    expect(added.body).toMatchObject(memberLimit);

    await setPlan(context, owner, "PRO");
    await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email: uniqueEmail("pro"), role: "VIEWER" })
      .expect(201);
  });

  it("transfers ownership to another member and applies the new owner's plan", async () => {
    const owner = await signUp(context, { organizationName: "Transfer" });
    await setPlan(context, owner, "PRO");
    const organizationId = await firstWorkspaceId(owner);
    const member = await signUp(context);
    const busy = await signUp(context, { organizationName: "Busy" });
    for (const person of [member, busy]) {
      await api(owner, "post", `/organizations/${organizationId}/members`)
        .send({ email: person.email, role: "MANAGER" })
        .expect(201);
    }

    await api(member, "post", `/organizations/${organizationId}/transfer-ownership`)
      .send({ userId: member.userId })
      .expect(403);
    await api(owner, "post", `/organizations/${organizationId}/transfer-ownership`)
      .send({ userId: busy.userId })
      .expect(402);
    await api(owner, "post", `/organizations/${organizationId}/transfer-ownership`)
      .send({ userId: member.userId })
      .expect(201);

    const read = await api(member, "get", `/organizations/${organizationId}`).expect(200);
    expect(read.body).toMatchObject({ role: "ADMIN", isOwner: true, plan: "FREE" });
    const former = await api(owner, "get", `/organizations/${organizationId}`).expect(200);
    expect(former.body).toMatchObject({ role: "MANAGER", isOwner: false });
    await api(owner, "post", `/organizations/${organizationId}/transfer-ownership`)
      .send({ userId: owner.userId })
      .expect(403);
  });

  it("blocks account deletion while the user owns a workspace", async () => {
    const owner = await signUp(context, { organizationName: "Keep me" });
    const response = await api(owner, "post", "/auth/delete-account")
      .send({ email: owner.email, currentPassword: password })
      .expect(409);
    expect(response.body.message).toContain("Keep me");
  });

  it("makes extra workspaces read-only after a downgrade but keeps SDK traffic working", async () => {
    const owner = await signUp(context, { organizationName: "Oldest" });
    await setPlan(context, owner, "PRO");
    const oldest = await firstWorkspaceId(owner);
    const newest = await createWorkspace(owner, "Newest");
    const togglesPath = `/organizations/${newest}/feature-toggles`;
    await api(owner, "post", togglesPath).send({ name: "checkout" }).expect(201);
    const environments = (await api(owner, "get", `/organizations/${newest}/environments`))
      .body as {
      id: string;
    }[];
    const keysPath = `/organizations/${newest}/environments/${environments[0]!.id}/keys`;
    const keys = (await api(owner, "get", keysPath).expect(200)).body as {
      type: string;
      key: string;
    }[];
    const clientKey = keys.find((item) => item.type === "CLIENT")!.key;

    await setPlan(context, owner, "FREE");

    const readOnly = { code: "WORKSPACE_READ_ONLY" };
    const created = await api(owner, "post", togglesPath).send({ name: "other-flag" }).expect(402);
    expect(created.body).toMatchObject(readOnly);
    const environment = await api(owner, "post", `/organizations/${newest}/environments`)
      .send({ name: "Staging" })
      .expect(402);
    expect(environment.body).toMatchObject(readOnly);
    await api(owner, "post", `/organizations/${newest}/members`)
      .send({ email: uniqueEmail("late"), name: "Late", role: "VIEWER" })
      .expect(402);

    await api(owner, "get", togglesPath).expect(200);
    const read = await api(owner, "get", `/organizations/${newest}`).expect(200);
    expect(read.body).toMatchObject({ readOnly: true, plan: "FREE" });
    const oldestRead = await api(owner, "get", `/organizations/${oldest}`).expect(200);
    expect(oldestRead.body.readOnly).toBe(false);
    await api(owner, "post", `/organizations/${oldest}/feature-toggles`)
      .send({ name: "still-editable" })
      .expect(201);

    await request(context.app.getHttpServer())
      .post("/api/sdk/v1/flags")
      .set("Authorization", `Bearer ${clientKey}`)
      .send({ user: { key: "user-1" } })
      .expect(200);

    const report = await api(owner, "get", "/plan").expect(200);
    expect(report.body.workspaces.map((item: { readOnly: boolean }) => item.readOnly)).toEqual([
      false,
      true,
    ]);

    await setPlan(context, owner, "PRO");
    await api(owner, "post", togglesPath).send({ name: "other-flag" }).expect(201);
  });

  it("reports the plan, limits, and usage per owned workspace", async () => {
    const owner = await signUp(context, { organizationName: "Usage" });
    const report = await api(owner, "get", "/plan").expect(200);
    expect(report.body).toMatchObject({
      plan: "FREE",
      planSource: "DEFAULT",
      limits: {
        workspaces: { max: 1 },
        environments: { max: 2 },
        members: { max: 3 },
      },
      monthlySdkRequests: 50000,
      workspaces: [{ name: "Usage", readOnly: false, environments: 2, members: 1 }],
    });
  });
});
