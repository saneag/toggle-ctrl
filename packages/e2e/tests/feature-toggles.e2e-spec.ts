import request from "supertest";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

describe("Feature toggles", () => {
  let context: TestContext;
  let owner: TestClient;
  let manager: TestClient;
  let viewer: TestClient;
  let outsider: TestClient;
  let base: string;
  let organizationId: string;
  let developmentId: string;
  let productionId: string;

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Flags", email: uniqueEmail("owner") });
    manager = await signUp(context, { email: uniqueEmail("manager") });
    viewer = await signUp(context, { email: uniqueEmail("viewer") });
    outsider = await signUp(context, { email: uniqueEmail("outsider") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    base = `/organizations/${organizationId}/feature-toggles`;
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    developmentId = environments.find((item) => item.name === "Development")!.id;
    productionId = environments.find((item) => item.name === "Production")!.id;
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: manager.email, role: "MANAGER" })
      .expect(201);
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(201);
  });
  afterAll(() => context.app.close());

  it("creates toggles off by default, validates names, and blocks duplicates", async () => {
    const created = await api(owner, "post", base)
      .send({ name: "checkout-flow", description: "Controls checkout" })
      .expect(201);
    expect(created.body.enabled).toBe(false);
    await api(owner, "post", base).send({ name: "Bad Name!" }).expect(400);
    await api(owner, "post", base)
      .send({ name: "checkout-flow" })
      .expect((response) => expect([400, 409]).toContain(response.status));
  });

  it("enforces roles: managers change toggles, viewers only read, outsiders get 403", async () => {
    const created = await api(owner, "post", base).send({ name: "role-checks" }).expect(201);
    const id = created.body.id;
    const state = (environmentId: string) => `${base}/${id}/environments/${environmentId}`;
    await api(manager, "patch", state(developmentId)).send({ enabled: true }).expect(200);
    await api(manager, "patch", state(productionId)).send({ enabled: true }).expect(403);
    await api(viewer, "patch", state(developmentId)).send({ enabled: false }).expect(403);
    await api(viewer, "get", base).expect(200);
    await api(outsider, "get", base).expect(403);
    await api(owner, "patch", `${base}/${id}`).send({}).expect(400);
  });

  it("records history, archives, and restores a toggle", async () => {
    const id = (await api(owner, "post", base).send({ name: "lifecycle" }).expect(201)).body.id;
    await api(owner, "patch", `${base}/${id}/environments/${productionId}`)
      .send({ enabled: true })
      .expect(200);
    const history = await api(owner, "get", `${base}/${id}/history`).expect(200);
    expect(history.body.length).toBeGreaterThanOrEqual(2);
    await api(owner, "delete", `${base}/${id}`).expect(200);
    const deleted = await api(owner, "get", `${base}/deleted`).expect(200);
    expect(JSON.stringify(deleted.body)).toContain(id);
    await api(owner, "post", `${base}/${id}/restore`).expect(201);
  });

  it("serves active toggles to the public SDK endpoint with a valid key, and rotates keys", async () => {
    const keyPath = `/organizations/${organizationId}/feature-toggle-sdk-key`;
    const first = (await api(owner, "get", keyPath).expect(200)).body.key as string;
    expect(first).toMatch(/^tc_/);
    const publicPath = `/api/public/workspaces/${organizationId}/feature-toggles`;
    const http = request(context.app.getHttpServer());
    await http.get(publicPath).set("x-workspace-sdk-key", first).expect(200);
    await http.get(publicPath).expect((response) => expect([401, 403]).toContain(response.status));
    await api(manager, "post", `${keyPath}/rotate`).expect(403);
    const second = (await api(owner, "post", `${keyPath}/rotate`).expect(201)).body.key as string;
    expect(second).not.toBe(first);
    await http
      .get(publicPath)
      .set("x-workspace-sdk-key", first)
      .expect((response) => expect([401, 403]).toContain(response.status));
    await http.get(publicPath).set("x-workspace-sdk-key", second).expect(200);
  });
});
