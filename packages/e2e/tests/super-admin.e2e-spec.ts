import { PrismaService } from "../../../apps/api/src/prisma/prisma.service.js";
import type { TestContext } from "./support/e2e.types.js";
import { api, createTestApp, signUp, uniqueEmail } from "./support/test-app.js";

describe("Super admin", () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });
  afterAll(() => context.app.close());

  it("sees and manages every workspace, and is not limited by the free plan", async () => {
    const owner = await signUp(context, {
      organizationName: "Someone Else's",
      email: uniqueEmail("owner"),
    });
    const organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    const admin = await signUp(context, { organizationName: "Own", email: uniqueEmail("root") });
    await context.app
      .get(PrismaService)
      .user.update({ where: { id: admin.userId }, data: { isSuperAdmin: true } });

    const read = await api(admin, "get", `/organizations/${organizationId}`).expect(200);
    expect(read.body.role).toBe("ADMIN");
    const found = await api(admin, "get", "/organizations?search=Someone").expect(200);
    expect(found.body.total).toBeGreaterThanOrEqual(1);
    await api(admin, "get", `/organizations/${organizationId}/members`).expect(200);
    await api(admin, "patch", `/organizations/${organizationId}`)
      .send({ name: "Renamed by root" })
      .expect(200);
    await api(admin, "post", "/organizations").send({ name: "Another" }).expect(201);
  });

  it("does not give regular users access to other workspaces", async () => {
    const owner = await signUp(context, {
      organizationName: "Locked",
      email: uniqueEmail("owner"),
    });
    const regular = await signUp(context, { email: uniqueEmail("regular") });
    const organizationId = (await api(owner, "get", "/organizations?scopes=admin").expect(200)).body
      .items[0].id;
    await api(regular, "get", `/organizations/${organizationId}`).expect(403);
  });
});
