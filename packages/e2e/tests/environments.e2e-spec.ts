import request from "supertest";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import {
  api,
  createLegacySdkKey,
  createTestApp,
  setPlan,
  signUp,
  uniqueEmail,
} from "./support/test-app.js";

type EnvironmentBody = {
  id: string;
  publicId: string;
  name: string;
  position: number;
  isProtected: boolean;
  rulesVersion: number;
};

describe("Environments", () => {
  let context: TestContext;
  let owner: TestClient;
  let manager: TestClient;
  let viewer: TestClient;
  let organizationId: string;
  let base: string;
  let toggles: string;

  const listEnvironments = async () =>
    (await api(owner, "get", base).expect(200)).body as EnvironmentBody[];
  const byName = async (name: string) => (await listEnvironments()).find((e) => e.name === name)!;

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Envs", email: uniqueEmail("owner") });
    await setPlan(context, owner, "PRO");
    manager = await signUp(context, { email: uniqueEmail("manager") });
    viewer = await signUp(context, { email: uniqueEmail("viewer") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    base = `/organizations/${organizationId}/environments`;
    toggles = `/organizations/${organizationId}/feature-toggles`;
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: manager.email, role: "MANAGER" })
      .expect(201);
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(201);
  });
  afterAll(() => context.app.close());

  it("starts every workspace with Development and a protected Production", async () => {
    const environments = await listEnvironments();
    expect(
      environments.map(({ name, position, isProtected }) => [name, position, isProtected]),
    ).toEqual([
      ["Development", 0, false],
      ["Production", 1, true],
    ]);
    expect(environments[0]!.publicId).toMatch(/^[0-9A-Za-z]{12}$/);
    await api(viewer, "get", base).expect(200);
  });

  it("lets only admins add, rename, protect, reorder, and delete environments", async () => {
    await api(manager, "post", base).send({ name: "Staging" }).expect(403);
    const staging = (await api(owner, "post", base).send({ name: "Staging" }).expect(201))
      .body as EnvironmentBody;
    expect(staging).toMatchObject({ position: 2, isProtected: false });
    await api(owner, "post", base).send({ name: "staging" }).expect(409);

    const renamed = (
      await api(owner, "patch", `${base}/${staging.id}`)
        .send({ name: "QA", isProtected: true })
        .expect(200)
    ).body as EnvironmentBody;
    expect(renamed).toMatchObject({ name: "QA", isProtected: true, publicId: staging.publicId });
    await api(manager, "patch", `${base}/${staging.id}`).send({ name: "Nope" }).expect(403);

    const development = await byName("Development");
    const production = await byName("Production");
    await api(owner, "put", `${base}/order`)
      .send({ ids: [production.id, renamed.id, development.id] })
      .expect(200);
    expect((await listEnvironments()).map((item) => item.name)).toEqual([
      "Production",
      "QA",
      "Development",
    ]);
    await api(owner, "put", `${base}/order`)
      .send({ ids: [production.id] })
      .expect(400);

    await api(owner, "delete", `${base}/${renamed.id}`).send({ name: "wrong" }).expect(400);
    await api(manager, "delete", `${base}/${renamed.id}`).send({ name: "QA" }).expect(403);
    await api(owner, "delete", `${base}/${renamed.id}`).send({ name: "QA" }).expect(200);
    expect((await listEnvironments()).map((item) => item.position)).toEqual([0, 1]);
  });

  it("refuses to delete the last environment", async () => {
    const [first, second] = await listEnvironments();
    await api(owner, "delete", `${base}/${second!.id}`).send({ name: second!.name }).expect(200);
    await api(owner, "delete", `${base}/${first!.id}`).send({ name: first!.name }).expect(409);
    await api(owner, "post", base).send({ name: second!.name }).expect(201);
  });

  it("keeps Production off when a toggle is switched on in Development", async () => {
    const development = await byName("Development");
    const production = await byName("Production");
    const toggle = (await api(owner, "post", toggles).send({ name: "env-isolation" }).expect(201))
      .body;
    const before = (await byName("Production")).rulesVersion;

    await api(manager, "patch", `${toggles}/${toggle.id}/environments/${development.id}`)
      .send({ enabled: true })
      .expect(200);

    const inDevelopment = (
      await api(owner, "get", `${toggles}?environmentId=${development.id}`).expect(200)
    ).body.toggles.find((item: { id: string }) => item.id === toggle.id);
    const inProduction = (
      await api(owner, "get", `${toggles}?environmentId=${production.id}`).expect(200)
    ).body.toggles.find((item: { id: string }) => item.id === toggle.id);
    expect(inDevelopment.enabled).toBe(true);
    expect(inProduction.enabled).toBe(false);
    expect(inProduction.states).toHaveLength(2);
    expect((await byName("Production")).rulesVersion).toBe(before);
    expect((await byName("Development")).rulesVersion).toBeGreaterThan(development.rulesVersion);

    await api(manager, "patch", `${toggles}/${toggle.id}/environments/${production.id}`)
      .send({ enabled: true })
      .expect(403);
    await api(viewer, "patch", `${toggles}/${toggle.id}/environments/${development.id}`)
      .send({ enabled: false })
      .expect(403);
    await api(owner, "patch", `${toggles}/${toggle.id}/environments/${production.id}`)
      .send({ enabled: true })
      .expect(200);
    expect((await byName("Production")).rulesVersion).toBe(before + 1);

    const history = (await api(owner, "get", `${toggles}/${toggle.id}/history`).expect(200))
      .body as { environmentName: string | null }[];
    expect(history.map((event) => event.environmentName)).toEqual([
      "Production",
      "Development",
      null,
    ]);
  });

  it("adds an off state for existing toggles when an environment is created", async () => {
    const toggle = (await api(owner, "post", toggles).send({ name: "late-env" }).expect(201)).body;
    const created = (await api(owner, "post", base).send({ name: "Preview" }).expect(201))
      .body as EnvironmentBody;
    const listed = (
      await api(owner, "get", `${toggles}?environmentId=${created.id}`).expect(200)
    ).body.toggles.find((item: { id: string }) => item.id === toggle.id);
    expect(listed).toMatchObject({ environmentId: created.id, enabled: false });
  });

  it("serves the public evaluate endpoint from Production", async () => {
    const production = await byName("Production");
    const toggle = (await api(owner, "post", toggles).send({ name: "public-prod" }).expect(201))
      .body;
    await api(owner, "patch", `${toggles}/${toggle.id}/environments/${production.id}`)
      .send({ enabled: true })
      .expect(200);
    const key = await createLegacySdkKey(context, organizationId);
    const evaluated = await request(context.app.getHttpServer())
      .post(`/api/public/workspaces/${organizationId}/evaluate`)
      .set("x-workspace-sdk-key", key)
      .send({ user: { key: "anyone" } })
      .expect(200);
    expect(evaluated.body.flags["public-prod"]).toMatchObject({ value: true });
    expect(evaluated.body.flags["env-isolation"]).toMatchObject({ value: true });
  });

  it("only lets managers delete toggles that are off in protected environments", async () => {
    const production = await byName("Production");
    const toggle = (await api(owner, "post", toggles).send({ name: "guarded" }).expect(201)).body;
    await api(owner, "patch", `${toggles}/${toggle.id}/environments/${production.id}`)
      .send({ enabled: true })
      .expect(200);
    await api(manager, "delete", `${toggles}/${toggle.id}`).expect(403);
    await api(owner, "patch", `${toggles}/${toggle.id}/environments/${production.id}`)
      .send({ enabled: false })
      .expect(200);
    await api(manager, "delete", `${toggles}/${toggle.id}`).expect(200);
  });
});
