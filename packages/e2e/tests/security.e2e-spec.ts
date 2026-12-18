import request from "supertest";

import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import {
  api,
  createLegacySdkKey,
  createTestApp,
  password,
  signUp,
  uniqueEmail,
} from "./support/test-app.js";

describe("Security hardening", () => {
  const saved = { ...process.env };
  let context: TestContext;
  let owner: TestClient;
  let organizationId: string;

  const http = () => request(context.app.getHttpServer());
  const verifyToken = (email: string) => {
    const mail = context.emails.findLast(
      (item) => item.to === email && item.subject.startsWith("Verify"),
    );
    return new URL(mail!.text.match(/https?:\/\/\S+/)![0]).searchParams.get("token");
  };

  beforeAll(async () => {
    Object.assign(process.env, { AUTH_RATE_LIMIT_EMAIL_PER_15_MINUTES: "4" });
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Hardened", email: uniqueEmail("owner") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
  });
  afterAll(async () => {
    await context.app.close();
    process.env = saved;
  });

  it("keeps invitations away from accounts until they verify their email", async () => {
    const email = uniqueEmail("unverified");
    const invitee = await signUp(context, { email, verifyEmail: false });
    expect((await api(invitee, "get", "/auth/me").expect(200)).body.emailVerified).toBe(false);

    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email, role: "MANAGER" })
      .expect(409);
    await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email, role: "VIEWER" })
      .expect(201);
    expect((await api(invitee, "get", "/invitations").expect(200)).body).toEqual([]);

    const pendingId = (
      await context.app
        .get(PrismaService)
        .invitation.findFirstOrThrow({ where: { email, organizationId } })
    ).id;
    await api(invitee, "post", `/invitations/${pendingId}/accept`).expect(403);

    await http().post("/api/auth/verify-email").send({ token: "wrong" }).expect(400);
    await http()
      .post("/api/auth/verify-email")
      .send({ token: verifyToken(email) })
      .expect(200);
    expect((await api(invitee, "get", "/auth/me").expect(200)).body.emailVerified).toBe(true);
    const pending = (await api(invitee, "get", "/invitations").expect(200)).body;
    expect(pending).toHaveLength(1);
    await api(invitee, "post", `/invitations/${pending[0].id}/accept`).expect(201);
    await api(invitee, "post", "/auth/verify-email/resend").expect(400);
  });

  it("resends the verification email to unverified accounts", async () => {
    const email = uniqueEmail("resend");
    const client = await signUp(context, { email, verifyEmail: false });
    const before = context.emails.filter((mail) => mail.to === email).length;
    await api(client, "post", "/auth/verify-email/resend").expect(202);
    expect(context.emails.filter((mail) => mail.to === email)).toHaveLength(before);
  });

  it("does not let managers rename toggles that are on in a protected environment", async () => {
    const manager = await signUp(context, { email: uniqueEmail("manager") });
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: manager.email, role: "MANAGER" })
      .expect(201);
    const toggles = `/organizations/${organizationId}/feature-toggles`;
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    const production = environments.find((item) => item.name === "Production")!;
    const live = (await api(owner, "post", toggles).send({ name: "live-flag" }).expect(201)).body;
    const idle = (await api(owner, "post", toggles).send({ name: "idle-flag" }).expect(201)).body;
    await api(owner, "patch", `${toggles}/${live.id}/environments/${production.id}`)
      .send({ enabled: true })
      .expect(200);

    await api(manager, "patch", `${toggles}/${live.id}`).send({ name: "taken-over" }).expect(403);
    await api(manager, "patch", `${toggles}/${live.id}`)
      .send({ description: "Still editable" })
      .expect(200);
    await api(manager, "patch", `${toggles}/${idle.id}`).send({ name: "idle-renamed" }).expect(200);
    await api(owner, "patch", `${toggles}/${live.id}`).send({ name: "live-renamed" }).expect(200);
  });

  it("limits login attempts per email", async () => {
    const email = uniqueEmail("throttle");
    // Sign-up uses one of the four attempts allowed for this email.
    await signUp(context, { email });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await http().post("/api/auth/login").send({ email, password: "wrong" }).expect(401);
    }
    const blocked = await http().post("/api/auth/login").send({ email, password }).expect(429);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("lets admins revoke the legacy workspace key", async () => {
    const key = await createLegacySdkKey(context, organizationId);
    const list = () =>
      http()
        .get(`/api/public/workspaces/${organizationId}/feature-toggles`)
        .set("x-workspace-sdk-key", key);
    await list().expect(200);
    await api(owner, "delete", `/organizations/${organizationId}/legacy-sdk-key`)
      .expect(200)
      .expect({ revoked: true });
    await list().expect(401);
  });

  it("serves Swagger with a content security policy during local development", async () => {
    await http()
      .get("/api/sdk/v1/docs")
      .expect(200)
      .expect("Content-Security-Policy", /(?:^|;)script-src 'self'(?:;|$)/);
    await http().get("/api/sdk/v1/docs/swagger-ui-init.js").expect(200);
  });

  it("requires the signed-in user and the configured success URL for the fake checkout", async () => {
    const checkout = await api(owner, "post", "/billing/checkout")
      .send({ interval: "month" })
      .expect(200);
    const url = new URL(checkout.body.url);
    const path = `${url.pathname}?${url.searchParams.toString()}`;
    await http().get(path).expect(401);

    const other = await signUp(context, { email: uniqueEmail("other") });
    await other.agent.get(path).expect(403);

    const evil = new URLSearchParams(url.searchParams);
    evil.set("successUrl", "http://app.test.evil.example/settings/plan");
    await owner.agent.get(`${url.pathname}?${evil.toString()}`).expect(400);
    await owner.agent
      .get(path)
      .expect(302)
      .expect("Location", "http://app.test/settings/plan?checkout=success");
  });
});
