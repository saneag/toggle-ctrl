import request from "supertest";

import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import { QuotaService } from "../../../apps/api/src/usage/quota.service.js";
import { UsageService } from "../../../apps/api/src/usage/usage.service.js";
import type { TestClient, TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

type KeyBody = { type: "CLIENT" | "SERVER"; key: string | null };

const tinyLimits = {
  SDK_RATE_LIMIT_KEY_BURST: "3",
  SDK_RATE_LIMIT_KEY_PER_SECOND: "0.01",
  SDK_RATE_LIMIT_FAILED_AUTH_PER_MINUTE: "3",
  SDK_FREE_MONTHLY_QUOTA: "5",
};

describe("SDK rate limits and usage", () => {
  const saved = { ...process.env };
  let context: TestContext;

  const http = () => request(context.app.getHttpServer());
  const flags = (key: string) =>
    http()
      .post("/api/sdk/v1/flags")
      .set("Authorization", `Bearer ${key}`)
      .send({ user: { key: "u" } });

  async function workspace(client: TestClient) {
    const organizationId = (await api(client, "get", "/organizations?scopes=admin").expect(200))
      .body.items[0].id as string;
    const environments = (await api(client, "get", `/organizations/${organizationId}/environments`))
      .body as { id: string; name: string }[];
    const keysPath = (environmentId: string) =>
      `/organizations/${organizationId}/environments/${environmentId}/keys`;
    const clientKeyFor = async (environmentId: string) =>
      ((await api(client, "get", keysPath(environmentId)).expect(200)).body as KeyBody[]).find(
        (item) => item.type === "CLIENT",
      )!.key!;
    return { organizationId, environments, clientKeyFor };
  }

  beforeAll(async () => {
    Object.assign(process.env, tinyLimits);
    context = await createTestApp();
  });
  afterAll(async () => {
    await context.app.close();
    process.env = saved;
  });

  it("answers 429 with Retry-After when a key is over its limit and keeps other keys working", async () => {
    const owner = await signUp(context, {
      email: uniqueEmail("limit"),
      organizationName: "Limits",
    });
    const { environments, clientKeyFor } = await workspace(owner);
    const limited = await clientKeyFor(environments[0]!.id);
    const other = await clientKeyFor(environments[1]!.id);

    for (let index = 0; index < 3; index += 1) await flags(limited).expect(200);
    const blocked = await flags(limited);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThanOrEqual(1);
    await flags(other).expect(200);
  });

  it("blocks a Free workspace at the quota, records usage, and never blocks Pro", async () => {
    const owner = await signUp(context, { email: uniqueEmail("quota"), organizationName: "Quota" });
    const { organizationId, environments, clientKeyFor } = await workspace(owner);
    const production = environments.find((item) => item.name === "Production")!;
    const prisma = context.app.get(PrismaService);
    const keyOne = await clientKeyFor(production.id);
    // A second key avoids the per-key limit while the quota is summed over all keys.
    const keysPath = `/organizations/${organizationId}/environments/${production.id}/keys`;
    const keyTwo = (await api(owner, "post", keysPath).send({ type: "CLIENT" }).expect(201)).body
      .key as string;

    await flags(keyOne).expect(200);
    await flags(keyOne).expect(200);
    await flags(keyTwo).expect(200);
    await flags(keyTwo).expect(200);
    await flags(keyTwo).expect(200);
    await vi.waitFor(async () =>
      expect(await context.app.get(UsageService).monthToDate(organizationId)).toBe(5),
    );
    const blocked = await flags(keyOne);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("QUOTA_EXCEEDED");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);

    await context.app.get(UsageService).flush();
    const rows = await prisma.sdkUsageDaily.findMany({ where: { organizationId } });
    expect(rows.reduce((sum, row) => sum + row.requests, 0)).toBe(5);
    expect(rows.reduce((sum, row) => sum + row.rateLimited, 0)).toBe(1);
    expect(rows[0]!.environmentId).toBe(production.id);

    const today = new Date().toISOString().slice(0, 10);
    const report = await api(
      owner,
      "get",
      `/organizations/${organizationId}/usage?from=${today}&to=${today}`,
    ).expect(200);
    expect(report.body).toMatchObject({
      monthToDate: 5,
      quota: 5,
      items: [{ date: today, environmentId: production.id, requests: 5, rateLimited: 1 }],
    });
    expect(new Date(report.body.resetsAt).getUTCDate()).toBe(1);
    await api(owner, "get", `/organizations/${organizationId}/usage?from=${today}`).expect(400);
    await api(
      owner,
      "get",
      `/organizations/${organizationId}/usage?from=2026-01-01&to=2026-12-31`,
    ).expect(400);
    const stranger = await signUp(context, {
      email: uniqueEmail("stranger"),
      organizationName: "Stranger",
    });
    await api(
      stranger,
      "get",
      `/organizations/${organizationId}/usage?from=${today}&to=${today}`,
    ).expect(403);

    await prisma.user.update({ where: { id: owner.userId }, data: { plan: "PRO" } });
    context.app.get(QuotaService).invalidate(organizationId);
    const proReport = await api(
      owner,
      "get",
      `/organizations/${organizationId}/usage?from=${today}&to=${today}`,
    ).expect(200);
    expect(proReport.body.quota).toBeNull();
    const keyThree = (await api(owner, "post", keysPath).send({ type: "CLIENT" }).expect(201)).body
      .key as string;
    await flags(keyThree).expect(200);
  });

  it("blocks an address that keeps sending invalid keys", async () => {
    for (let index = 0; index < 3; index += 1) {
      expect((await flags("tc_client_nope")).status).toBe(401);
    }
    const blocked = await flags("tc_client_nope");
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
  });
});
