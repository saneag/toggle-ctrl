# 01 Environments

Status: Draft for review. Depends on: none. Blocks: 03, 04, 06, 13.

## Goal

A workspace contains several environments, such as Development, Staging, and Production. Each
feature toggle keeps one name and description for the whole workspace, but has its own on/off
state and targeting in every environment. A team can turn a toggle on in Development while it stays
off in Production.

## Current state

`FeatureToggle` stores `enabled` and `targeting` directly. `FeatureToggleAuditEvent` stores
`beforeState` and `afterState` snapshots of the whole toggle. There is no environment concept.

## Decisions

- Environments are custom per workspace. New workspaces get Development (position 0) and
  Production (position 1).
- Admins add, rename, reorder, and delete environments. Managers and viewers cannot.
- An environment can be protected. Production is protected by default. In a protected
  environment only admins change toggle state and targeting.
- The toggle name, description, creator, and soft-delete status stay workspace-wide.
- An environment cannot be deleted if it is the last one in the workspace.

## Data model

New Prisma model `Environment` in `apps/api/prisma/models/environment.prisma`:

| Field                    | Type                          | Notes                                                                                                             |
| ------------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `id`                     | `String @id @default(uuid())` | Internal ID.                                                                                                      |
| `publicId`               | `String @unique`              | Short random ID (12 base62 characters) used inside SDK keys (spec 03). Never changes on rename.                   |
| `organizationId`         | `String`                      | Cascade delete with the workspace.                                                                                |
| `name`                   | `String`                      | 1–40 characters, unique per workspace (case-insensitive).                                                         |
| `position`               | `Int`                         | Display order.                                                                                                    |
| `isProtected`            | `Boolean @default(false)`     |                                                                                                                   |
| `rulesVersion`           | `Int @default(1)`             | Incremented on any change to toggle state or targeting in this environment. Used for caching and ETags (spec 04). |
| `createdAt`, `updatedAt` | `DateTime`                    |                                                                                                                   |

New model `FeatureToggleEnvironmentState` in `feature-toggle-environment-state.prisma`:

| Field                      | Type                      | Notes                                                           |
| -------------------------- | ------------------------- | --------------------------------------------------------------- |
| `featureToggleId`          | `String`                  | Cascade delete with the toggle.                                 |
| `environmentId`            | `String`                  | Cascade delete with the environment.                            |
| `enabled`                  | `Boolean @default(false)` | Master switch for this environment.                             |
| `targeting`                | `Json?`                   | Same shape as today. `null` means on for everyone when enabled. |
| `updatedAt`, `updatedById` |                           | Last change in this environment.                                |

Primary key `(featureToggleId, environmentId)`, index on `environmentId`.

`FeatureToggle` loses `enabled` and `targeting`. `FeatureToggleAuditEvent` gains a nullable
`environmentId`. It is `null` for workspace-wide actions (create, rename, description, delete,
restore) and set for state and targeting changes.

## Migration

One Prisma migration, safe to run on production data:

1. Create both new tables.
2. For each organization, insert Development (position 0, unprotected) and Production
   (position 1, protected), each with a generated `publicId`.
3. For each toggle, insert a state row in both environments, copying the current `enabled` and
   `targeting` into both. This keeps today's behavior in every environment.
4. Drop `FeatureToggle.enabled` and `FeatureToggle.targeting`.
5. Leave existing audit events with `environmentId = null`.

Write the migration in SQL and test it against a copy of the production database before deploy
(spec 15 covers backups).

## API

All routes require a session and CSRF for writes, as today.

| Method and path                                    | Who     | Purpose                                                                                                                 |
| -------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /organizations/:orgId/environments`           | Members | List in `position` order.                                                                                               |
| `POST /organizations/:orgId/environments`          | Admins  | Create. Body `{ name, isProtected? }`. Creates an off state for every existing toggle. Checks the plan limit (spec 13). |
| `PATCH /organizations/:orgId/environments/:envId`  | Admins  | Rename, protect or unprotect.                                                                                           |
| `PUT /organizations/:orgId/environments/order`     | Admins  | Body `{ ids: [...] }`. Reorders.                                                                                        |
| `DELETE /organizations/:orgId/environments/:envId` | Admins  | Body `{ name }` must match. Deletes states and keys. Rejected for the last environment.                                 |

Toggle routes change:

- `GET .../feature-toggles?environmentId=` returns each toggle with that environment's
  `enabled` and `targeting`, plus `states: [{ environmentId, enabled, hasTargeting }]` so the
  list can show every environment at a glance.
- `PATCH .../feature-toggles/:id` keeps workspace-wide fields only (`name`, `description`).
- New `PATCH .../feature-toggles/:id/environments/:envId` with `{ enabled?, targeting? }`.
- `POST .../feature-toggles` creates state rows off in every environment. Optional
  `enabledIn: [environmentId]` turns it on immediately in selected unprotected environments, or
  protected ones for admins.
- `POST .../feature-toggles/:id/evaluate` gains a required `environmentId`.
- History returns `environmentId` and environment name on each event.

## Permissions

| Action                                                  | Viewer | Manager                                          | Admin |
| ------------------------------------------------------- | ------ | ------------------------------------------------ | ----- |
| Read toggles in any environment                         | Yes    | Yes                                              | Yes   |
| Change state or targeting in an unprotected environment | No     | Yes                                              | Yes   |
| Change state or targeting in a protected environment    | No     | No                                               | Yes   |
| Create, rename, describe a toggle                       | No     | Yes                                              | Yes   |
| Delete a toggle                                         | No     | Only if it is off in every protected environment | Yes   |
| Manage environments                                     | No     | No                                               | Yes   |

Super admins act as admins (existing `resolveWorkspaceRole`).

## Dashboard

- The feature toggles page gets an environment switcher (shadcn `Tabs` for up to 5 environments,
  `Select` above that) next to the page title. The choice is stored in the URL as `?env=<id>`
  and remembered per workspace in `localStorage`.
- Protected environments show a `lucide-react` `ShieldCheck` icon. For managers, switches and the
  targeting button in a protected environment are disabled with the tooltip "Only admins can
  change Production" (using the environment name).
- Each toggle row shows small dots for every environment (filled when on) so a user sees the state
  everywhere without switching.
- New "Environments" section in workspace settings (admins): list, add, rename, reorder (up and
  down buttons), protect switch, delete dialog that requires typing the name.
- The targeting dialog and history dialog show which environment they apply to.

## Edge cases

- Renaming an environment must not change `publicId`, so SDK keys keep working.
- Deleting an environment revokes its SDK keys immediately (spec 03). Show this in the delete
  dialog: "Apps using this environment's keys will fall back to their defaults."
- Turning a toggle on everywhere at once is not offered in v1. It is intentionally one environment
  at a time.
- Creating an environment in a workspace with many toggles inserts one state row per toggle. This
  is fine at the expected scale (hundreds of toggles).
- Every state or targeting change increments `Environment.rulesVersion` in the same transaction.

## Testing

- Unit: permission matrix for manager, admin, and protected environments; delete rule for
  managers.
- Migration: run on a seeded copy and assert every toggle has one state per environment with the
  old values.
- E2E: create, rename, protect, reorder, and delete environments; toggle a flag in Development and
  confirm Production stays off; manager blocked in Production.
- Web: switcher persists `?env=`; disabled controls and tooltip for managers in protected
  environments.

## Out of scope

Copying targeting from one environment to another, environment-specific toggle names, approvals
or change requests for protected environments, and scheduled changes.
