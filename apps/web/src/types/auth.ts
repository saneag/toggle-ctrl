export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  plan: "FREE" | "PRO";
  planSource: "DEFAULT" | "MANUAL" | "SUBSCRIPTION";
  isSuperAdmin: boolean;
  emailVerified: boolean;
  termsAcceptedAt: string | null;
  termsVersion: string | null;
  currentTermsVersion: string;
};

export type AuthenticatedUserResponse = { user: CurrentUser; csrfToken: string };
export type SessionResponse = { user: CurrentUser | null };
export type LoginResponse = AuthenticatedUserResponse;
export type CsrfTokenResponse = { csrfToken: string };
export type EmailVerificationResponse = { success: boolean };
export type SignInFormValues = { email: string; password: string };
export type SignUpFormValues = {
  name: string;
  email: string;
  password: string;
  acceptTerms: boolean;
};
export type ForgotPasswordFormValues = { email: string };
export type SetPasswordFormValues = { password: string };
export type SignUpRequest = {
  name: string;
  email: string;
  password: string;
  acceptTerms: true;
  invitationToken?: string;
};
