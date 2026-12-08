import { randomUUID } from "node:crypto";

import type { TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp } from "./support/test-app.js";

describe("Workspaces", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it("creates a workspace on sign-up and limits free plans to one owned workspace", async () => {
    const client = await signUp(context, { organizationName: "Acme" });
    const summary = await api(client, "get", "/organizations/summary").expect(200);
    expect(summary.body).toMatchObject({ admin: 1, total: 1 });
    await api(client, "post", "/organizations").send({ name: "Second" }).expect(402);
  });

  it("reads, updates, and validates a workspace", async () => {
    const client = await signUp(context, { organizationName: "Before" });
    const list = await api(client, "get", "/organizations?scopes=admin").expect(200);
    const id = list.body.items[0].id;
    const read = await api(client, "get", `/organizations/${id}`).expect(200);
    expect(read.body.role).toBe("ADMIN");
    await api(client, "patch", `/organizations/${id}`)
      .send({ name: "After", icon: "flag", color: "teal" })
      .expect(200);
    await api(client, "patch", `/organizations/${id}`).send({ color: "not-a-color" }).expect(400);
    await api(client, "get", "/organizations/not-a-uuid").expect(400);
  });

  it("returns 403 for non-members and 404 for missing workspaces", async () => {
    const owner = await signUp(context, { organizationName: "Private" });
    const outsider = await signUp(context);
    const list = await api(owner, "get", "/organizations?scopes=admin").expect(200);
    await api(outsider, "get", `/organizations/${list.body.items[0].id}`).expect(403);
    await api(outsider, "get", `/organizations/${randomUUID()}`).expect(404);
  });

  it("favorites, searches, and deletes with the exact name", async () => {
    const client = await signUp(context, { organizationName: "Searchable Space" });
    const id = (await api(client, "get", "/organizations?scopes=admin").expect(200)).body.items[0]
      .id;
    const favorited = await api(client, "put", `/organizations/favorites/${id}`).expect(200);
    expect(favorited.body).toContain(id);
    const favorites = await api(client, "get", "/organizations?scopes=favorites").expect(200);
    expect(favorites.body.total).toBe(1);
    const found = await api(client, "get", "/organizations?search=searchable").expect(200);
    expect(found.body.total).toBe(1);
    const missing = await api(client, "get", "/organizations?search=zzz-no-match").expect(200);
    expect(missing.body.total).toBe(0);
    const unfavorited = await api(client, "delete", `/organizations/favorites/${id}`).expect(200);
    expect(unfavorited.body).not.toContain(id);
    await api(client, "delete", `/organizations/${id}`).send({ name: "wrong" }).expect(400);
    await api(client, "delete", `/organizations/${id}`)
      .send({ name: "Searchable Space" })
      .expect(200);
  });
});
