import type { CurrentUser } from "../types.js";

export type VerifyEmailProps = { token: string | null };
export type EmailVerificationBannerProps = { user: CurrentUser };
