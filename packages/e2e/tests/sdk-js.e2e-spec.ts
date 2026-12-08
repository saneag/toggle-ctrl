import { createClient } from "../../sdk-js/src/index.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

describe("@toggle-ctrl/js against the local API", () => {
  let context: TestContext;
  let owner: TestClient;
  let baseUrl: string;
  let clientKey: string;
  let serverKey: string;

  beforeAll(async () => {
    context = await createTestApp();
    await context.app.listen(0);
    baseUrl = `${await context.app.getUrl()}/api`;
    owner = await signUp(context, { organizationName: "Sdk Js", email: uniqueEmail("owner") });
    const organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    const base = `/organizations/${organizationId}`;
    const environments = (await api(owner, "get", `${base}/environments`)).body as {
      id: string;
      name: string;
    }[];
    const productionId = environments.find((item) => item.name === "Production")!.id;
    const keysPath = `${base}/environments/${productionId}/keys`;
    const keys = (await api(owner, "get", keysPath).expect(200)).body as {
      type: string;
      key: string;
    }[];
    clientKey = keys.find((item) => item.type === "CLIENT")!.key;
    serverKey = (await api(owner, "post", keysPath).send({ type: "SERVER" }).expect(201)).body.key;

    await api(owner, "post", `${base}/feature-toggles`)
      .send({ name: "new-checkout", enabledIn: [productionId] })
      .expect(201);
    await api(owner, "post", `${base}/feature-toggles`).send({ name: "dark-mode" }).expect(201);
  });
  afterAll(() => context.app.close());

  it("reads flags in client mode", async () => {
    const client = createClient({
      key: clientKey,
      user: { key: "user-1" },
      baseUrl,
      defaults: { "dark-mode": true },
    });
    await client.ready();
    expect(client.status).toBe("ready");
    expect(client.isEnabled("new-checkout")).toBe(true);
    expect(client.getDetails("dark-mode")).toEqual({ value: false, source: "server" });
    client.destroy();
  });

  it("evaluates locally in server mode", async () => {
    const client = createClient({ key: serverKey, baseUrl });
    await client.ready();
    expect(client.status).toBe("ready");
    expect(client.getAll({ key: "user-1" })).toEqual({ "new-checkout": true, "dark-mode": false });
    await client.refresh();
    expect(client.status).toBe("ready");
    client.destroy();
  });

  it("falls back to defaults with an invalid key", async () => {
    const invalid = `tc_client_AbCdEfGhIjKl_${"x".repeat(43)}`;
    const client = createClient({
      key: invalid,
      baseUrl,
      defaults: { "dark-mode": true },
      logger: { warn: () => undefined, error: () => undefined },
    });
    await client.ready();
    expect(client.status).toBe("error");
    expect(client.isEnabled("dark-mode")).toBe(true);
    client.destroy();
  });
});
