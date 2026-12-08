import request from "supertest";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createLegacySdkKey, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

type KeyBody = { type: "CLIENT" | "SERVER"; key: string | null };

describe("Public SDK API v1", () => {
  let context: TestContext;
  let owner: TestClient;
  let organizationId: string;
  let productionId: string;
  let toggles: string;
  let clientKey: string;
  let serverKey: string;

  const http = () => request(context.app.getHttpServer());
  const flags = (
    key: string | undefined,
    body: object = { user: { key: "user-1" } },
    query = "",
  ) => {
    const call = http().post(`/api/sdk/v1/flags${query}`);
    return (key ? call.set("Authorization", `Bearer ${key}`) : call).send(body);
  };
  const rules = (key: string) =>
    http().get("/api/sdk/v1/rules").set("Authorization", `Bearer ${key}`);
  const expectError = (response: request.Response, status: number, code: string) => {
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error: { code, message: expect.any(String) } });
  };

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Sdk Api", email: uniqueEmail("owner") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    toggles = `/organizations/${organizationId}/feature-toggles`;
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    productionId = environments.find((item) => item.name === "Production")!.id;
    const keysPath = `/organizations/${organizationId}/environments/${productionId}/keys`;
    const keys = (await api(owner, "get", keysPath).expect(200)).body as KeyBody[];
    clientKey = keys.find((item) => item.type === "CLIENT")!.key!;
    serverKey = (await api(owner, "post", keysPath).send({ type: "SERVER" }).expect(201)).body.key;
  });
  afterAll(() => context.app.close());

  it("answers health without a key", async () => {
    const response = await http().get("/api/sdk/v1/health").expect(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns an empty flag map for an environment without toggles", async () => {
    const response = await flags(clientKey).expect(200);
    expect(response.body).toMatchObject({
      environment: { id: expect.any(String), name: "Production" },
      flags: {},
    });
    expect(response.body.reasons).toBeUndefined();
  });

  it("evaluates flags for client and server keys and adds reasons on request", async () => {
    await api(owner, "post", toggles)
      .send({ name: "new-checkout", enabledIn: [productionId] })
      .expect(201);
    await api(owner, "post", toggles).send({ name: "dark-mode" }).expect(201);

    for (const key of [clientKey, serverKey]) {
      const response = await flags(key).expect(200);
      expect(response.body.flags).toEqual({ "new-checkout": true, "dark-mode": false });
      expect(new Date(response.body.evaluatedAt).toString()).not.toBe("Invalid Date");
    }
    const withReasons = await flags(clientKey, undefined, "?reasons=true").expect(200);
    expect(withReasons.body.reasons["dark-mode"]).toEqual({ kind: "DISABLED" });
  });

  it("uses the error shape for every error code", async () => {
    expectError(await flags(undefined), 401, "MISSING_KEY");
    expectError(await flags("tc_client_nope"), 401, "INVALID_KEY");
    expectError(await flags(clientKey, {}), 400, "INVALID_REQUEST");
    expectError(await flags(clientKey, { user: { attributes: {} } }), 400, "INVALID_REQUEST");
    expectError(await rules(clientKey), 403, "KEY_TYPE_NOT_ALLOWED");
    expectError(
      await http()
        .post("/api/sdk/v1/flags")
        .set("Authorization", `Bearer ${clientKey}`)
        .set("Content-Type", "application/json")
        .send("{not json"),
      400,
      "INVALID_REQUEST",
    );
    expectError(
      await flags(clientKey, { user: { key: "u", attributes: { big: "x".repeat(20_000) } } }),
      400,
      "INVALID_REQUEST",
    );
  });

  it("rejects chunked and very large bodies with the error shape", async () => {
    await context.app.listen(0);
    const payload = JSON.stringify({ user: { key: "u", attributes: { a: "x".repeat(20_000) } } });
    const response = await fetch(`${await context.app.getUrl()}/api/sdk/v1/flags`, {
      method: "POST",
      headers: { Authorization: `Bearer ${clientKey}`, "Content-Type": "application/json" },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(payload));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { code: "INVALID_REQUEST", message: expect.any(String) },
    });
    expectError(
      await flags(clientKey, { user: { key: "u", attributes: { a: "x".repeat(200_000) } } }),
      400,
      "INVALID_REQUEST",
    );
  });

  it("rejects an origin that is not in the client key's list", async () => {
    const keysPath = `/organizations/${organizationId}/environments/${productionId}/keys`;
    const restricted = (
      await api(owner, "post", keysPath)
        .send({ type: "CLIENT", allowedOrigins: ["https://app.example.com"] })
        .expect(201)
    ).body.key as string;
    expectError(
      await flags(restricted).set("Origin", "https://evil.example.com"),
      403,
      "ORIGIN_NOT_ALLOWED",
    );
    await flags(restricted).set("Origin", "https://app.example.com").expect(200);
  });

  it("answers 405 with the error shape for HEAD, unknown methods and wrong methods", async () => {
    const head = await http().head("/api/sdk/v1/health");
    expect(head.status).toBe(405);
    expectError(await http().delete("/api/sdk/v1/flags"), 405, "METHOD_NOT_ALLOWED");
    expectError(await http().get("/api/sdk/v1/flags"), 405, "METHOD_NOT_ALLOWED");
  });

  it("serves rules with an ETag and answers 304 when nothing changed", async () => {
    const first = await rules(serverKey).expect(200);
    expect(first.headers["cache-control"]).toBe("no-cache");
    expect(first.headers.etag).toMatch(/^"env-[0-9A-Za-z]+-v\d+"$/);
    expect(first.body.toggles.map((item: { name: string }) => item.name)).toEqual([
      "dark-mode",
      "new-checkout",
    ]);
    const second = await rules(serverKey).set("If-None-Match", first.headers.etag).expect(304);
    expect(second.text).toBe("");
  });

  it("shows toggle changes immediately and changes the ETag", async () => {
    const before = await rules(serverKey).expect(200);
    const id = before.body.toggles.find((item: { name: string }) => item.name === "dark-mode").id;

    await api(owner, "patch", `${toggles}/${id}/environments/${productionId}`)
      .send({ enabled: true })
      .expect(200);
    expect((await flags(clientKey).expect(200)).body.flags["dark-mode"]).toBe(true);
    const afterToggle = await rules(serverKey).expect(200);
    expect(afterToggle.headers.etag).not.toBe(before.headers.etag);

    await api(owner, "delete", `${toggles}/${id}`).expect(200);
    expect((await flags(clientKey).expect(200)).body.flags).toEqual({ "new-checkout": true });

    await api(owner, "post", `${toggles}/${id}/restore`).expect(201);
    expect((await flags(clientKey).expect(200)).body.flags).toEqual({
      "dark-mode": false,
      "new-checkout": true,
    });
  });

  it("opens CORS for SDK routes only and leaves the dashboard allowlist unchanged", async () => {
    const sdkPreflight = await http()
      .options("/api/sdk/v1/flags")
      .set("Origin", "https://any.example.org")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");
    expect(sdkPreflight.status).toBe(204);
    expect(sdkPreflight.headers["access-control-allow-origin"]).toBe("*");
    expect(sdkPreflight.headers["access-control-allow-credentials"]).toBeUndefined();
    expect(sdkPreflight.headers["access-control-allow-headers"]).toBe(
      "Authorization, Content-Type, If-None-Match",
    );
    expect(sdkPreflight.headers["access-control-max-age"]).toBe("86400");

    const sdkResponse = await flags(clientKey).set("Origin", "https://any.example.org");
    expect(sdkResponse.headers["access-control-allow-origin"]).toBe("*");
    expect(sdkResponse.headers["access-control-expose-headers"]).toBe("ETag, Retry-After");

    const dashboardPreflight = (origin: string) =>
      http()
        .options("/api/auth/login")
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "POST");
    const blocked = await dashboardPreflight("https://any.example.org");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
    const allowed = await dashboardPreflight("http://app.test");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://app.test");
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("publishes the OpenAPI document for the SDK API", async () => {
    const response = await http().get("/api/sdk/v1/openapi.json").expect(200);
    expect(Object.keys(response.body.paths).sort()).toEqual([
      "/api/sdk/v1/flags",
      "/api/sdk/v1/health",
      "/api/sdk/v1/rules",
    ]);
  });

  it("keeps the deprecated public routes working with deprecation headers", async () => {
    const legacyKey = await createLegacySdkKey(context, organizationId);
    const base = `/api/public/workspaces/${organizationId}`;
    const list = await http().get(`${base}/feature-toggles`).set("x-workspace-sdk-key", legacyKey);
    const evaluate = await http()
      .post(`${base}/evaluate`)
      .set("x-workspace-sdk-key", legacyKey)
      .send({ user: { key: "user-1" } });
    for (const response of [list, evaluate]) {
      expect(response.status).toBe(200);
      expect(response.headers.deprecation).toBe("true");
      expect(response.headers.sunset).toMatch(/GMT$/);
    }
  });
});
