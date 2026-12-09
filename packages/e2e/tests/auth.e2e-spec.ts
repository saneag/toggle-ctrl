import request from "supertest";

import type { TestContext } from "./support/e2e.types.js";
import { api, createTestApp, lastLink, password, signUp, uniqueEmail } from "./support/test-app.js";

describe("Auth", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it("serves the app version", async () => {
    await request(context.app.getHttpServer()).get("/api/version").expect(200);
  });

  it("signs up, keeps the session, and starts on the free plan without super admin", async () => {
    const client = await signUp(context);
    const me = await client.agent.get("/api/auth/me").expect(200);
    expect(me.body).toMatchObject({ email: client.email, plan: "FREE", isSuperAdmin: false });
  });

  it("rejects duplicate emails, weak passwords, bad emails, and foreign origins", async () => {
    const client = await signUp(context);
    const http = request(context.app.getHttpServer());
    await http
      .post("/api/auth/signup")
      .send({ name: "Dup", email: client.email, password, acceptTerms: true })
      .expect(409);
    await http
      .post("/api/auth/signup")
      .send({ name: "Weak", email: uniqueEmail("weak"), password: "short", acceptTerms: true })
      .expect(400);
    await http
      .post("/api/auth/signup")
      .send({ name: "Bad", email: "nope", password, acceptTerms: true })
      .expect(400);
    await http
      .post("/api/auth/signup")
      .set("Origin", "http://evil.example")
      .send({ name: "Evil", email: uniqueEmail("evil"), password, acceptTerms: true })
      .expect(403);
  });

  it("logs in with a case-insensitive email and rejects a wrong password", async () => {
    const client = await signUp(context);
    const http = request(context.app.getHttpServer());
    await http
      .post("/api/auth/login")
      .send({ email: client.email.toUpperCase(), password })
      .expect(201);
    await http
      .post("/api/auth/login")
      .send({ email: client.email, password: "Wrong!Pass#123" })
      .expect(401);
  });

  it("requires a CSRF token for changes and rejects unauthenticated requests", async () => {
    const client = await signUp(context);
    await client.agent.patch("/api/auth/profile").send({ name: "No CSRF" }).expect(403);
    await api(client, "patch", "/auth/profile").send({ name: "With CSRF" }).expect(200);
    await request(context.app.getHttpServer()).get("/api/auth/me").expect(401);
  });

  it("changes the password and invalidates the old one", async () => {
    const client = await signUp(context);
    const next = "NewStr0ng!Pass#9";
    await api(client, "patch", "/auth/password")
      .send({ currentPassword: password, newPassword: next })
      .expect(200);
    const http = request(context.app.getHttpServer());
    await http.post("/api/auth/login").send({ email: client.email, password: next }).expect(201);
    await http.post("/api/auth/login").send({ email: client.email, password }).expect(401);
  });

  it("resets a forgotten password from the emailed link, once", async () => {
    const client = await signUp(context);
    const http = request(context.app.getHttpServer());
    await http.post("/api/auth/forgot-password").send({ email: client.email }).expect(202);
    const link = new URL(lastLink(context, client.email));
    const token = link.searchParams.get("token");
    const reset = "ResetStr0ng!Pass#3";
    await http.post("/api/auth/set-password").send({ token, password: reset }).expect(201);
    await http.post("/api/auth/set-password").send({ token, password: reset }).expect(400);
    await http.post("/api/auth/login").send({ email: client.email, password: reset }).expect(201);
  });

  it("answers forgot-password the same way for unknown emails and sends nothing", async () => {
    const before = context.emails.length;
    await request(context.app.getHttpServer())
      .post("/api/auth/forgot-password")
      .send({ email: uniqueEmail("nobody") })
      .expect(202);
    expect(context.emails.length).toBe(before);
  });

  it("logs out, deactivates, and deletes accounts", async () => {
    const out = await signUp(context);
    await api(out, "post", "/auth/logout").expect(201);
    await out.agent.get("/api/auth/me").expect(401);

    const deactivated = await signUp(context);
    await api(deactivated, "post", "/auth/deactivate").expect(201);
    await request(context.app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: deactivated.email, password })
      .expect((response) => expect([401, 403]).toContain(response.status));

    const deleted = await signUp(context);
    await api(deleted, "post", "/auth/delete-account")
      .send({ email: deleted.email, currentPassword: password })
      .expect(201);
    await request(context.app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: deleted.email, password })
      .expect(401);
  });
});
