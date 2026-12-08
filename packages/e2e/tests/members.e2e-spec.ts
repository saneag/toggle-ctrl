import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, lastLink, setPlan, signUp, uniqueEmail } from "./support/test-app.js";

describe("Members and invitations", () => {
  let context: TestContext;
  let owner: TestClient;
  let manager: TestClient;
  let viewer: TestClient;
  let organizationId: string;

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Team", email: uniqueEmail("owner") });
    await setPlan(context, owner, "PRO");
    manager = await signUp(context, { email: uniqueEmail("manager") });
    viewer = await signUp(context, { email: uniqueEmail("viewer") });
    const list = await api(owner, "get", "/organizations?scopes=admin").expect(200);
    organizationId = list.body.items[0].id;
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: manager.email, role: "MANAGER" })
      .expect(201);
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(201);
  });
  afterAll(() => context.app.close());

  it("emails existing users that they were added", () => {
    expect(
      context.emails.some((mail) => mail.to === manager.email && /added/i.test(mail.subject)),
    ).toBe(true);
  });

  it("lists, filters, and searches members", async () => {
    const all = await api(owner, "get", `/organizations/${organizationId}/members`).expect(200);
    expect(all.body.members).toHaveLength(3);
    const viewers = await api(
      owner,
      "get",
      `/organizations/${organizationId}/members?roles=VIEWER`,
    ).expect(200);
    expect(viewers.body.members).toHaveLength(1);
    const found = await api(
      owner,
      "get",
      `/organizations/${organizationId}/members?search=manager`,
    ).expect(200);
    expect(found.body.members).toHaveLength(1);
  });

  it("rejects duplicate members and invalid roles", async () => {
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(409);
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: uniqueEmail("x"), name: "X", role: "SUPERUSER" })
      .expect(400);
  });

  it("limits member management to admins", async () => {
    await api(manager, "get", `/organizations/${organizationId}/members`).expect(200);
    await api(manager, "post", `/organizations/${organizationId}/members`)
      .send({ email: uniqueEmail("y"), name: "Y", role: "VIEWER" })
      .expect(403);
    await api(viewer, "delete", `/organizations/${organizationId}/members`)
      .send({ userIds: [manager.userId] })
      .expect(403);
    await api(manager, "patch", `/organizations/${organizationId}`)
      .send({ name: "Hack" })
      .expect(403);
    await api(owner, "delete", `/organizations/${organizationId}/members`)
      .send({ userIds: [owner.userId] })
      .expect(400);
  });

  it("invites a new person by email and lets them join through the link", async () => {
    const invitee = uniqueEmail("invitee");
    await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email: invitee, role: "MANAGER" })
      .expect(201);
    const token = new URL(lastLink(context, invitee)).searchParams.get("invite") ?? undefined;
    expect(token).toBeTruthy();
    const joined = await signUp(context, { email: invitee, invitationToken: token });
    const read = await api(joined, "get", `/organizations/${organizationId}`).expect(200);
    expect(read.body.role).toBe("MANAGER");
  });

  it("lets an existing user accept an invitation from their pending list", async () => {
    const existing = await signUp(context, { email: uniqueEmail("existing") });
    await api(owner, "post", `/organizations/${organizationId}/invitations`)
      .send({ email: existing.email, role: "VIEWER" })
      .expect(201);
    expect(lastLink(context, existing.email)).toBe("http://app.test/");
    const pending = await api(existing, "get", "/invitations").expect(200);
    expect(pending.body).toHaveLength(1);
    await api(existing, "post", `/invitations/${pending.body[0].id}/accept`).expect(201);
    await api(existing, "get", `/organizations/${organizationId}`).expect(200);
  });

  it("removes a member and revokes their access", async () => {
    await api(owner, "delete", `/organizations/${organizationId}/members`)
      .send({ userIds: [viewer.userId] })
      .expect(200);
    await api(viewer, "get", `/organizations/${organizationId}`).expect(403);
  });
});
