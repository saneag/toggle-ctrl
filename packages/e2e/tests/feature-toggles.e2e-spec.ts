import request from "supertest";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createLegacySdkKey, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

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

  it("filters the list by search, state, and targeting", async () => {
    const own = async (name: string, description: string) =>
      (await api(owner, "post", base).send({ name, description }).expect(201)).body.id as string;
    const alpha = await own("filter-alpha", "Handles Payments");
    const beta = await own("filter-beta", "Handles emails");
    await api(owner, "patch", `${base}/${alpha}/environments/${developmentId}`)
      .send({ enabled: true })
      .expect(200);
    await api(owner, "patch", `${base}/${beta}/environments/${developmentId}`)
      .send({ targeting: { allowKeys: ["vip"], denyKeys: [], rules: [], defaultRollout: 100 } })
      .expect(200);
    const names = async (query: string) =>
      (
        (await api(owner, "get", `${base}?environmentId=${developmentId}&${query}`).expect(200))
          .body.toggles as { name: string }[]
      ).map((toggle) => toggle.name);

    expect(await names("search=PAYMENTS")).toEqual(["filter-alpha"]);
    expect(await names("search=filter-b")).toEqual(["filter-beta"]);
    expect(await names("search=filter&state=on")).toEqual(["filter-alpha"]);
    expect(await names("search=filter&state=off")).toEqual(["filter-beta"]);
    expect(await names("search=filter&targeted=true")).toEqual(["filter-beta"]);
    expect(await names("search=filter&state=on&targeted=true")).toEqual([]);
    const page = await api(owner, "get", `${base}?environmentId=${developmentId}&search=filter`);
    expect(page.body.total).toBe(2);
    await api(owner, "get", `${base}?search=a&search=b`).expect(400);
    await api(owner, "get", `${base}?state=maybe`).expect(400);
    await api(owner, "get", `${base}?targeted=false`).expect(400);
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

  it("serves active toggles to the deprecated public endpoint with a valid legacy key", async () => {
    const key = await createLegacySdkKey(context, organizationId);
    const publicPath = `/api/public/workspaces/${organizationId}/feature-toggles`;
    const http = request(context.app.getHttpServer());
    await http.get(publicPath).set("x-workspace-sdk-key", key).expect(200);
    await http.get(publicPath).expect((response) => expect([401, 403]).toContain(response.status));
    await http
      .get(publicPath)
      .set("x-workspace-sdk-key", `${key}x`)
      .expect((response) => expect([401, 403]).toContain(response.status));
  });
});
