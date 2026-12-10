import type { INestApplication } from "@nestjs/common";

import type request from "supertest";

export type SentEmail = { to: string; subject: string; text: string; html: string };

export type TestContext = {
  app: INestApplication;
  emails: SentEmail[];
};

export type TestClient = {
  agent: ReturnType<typeof request.agent>;
  csrf: string;
  userId: string;
  email: string;
};

export type SignUpOptions = {
  name?: string;
  email?: string;
  organizationName?: string;
  invitationToken?: string;
  // Sign-ups without an invitation start unverified; the helper verifies them unless this is false.
  verifyEmail?: boolean;
};
