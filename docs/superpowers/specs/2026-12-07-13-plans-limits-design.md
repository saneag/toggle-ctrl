# 13 Plans and limits

Status: Draft for review. Depends on: 01, 05. Blocks: 14.

## Goal

Enforce Free and Pro limits in one place, explain them clearly in the dashboard, and handle
downgrades fairly.

## Current state

`User.plan` is `FREE` or `PRO`. A Free user can be admin of only one workspace, checked in
`OrganizationService.create`. The dashboard shows "Upgrade to Pro" with no way to upgrade. Super
admins bypass the limit.

## Decisions

| Limit                                                 | Free   | Pro                |
| ----------------------------------------------------- | ------ | ------------------ |
| Owned workspaces                                      | 1      | Unlimited          |
| Environments per workspace                            | 2      | Unlimited          |
| Members per workspace (including pending invitations) | 3      | Unlimited          |
| SDK requests per month per workspace                  | 50,000 | No quota, fair use |
| Rate limits (spec 05)                                 | Same   | Same               |

- A workspace's plan is its billing owner's plan. Today a Free user's limit counts admin
  workspaces; that becomes "owned workspaces", so being invited as admin to someone else's
  workspace no longer uses your free slot.
- Super admins' workspaces are treated as Pro.
- Limits are configuration in code (`plan-limits.ts`), not database rows, so changing them is a
  code change with a test.

## Data model

- `Organization.ownerId` (required). The migration sets it to the earliest-created admin of each
  workspace.
- `User.plan` stays as the effective plan. Spec 14 keeps it in sync with subscriptions.
- New `User.planSource` (`DEFAULT`, `MANUAL`, `SUBSCRIPTION`). `MANUAL` is for plans set by a
  super admin (for example the owner's own account), and billing never overrides it.

## Enforcement

`PlanLimitsService` with `limitsFor(organizationId)` and `assertCanCreate(kind, context)`:

| Action                        | Check                                             |
| ----------------------------- | ------------------------------------------------- |
| Create workspace              | Owned workspace count for the user.               |
| Create environment (spec 01)  | Environment count for the workspace's owner plan. |
| Add member or send invitation | Members plus pending invitations.                 |
| SDK request (spec 05)         | Monthly quota for Free workspaces.                |

Violations return `402` with `{ code: "PLAN_LIMIT", limit: "environments", max: 2 }`. The
dashboard turns this into a message and an upgrade link.

## Ownership transfer

- Owners can transfer ownership to another admin of the workspace (settings, confirm dialog).
- The new owner's plan applies immediately. Transferring to a Free user who already owns a
  workspace is rejected with a clear message.
- Deleting an account that owns workspaces requires transferring or deleting them first. This
  extends today's "assign another admin" rule.

## Downgrade (Pro to Free)

Nothing is deleted. The workspace keeps all its data, and SDK keys keep working:

- The oldest owned workspace stays fully editable. Other owned workspaces become read-only in the
  dashboard: toggles, environments, and members can be viewed but not changed. Their SDKs keep
  serving the current values, within the Free quota.
- In any workspace over the environment or member limit, creating more is blocked. Existing ones
  stay.
- A banner explains the state with an upgrade button. Upgrading again restores everything instantly.

This prevents "pay for one month, keep unlimited workspaces forever" while never breaking a
customer's live app.

## Dashboard

- Plan badge in account settings and the sidebar account panel.
- New page `/settings/plan`: current plan, the limits table with current usage per workspace, and
  upgrade buttons (spec 14 wires them to checkout; until then they show "Coming soon").
- Disabled create buttons show which limit was reached in a tooltip and link to the plan page.
- Replace the existing `workspaceLimitMessage` with messages generated from `plan-limits.ts`.

## Testing

- Unit: limits table, owner resolution, downgrade read-only rule, super admin bypass.
- E2E: each limit returns `402` with the right `limit`; ownership transfer; read-only workspaces
  after downgrade still serve SDK requests.
- Web: tooltips and plan page usage numbers.

## Out of scope

Team plans with per-seat pricing, free trials (can be added in spec 14 through the provider),
custom enterprise limits.
