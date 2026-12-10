export type AuthRateLimitConfig = {
  ipAttemptsPer10Minutes: number;
  emailAttemptsPer15Minutes: number;
  trustProxy: boolean;
};
