import request from "supertest";

import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestContext } from "./support/e2e.types.js";
import { api, createTestApp, password, signUp, uniqueEmail } from "./support/test-app.js";

describe("Legal and account basics", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it("requires terms acceptance on sign-up and stores the version", async () => {
    const http = request(context.app.getHttpServer());
    await http
      .post("/api/auth/signup")
      .send({ name: "No Terms", email: uniqueEmail("noterms"), password })
      .expect(400);

    const client = await signUp(context);
    const me = await client.agent.get("/api/auth/me").expect(200);
    expect(me.body.termsVersion).toBe(me.body.currentTermsVersion);
    expect(me.body.termsAcceptedAt).toBeTruthy();
  });

  it("asks an existing user once and records acceptance", async () => {
    const client = await signUp(context);
    await context.app.get(PrismaService).user.update({
      where: { id: client.userId },
      data: { termsAcceptedAt: null, termsVersion: null },
    });
    const before = await client.agent.get("/api/auth/me").expect(200);
    expect(before.body.termsVersion).toBeNull();

    const accepted = await api(client, "post", "/auth/accept-terms").expect(201);
    expect(accepted.body.termsVersion).toBe(accepted.body.currentTermsVersion);
    const after = await client.agent.get("/api/auth/me").expect(200);
    expect(after.body.termsVersion).toBe(after.body.currentTermsVersion);
  });

  it("exports only the user's own data, once per hour", async () => {
    const owner = await signUp(context, { organizationName: "Mine" });
    const other = await signUp(context, { organizationName: "Theirs" });
    const organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    await api(owner, "post", `/organizations/${organizationId}/feature-toggles`)
      .send({ name: "my-flag" })
      .expect(201);
    const otherOrganizationId = (await api(other, "get", "/organizations?scopes=admin").expect(200))
      .body.items[0].id;
    await api(other, "post", `/organizations/${otherOrganizationId}/feature-toggles`)
      .send({ name: "their-flag" })
      .expect(201);

    const exported = await api(owner, "post", "/auth/export").expect(201);
    expect(exported.body.profile.email).toBe(owner.email);
    expect(exported.body.profile.passwordHash).toBeUndefined();
    expect(exported.body.memberships).toHaveLength(1);
    expect(exported.body.ownedWorkspaces).toHaveLength(1);
    expect(exported.body.ownedWorkspaces[0].environments.length).toBeGreaterThan(0);
    expect(
      exported.body.ownedWorkspaces[0].featureToggles.map((t: { name: string }) => t.name),
    ).toEqual(["my-flag"]);
    expect(exported.body.auditEvents.length).toBeGreaterThan(0);
    expect(JSON.stringify(exported.body)).not.toContain("their-flag");

    await api(owner, "post", "/auth/export").expect(429);
  });
});
