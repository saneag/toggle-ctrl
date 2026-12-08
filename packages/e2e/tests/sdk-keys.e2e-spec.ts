import { SdkKeyAuthService } from "../../../apps/api/src/auth/sdk-key-auth.service.js";
import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, setPlan, signUp, uniqueEmail } from "./support/test-app.js";

type KeyBody = {
  id: string;
  keyId: string;
  type: "CLIENT" | "SERVER";
  label: string | null;
  key: string | null;
  secretHint: string;
  allowedOrigins: string[];
  expiresAt: string | null;
  usedFromBrowser: boolean;
  createdBy: string | null;
};

describe("SDK keys", () => {
  let context: TestContext;
  let prisma: PrismaService;
  let owner: TestClient;
  let manager: TestClient;
  let viewer: TestClient;
  let outsider: TestClient;
  let organizationId: string;
  let developmentId: string;
  let productionId: string;

  const keysPath = (environmentId = developmentId) =>
    `/organizations/${organizationId}/environments/${environmentId}/keys`;
  const listKeys = async (environmentId = developmentId) =>
    (await api(owner, "get", keysPath(environmentId)).expect(200)).body as KeyBody[];
  const createServerKey = async (body: object = {}, environmentId = developmentId) =>
    (
      await api(owner, "post", keysPath(environmentId))
        .send({ type: "SERVER", ...body })
        .expect(201)
    ).body as KeyBody & { key: string };

  beforeAll(async () => {
    context = await createTestApp();
    prisma = context.app.get(PrismaService);
    owner = await signUp(context, { organizationName: "Keys", email: uniqueEmail("owner") });
    await setPlan(context, owner, "PRO");
    manager = await signUp(context, { email: uniqueEmail("manager") });
    viewer = await signUp(context, { email: uniqueEmail("viewer") });
    outsider = await signUp(context, { email: uniqueEmail("outsider") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    for (const [client, role] of [
      [manager, "MANAGER"],
      [viewer, "VIEWER"],
    ] as const) {
      await api(owner, "post", `/organizations/${organizationId}/members`)
        .send({ email: client.email, role })
        .expect(201);
    }
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    developmentId = environments.find((item) => item.name === "Development")!.id;
    productionId = environments.find((item) => item.name === "Production")!.id;
  });
  afterAll(() => context.app.close());

  it("gives every new environment one client key with the full key visible to members", async () => {
    for (const environmentId of [developmentId, productionId]) {
      const keys = (await api(viewer, "get", keysPath(environmentId)).expect(200))
        .body as KeyBody[];
      expect(keys).toHaveLength(1);
      expect(keys[0]).toMatchObject({ type: "CLIENT", allowedOrigins: [] });
      expect(keys[0]!.key).toMatch(/^tc_client_[0-9A-Za-z]{12}_[A-Za-z0-9_-]{43}$/);
      expect(keys[0]!.key).toContain(keys[0]!.keyId);
    }
    const staging = (
      await api(owner, "post", `/organizations/${organizationId}/environments`)
        .send({ name: "Staging" })
        .expect(201)
    ).body;
    expect(await listKeys(staging.id)).toHaveLength(1);
  });

  it("hides workspaces from non-members", async () => {
    await api(outsider, "get", keysPath()).expect(403);
  });

  it("shows a server key once and only its hint afterwards", async () => {
    const created = await createServerKey({ label: "backend" });
    expect(created.key).toMatch(/^tc_server_[0-9A-Za-z]{12}_[A-Za-z0-9_-]{43}$/);
    expect(created.secretHint).toBe(created.key.slice(-4));

    const stored = await prisma.sdkKey.findUniqueOrThrow({ where: { keyId: created.keyId } });
    expect(stored.secret).toBeNull();
    expect(stored.secretHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(created.key.slice(-43));

    const listed = (await listKeys()).find((item) => item.keyId === created.keyId)!;
    expect(listed).toMatchObject({ label: "backend", key: null, secretHint: created.secretHint });
    const secret = created.key.slice(-43);
    const viewerList = (await api(viewer, "get", keysPath()).expect(200)).body;
    expect(JSON.stringify(viewerList)).not.toContain(secret);
  });

  it("lets only admins create, change, rotate, and revoke keys", async () => {
    const key = (await listKeys())[0]!;
    for (const client of [manager, viewer]) {
      await api(client, "post", keysPath()).send({ type: "SERVER" }).expect(403);
      await api(client, "patch", `${keysPath()}/${key.id}`).send({ label: "x" }).expect(403);
      await api(client, "post", `${keysPath()}/${key.id}/rotate`).send({}).expect(403);
      await api(client, "delete", `${keysPath()}/${key.id}`).expect(403);
    }
  });

  it("validates the key type, label, and origins", async () => {
    await api(owner, "post", keysPath()).send({}).expect(400);
    await api(owner, "post", keysPath()).send({ type: "OTHER" }).expect(400);
    await api(owner, "post", keysPath()).send({ type: "SERVER", label: "" }).expect(400);
    await api(owner, "post", keysPath())
      .send({ type: "SERVER", label: "a".repeat(61) })
      .expect(400);
    await api(owner, "post", keysPath())
      .send({ type: "SERVER", allowedOrigins: ["https://app.example.com"] })
      .expect(400);
    await api(owner, "post", keysPath())
      .send({ type: "CLIENT", allowedOrigins: ["https://app.example.com/path"] })
      .expect(400);
  });

  it("updates the label and allowed origins of a client key", async () => {
    const extra = (
      await api(owner, "post", keysPath())
        .send({ type: "CLIENT", label: "web", allowedOrigins: ["https://App.example.com"] })
        .expect(201)
    ).body as KeyBody;
    expect(extra.allowedOrigins).toEqual(["https://app.example.com"]);
    expect(extra.key).toMatch(/^tc_client_/);

    const updated = (
      await api(owner, "patch", `${keysPath()}/${extra.id}`)
        .send({ label: "marketing site", allowedOrigins: ["https://*.example.com"] })
        .expect(200)
    ).body as KeyBody;
    expect(updated).toMatchObject({
      label: "marketing site",
      allowedOrigins: ["https://*.example.com"],
    });
    await api(owner, "patch", `${keysPath()}/${extra.id}`).send({}).expect(400);
    await api(owner, "patch", `${keysPath()}/${extra.id}`)
      .send({ allowedOrigins: "https://example.com" })
      .expect(400);
  });

  it("does not accept allowed origins on a server key", async () => {
    const server = await createServerKey();
    await api(owner, "patch", `${keysPath()}/${server.id}`)
      .send({ allowedOrigins: ["https://app.example.com"] })
      .expect(400);
  });

  it("rotates with a 24 hour grace period by default", async () => {
    const original = await createServerKey({ label: "rotating" });
    const before = Date.now();
    const rotated = (
      await api(owner, "post", `${keysPath()}/${original.id}/rotate`).send({}).expect(201)
    ).body as { key: KeyBody & { key: string }; previousExpiresAt: string };

    expect(rotated.key.key).not.toBe(original.key);
    expect(rotated.key).toMatchObject({ type: "SERVER", label: "rotating", expiresAt: null });
    const graceMs = new Date(rotated.previousExpiresAt).getTime() - before;
    expect(graceMs).toBeGreaterThan(24 * 60 * 60 * 1000 - 60_000);
    expect(graceMs).toBeLessThan(24 * 60 * 60 * 1000 + 60_000);

    const listed = await listKeys();
    expect(listed.find((item) => item.keyId === original.keyId)?.expiresAt).toBe(
      rotated.previousExpiresAt,
    );
    expect(listed.some((item) => item.keyId === rotated.key.keyId)).toBe(true);

    await api(owner, "post", `${keysPath()}/${original.id}/rotate`).send({}).expect(409);
  });

  it("copies client key settings when rotating and can revoke the old key immediately", async () => {
    const client = (
      await api(owner, "post", keysPath())
        .send({ type: "CLIENT", label: "mobile", allowedOrigins: ["https://m.example.com"] })
        .expect(201)
    ).body as KeyBody;
    const rotated = (
      await api(owner, "post", `${keysPath()}/${client.id}/rotate`)
        .send({ immediately: true })
        .expect(201)
    ).body as { key: KeyBody };

    expect(rotated.key).toMatchObject({
      type: "CLIENT",
      label: "mobile",
      allowedOrigins: ["https://m.example.com"],
    });
    expect((await listKeys()).some((item) => item.id === client.id)).toBe(false);
    const stored = await prisma.sdkKey.findUniqueOrThrow({ where: { id: client.id } });
    expect(stored.revokedAt).not.toBeNull();
    await api(owner, "post", `${keysPath()}/${client.id}/rotate`).send({}).expect(404);
    await api(owner, "post", `${keysPath()}/${rotated.key.id}/rotate`)
      .send({ immediately: "yes" })
      .expect(400);
  });

  it("revokes a key right away", async () => {
    const server = await createServerKey();
    await api(owner, "delete", `${keysPath()}/${server.id}`).expect(200);
    expect((await listKeys()).some((item) => item.id === server.id)).toBe(false);
    await api(owner, "delete", `${keysPath()}/${server.id}`).expect(404);
  });

  it("does not reach keys through another environment or workspace", async () => {
    const server = await createServerKey();
    await api(owner, "delete", `${keysPath(productionId)}/${server.id}`).expect(404);
    await api(owner, "post", `${keysPath(productionId)}/${server.id}/rotate`)
      .send({})
      .expect(404);
    await api(outsider, "delete", `${keysPath()}/${server.id}`).expect(403);
    await api(owner, "get", keysPath("00000000-0000-4000-8000-000000000000")).expect(404);
  });

  it("records create, rotate, and revoke events without any secret", async () => {
    const server = await createServerKey({ label: "audited" });
    const rotated = (
      await api(owner, "post", `${keysPath()}/${server.id}/rotate`)
        .send({ immediately: true })
        .expect(201)
    ).body.key as KeyBody;
    await api(owner, "delete", `${keysPath()}/${rotated.id}`).expect(200);

    const events = await prisma.sdkKeyAuditEvent.findMany({
      where: { organizationId, keyId: { in: [server.keyId, rotated.keyId] } },
    });
    const summary = events.map((event) => `${event.keyId}:${event.action}`).sort();
    expect(summary).toEqual(
      [
        `${server.keyId}:CREATE`,
        `${server.keyId}:ROTATE`,
        `${rotated.keyId}:CREATE`,
        `${rotated.keyId}:REVOKE`,
      ].sort(),
    );
    expect(events.every((event) => event.actorId === owner.userId)).toBe(true);
    expect(JSON.stringify(events)).not.toContain(server.key.slice(-43));
  });

  it("revokes all keys of a deleted environment and keeps their history", async () => {
    const environment = (
      await api(owner, "post", `/organizations/${organizationId}/environments`)
        .send({ name: "Temporary" })
        .expect(201)
    ).body as { id: string };
    const server = await createServerKey({}, environment.id);
    const [client] = await listKeys(environment.id);

    await api(owner, "delete", `/organizations/${organizationId}/environments/${environment.id}`)
      .send({ name: "Temporary" })
      .expect(200);

    expect(await prisma.sdkKey.count({ where: { environmentId: environment.id } })).toBe(0);
    const events = await prisma.sdkKeyAuditEvent.findMany({
      where: { environmentId: environment.id, action: "REVOKE" },
    });
    expect(events.map((event) => event.keyId).sort()).toEqual([server.keyId, client!.keyId].sort());
  });

  it("authenticates keys in the real database, including the rotation grace period", async () => {
    const auth = context.app.get(SdkKeyAuthService);
    const server = await createServerKey({ label: "grace" });
    const rotated = (
      await api(owner, "post", `${keysPath()}/${server.id}/rotate`).send({}).expect(201)
    ).body.key as KeyBody & { key: string };
    const options = (key: string) => ({ key, allowedTypes: ["SERVER" as const] });

    const result = await auth.authenticate(options(server.key));
    expect(result).toMatchObject({ keyId: server.keyId, type: "SERVER", organizationId });
    expect(result.environmentId).toBe(developmentId);
    await expect(auth.authenticate(options(rotated.key))).resolves.toBeDefined();

    await prisma.sdkKey.update({
      where: { keyId: server.keyId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(auth.authenticate(options(server.key))).rejects.toThrow(
      "A valid SDK key is required",
    );
    await expect(auth.authenticate(options(rotated.key))).resolves.toBeDefined();
    await expect(auth.authenticate(options(`${rotated.key.slice(0, -4)}AAAA`))).rejects.toThrow(
      "A valid SDK key is required",
    );
  });

  it("flags a server key used with an Origin header and records its last use", async () => {
    const auth = context.app.get(SdkKeyAuthService);
    const server = await createServerKey();
    const [client] = await listKeys();

    await auth.authenticate({
      key: server.key,
      origin: "https://app.example.com",
      allowedTypes: ["SERVER"],
    });
    await auth.authenticate({ key: client!.key!, allowedTypes: ["CLIENT"] });

    const stored = await prisma.sdkKey.findUniqueOrThrow({ where: { keyId: server.keyId } });
    expect(stored.usedFromBrowserAt).not.toBeNull();
    expect(stored.lastUsedAt).not.toBeNull();
    const listed = (await listKeys()).find((item) => item.keyId === server.keyId);
    expect(listed?.usedFromBrowser).toBe(true);
  });
});
