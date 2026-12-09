import { FakeBillingProvider } from "./fake-billing-provider.js";
import type { BillingProvider } from "./types/billing.types.js";

export const BILLING_PROVIDER = "BILLING_PROVIDER";

// Returns null when billing is not configured. Add real providers here.
export function createBillingProvider(): BillingProvider | null {
  const name = process.env.BILLING_PROVIDER;
  if (!name) return null;
  if (name === "fake") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BILLING_PROVIDER=fake is not allowed in production.");
    }
    return new FakeBillingProvider(
      process.env.BILLING_FAKE_API_URL ?? `http://localhost:${process.env.PORT ?? 5000}`,
      process.env.BILLING_FAKE_WEBHOOK_SECRET ?? "fake-webhook-secret",
    );
  }
  throw new Error(`Unknown BILLING_PROVIDER "${name}".`);
}
