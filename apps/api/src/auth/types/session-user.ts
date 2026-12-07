export type SessionUser = {
  id: string;
  email: string;
  name: string;
  plan: "FREE" | "PRO";
  isSuperAdmin: boolean;
  sessionId: string;
  csrfHash: string;
};
