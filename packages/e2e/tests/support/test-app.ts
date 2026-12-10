import { Test } from "@nestjs/testing";

import { randomUUID } from "node:crypto";
import request from "supertest";

import { AppModule } from "../../../../apps/api/src/app.module.js";
import { EmailService } from "../../../../apps/api/src/auth/email.service.js";
import { configureApp } from "../../../../apps/api/src/config/app.config.js";
import { PrismaService } from "../../../../apps/api/src/prisma/prisma.service.js";
import type { SentEmail, SignUpOptions, TestClient, TestContext } from "./e2e.types.js";

export const password = "Str0ng!Passw0rd#1";

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.com`;
}

export async function createTestApp(): Promise<TestContext> {
  const emails: SentEmail[] = [];
  const fakeEmail = {
    isConfigured: () => true,
    assertConfigured: () => undefined,
    webUrl: () => "http://app.test",
    send: async (to: string, content: Omit<SentEmail, "to">) => {
      emails.push({ to, ...content });
    },
  };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EmailService)
    .useValue(fakeEmail)
    .compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);
  await app.init();
  return { app, emails };
}

export async function signUp(
  context: TestContext,
  options: SignUpOptions = {},
): Promise<TestClient> {
  const email = options.email ?? uniqueEmail("user");
  const agent = request.agent(context.app.getHttpServer());
  const response = await agent.post("/api/auth/signup").send({
    name: options.name ?? "Test User",
    email,
    password,
    acceptTerms: true,
    organizationName: options.organizationName,
    invitationToken: options.invitationToken,
  });
  if (response.status !== 201) {
    throw new Error(`Sign-up failed: ${response.status} ${JSON.stringify(response.body)}`);
  }
  if (!options.invitationToken && options.verifyEmail !== false) {
    const token = new URL(lastLink(context, email)).searchParams.get("token");
    await agent.post("/api/auth/verify-email").send({ token }).expect(200);
  }
  return { agent, csrf: response.body.csrfToken, userId: response.body.user.id, email };
}

// Plans are set directly because billing does not exist yet.
export async function setPlan(
  context: TestContext,
  client: TestClient,
  plan: "FREE" | "PRO",
): Promise<void> {
  await context.app
    .get(PrismaService)
    .user.update({ where: { id: client.userId }, data: { plan, planSource: "MANUAL" } });
}

export function api(
  client: TestClient,
  method: "get" | "post" | "patch" | "put" | "delete",
  path: string,
) {
  return client.agent[method](`/api${path}`).set("X-CSRF-Token", client.csrf);
}

export function lastLink(context: TestContext, to: string): string {
  const mail = [...context.emails].reverse().find((item) => item.to === to);
  const match = mail?.text.match(/https?:\/\/\S+/);
  if (!match) throw new Error(`No email with a link was sent to ${to}`);
  return match[0];
}

// The dashboard no longer creates legacy workspace keys; the deprecated public routes still read them.
export async function createLegacySdkKey(
  context: TestContext,
  organizationId: string,
): Promise<string> {
  const key = `tc_live_${randomUUID()}`;
  await context.app
    .get(PrismaService)
    .featureToggleSdkKey.create({ data: { organizationId, key } });
  return key;
}
