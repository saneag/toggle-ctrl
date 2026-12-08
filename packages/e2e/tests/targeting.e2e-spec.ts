import request from "supertest";

import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

describe("Targeting and rollouts", () => {
  let context: TestContext;
  let owner: TestClient;
  let viewer: TestClient;
  let organizationId: string;
  let base: string;
  let sdkKey: string;
  let productionId: string;
  let toggleId: string;
  let stateBase: string;

  const evaluate = (user: object, key = sdkKey) =>
    request(context.app.getHttpServer())
      .post(`/api/public/workspaces/${organizationId}/evaluate`)
      .set("x-workspace-sdk-key", key)
      .send({ user });

  beforeAll(async () => {
    context = await createTestApp();
    owner = await signUp(context, { organizationName: "Targets", email: uniqueEmail("owner") });
    viewer = await signUp(context, { email: uniqueEmail("viewer") });
    organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    base = `/organizations/${organizationId}/feature-toggles`;
    await api(owner, "post", `/organizations/${organizationId}/members`)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(201);
    sdkKey = (
      await api(owner, "get", `/organizations/${organizationId}/feature-toggle-sdk-key`).expect(200)
    ).body.key;
    const environments = (await api(owner, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    productionId = environments.find((item) => item.name === "Production")!.id;
    toggleId = (
      await api(owner, "post", base)
        .send({ name: "new-checkout", enabledIn: [productionId] })
        .expect(201)
    ).body.id;
    stateBase = `${base}/${toggleId}/environments/${productionId}`;
  });
  afterAll(() => context.app.close());

  it("treats toggles without targeting as on for everyone, and the master switch as a kill switch", async () => {
    const on = await evaluate({ key: "anyone" }).expect(200);
    expect(on.body.flags["new-checkout"]).toMatchObject({ value: true });
    await api(owner, "patch", stateBase).send({ enabled: false }).expect(200);
    const off = await evaluate({ key: "anyone" }).expect(200);
    expect(off.body.flags["new-checkout"]).toEqual({ value: false, reason: { kind: "DISABLED" } });
    await api(owner, "patch", stateBase).send({ enabled: true }).expect(200);
  });

  it("saves targeting, records it in history, and applies lists, rules and rollouts", async () => {
    const targeting = {
      allowKeys: ["vip"],
      denyKeys: ["blocked"],
      rules: [
        {
          conditions: [{ attribute: "country", operator: "in", values: ["US"] }],
          outcome: { type: "on" },
        },
      ],
      defaultRollout: 0,
    };
    const saved = await api(owner, "patch", stateBase).send({ targeting }).expect(200);
    expect(saved.body.targeting).toEqual(targeting);

    const result = async (user: object) =>
      (await evaluate(user).expect(200)).body.flags["new-checkout"];
    expect(await result({ key: "vip" })).toMatchObject({
      value: true,
      reason: { kind: "ALLOW_LIST" },
    });
    expect(await result({ key: "blocked", attributes: { country: "US" } })).toMatchObject({
      value: false,
    });
    expect(await result({ key: "u1", attributes: { country: "US" } })).toMatchObject({
      value: true,
      reason: { kind: "RULE_MATCH", ruleIndex: 0 },
    });
    expect(await result({ key: "u1", attributes: { country: "FR" } })).toMatchObject({
      value: false,
    });

    const history = await api(owner, "get", `${base}/${toggleId}/history`).expect(200);
    expect(JSON.stringify(history.body)).toContain("allowKeys");
  });

  it("rolls out to a stable percentage and only adds users as it grows", async () => {
    const users = Array.from({ length: 60 }, (_, index) => `rollout-${index}`);
    const enabledAt = async (percentage: number) => {
      await api(owner, "patch", stateBase)
        .send({ targeting: { defaultRollout: percentage } })
        .expect(200);
      const on = new Set<string>();
      for (const key of users) {
        const response = await evaluate({ key }).expect(200);
        if (response.body.flags["new-checkout"].value) on.add(key);
      }
      return on;
    };
    const none = await enabledAt(0);
    const some = await enabledAt(50);
    const all = await enabledAt(100);
    expect(none.size).toBe(0);
    expect(all.size).toBe(users.length);
    expect(some.size).toBeGreaterThan(0);
    expect(some.size).toBeLessThan(users.length);
    expect([...some].every((key) => all.has(key))).toBe(true);
  });

  it("validates targeting and clears it with null", async () => {
    await api(owner, "patch", stateBase)
      .send({ targeting: { defaultRollout: 150 } })
      .expect(400);
    await api(owner, "patch", stateBase)
      .send({ targeting: { rules: [{ conditions: [], outcome: { type: "on" } }] } })
      .expect(400);
    const cleared = await api(owner, "patch", stateBase).send({ targeting: null }).expect(200);
    expect(cleared.body.targeting).toBeNull();
  });

  it("requires a valid SDK key and user, and never exposes rules publicly", async () => {
    await evaluate({ key: "u" }, "tc_live_wrong").expect((response) =>
      expect([401, 403]).toContain(response.status),
    );
    await evaluate({}).expect(400);
    await evaluate({ key: "u", attributes: { nested: { a: 1 } } }).expect(400);
    const list = await request(context.app.getHttpServer())
      .get(`/api/public/workspaces/${organizationId}/feature-toggles`)
      .set("x-workspace-sdk-key", sdkKey)
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain("targeting");
  });

  it("lets viewers test a draft but not change targeting", async () => {
    const draft = { allowKeys: ["tester"], defaultRollout: 0 };
    const tested = await api(viewer, "post", `${base}/${toggleId}/evaluate`)
      .send({ user: { key: "tester" }, targeting: draft, environmentId: productionId })
      .expect(200);
    expect(tested.body).toMatchObject({ value: true, reason: { kind: "ALLOW_LIST" } });
    await api(viewer, "patch", stateBase).send({ targeting: draft }).expect(403);
  });
});
