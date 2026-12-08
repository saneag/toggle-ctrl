import request from "supertest";

import type { TestContext } from "./support/e2e.types.js";
import { createTestApp } from "./support/test-app.js";

describe("Health endpoints", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });

  afterAll(async () => {
    await context.app.close();
  });

  it("reports the process as live", async () => {
    const response = await request(context.app.getHttpServer()).get("/api/health/live");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("reports ready when the database is reachable", async () => {
    const response = await request(context.app.getHttpServer()).get("/api/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
