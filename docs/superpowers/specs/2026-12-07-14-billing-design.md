# 14 Billing

Status: Draft for review. Depends on: 13. Blocks: none.

## Goal

Users upgrade to Pro for $10 per month or $96 per year, manage or cancel their subscription, and
their plan updates automatically. The payment provider can be swapped without touching the rest of
the app.

## Constraints

- Stripe does not support businesses based in Moldova. Lemon Squeezy is closed to new sellers.
  Paddle and Polar accept Moldovan sellers and act as Merchant of Record, which means they also
  handle EU VAT, US sales tax, invoices, refunds, and chargebacks.
- The provider is chosen when this spec is implemented. The design must not depend on one.
- Payouts require a registered business (for example an individual entrepreneur or SRL). Confirm
  with an accountant before launch. This is not legal or tax advice.

## Design

### Provider adapter

```ts
interface BillingProvider {
  readonly name: string; // "paddle", "polar", "fake"
  createCheckout(input: {
    userId: string;
    email: string;
    interval: "month" | "year";
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string }>;
  createPortalSession(input: { customerId: string; returnUrl: string }): Promise<{ url: string }>;
  parseWebhook(rawBody: Buffer, headers: Record<string, string>): Promise<NormalizedBillingEvent>;
}
```

`NormalizedBillingEvent`: `{ id, type, customerId, subscriptionId, userId, status, interval,
currentPeriodEnd, cancelAtPeriodEnd }`, where `type` is one of `subscription.created`,
`subscription.updated`, `subscription.canceled`, `payment.failed`, `payment.succeeded`.
`parseWebhook` must verify the provider's signature and throw on failure.

Implementations: `FakeBillingProvider` (development and tests: checkout URL points to a local page
that posts a fake webhook) and one real provider added later. Selected with `BILLING_PROVIDER`.

### Data model

`Subscription`: `userId` (unique), `provider`, `providerCustomerId`, `providerSubscriptionId`,
`status` (`ACTIVE`, `TRIALING`, `PAST_DUE`, `CANCELED`, `EXPIRED`), `interval`,
`currentPeriodEnd`, `cancelAtPeriodEnd`, timestamps.

`BillingEvent`: `provider`, `providerEventId` (unique with provider), `type`, `payload` (JSON),
`processedAt`. Makes webhook handling idempotent and auditable.

### Effective plan

`BillingService.syncPlan(userId)` sets `User.plan` from the subscription, unless
`planSource = MANUAL` (spec 13):

| Subscription status                            | Plan                 |
| ---------------------------------------------- | -------------------- |
| `ACTIVE`, `TRIALING`                           | PRO                  |
| `PAST_DUE` within 7 days of `currentPeriodEnd` | PRO (grace)          |
| `CANCELED` before `currentPeriodEnd`           | PRO until period end |
| Anything else or no subscription               | FREE                 |

A daily job re-runs `syncPlan` for subscriptions whose grace or period ended, in case a webhook is
missed. Plan changes invalidate the quota cache (spec 05).

### API

| Route                              | Purpose                                                                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /billing/subscription`        | Current plan, status, interval, renewal or end date.                                                                                                                        |
| `POST /billing/checkout`           | Body `{ interval }`. Returns `{ url }`. Rejects users who already have an active subscription.                                                                              |
| `POST /billing/portal`             | Returns `{ url }` to manage payment method, invoices, and cancellation at the provider.                                                                                     |
| `POST /billing/webhooks/:provider` | No session, no CSRF. Raw body (enable `rawBody` in Nest for this route), signature verification, idempotent by `providerEventId`, always `200` after storing a valid event. |

### Dashboard

- `/settings/plan` (spec 13) gets working buttons: "Upgrade monthly ($10)" and "Upgrade yearly
  ($96, two months free)". After checkout the provider redirects to `/settings/plan?checkout=success`,
  which polls `GET /billing/subscription` for up to 30 seconds while the webhook arrives.
- Pro users see status, next renewal date, and "Manage subscription" (portal).
- Past-due users see a banner: "Your payment failed. Update your card by <date> to keep Pro."

### Emails

Payment failed (with portal link), subscription canceled (with end date), and Pro ended
(explaining read-only workspaces from spec 13). Reuse the HTML email layout.

## Security

- Webhook signatures are verified before anything is stored.
- Provider secrets come from environment variables. Never log webhook payloads in full.
- The checkout endpoint never trusts a price from the client. Price IDs live in configuration.

## Testing

- Unit: `syncPlan` table, idempotency, event normalization in the fake provider.
- E2E with `FakeBillingProvider`: checkout, webhook upgrades to Pro, cancel keeps Pro until period
  end, past due grace, expiry downgrades to Free, duplicate webhook ignored, bad signature
  rejected.
- Real provider: a sandbox test run listed in the plan's release checklist.

## Out of scope

Coupons, team billing, invoices generated by Toggle Ctrl itself, usage-based pricing.
