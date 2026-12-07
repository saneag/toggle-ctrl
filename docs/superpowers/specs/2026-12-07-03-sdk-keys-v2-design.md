# 03 SDK keys v2

Status: Draft for review. Depends on: 01. Blocks: 04, 05, 06, 07.

## Goal

Every environment has its own keys. A key alone identifies its environment, so SDKs need only the
key. Public client keys are safe in browser and mobile apps. Secret server keys are for backends.

## Current state

`FeatureToggleSdkKey` stores one plain-text `tc_live_...` key per workspace. Callers must send the
workspace ID in the URL and the key in `x-workspace-sdk-key`. Only admins can see it.

## Decisions

- Two key types per environment: `CLIENT` and `SERVER`.
- Client keys can only evaluate flags for one user (`POST /sdk/v1/flags`). They are public by
  design: stored in plain text and visible to every workspace member.
- Server keys can evaluate flags and download rules (`GET /sdk/v1/rules`). They are stored as a
  SHA-256 hash and shown once at creation, like GitHub tokens.
- Client keys support an optional allowed-origins list.
- Rotation keeps the old key working for 24 hours by default, or revokes it immediately.

## Key format

```text
tc_client_<keyId>_<secret>
tc_server_<keyId>_<secret>
```

- `keyId`: 12 random base62 characters, unique and indexed. Used to find the key row.
- `secret`: 32 random bytes, base64url (43 characters).
- The prefix makes keys easy to recognize in code and in secret scanners. Register the pattern with
  GitHub secret scanning later.

Lookup: parse type and `keyId`, load the row, then compare the secret. Client keys compare the
stored secret with `timingSafeEqual`. Server keys compare SHA-256 of the presented secret with the
stored hash using `timingSafeEqual`.

## Data model

Replace `FeatureToggleSdkKey` with `SdkKey` in `sdk-key.prisma`:

| Field                      | Type                                | Notes                                                    |
| -------------------------- | ----------------------------------- | -------------------------------------------------------- |
| `id`                       | `String @id @default(uuid())`       |                                                          |
| `keyId`                    | `String @unique`                    |                                                          |
| `environmentId`            | `String`                            | Cascade delete with the environment.                     |
| `type`                     | `enum SdkKeyType { CLIENT SERVER }` |                                                          |
| `label`                    | `String?`                           | Optional name, for example "web app".                    |
| `secret`                   | `String?`                           | Client keys only.                                        |
| `secretHash`               | `String?`                           | Server keys only.                                        |
| `secretHint`               | `String`                            | Last 4 characters, for display.                          |
| `allowedOrigins`           | `String[]`                          | Client keys only. Empty means any origin.                |
| `expiresAt`                | `DateTime?`                         | Set during rotation grace.                               |
| `revokedAt`                | `DateTime?`                         |                                                          |
| `lastUsedAt`               | `DateTime?`                         | Updated at most once per minute per key (spec 05 flush). |
| `createdById`, `createdAt` |                                     |                                                          |

A key is active when `revokedAt` is null and `expiresAt` is null or in the future.

Each environment gets one client key automatically when the environment is created (and in the
migration for existing environments). Server keys are created on demand.

## Migration

- Create `SdkKey` and generate one client key for every environment.
- Keep `FeatureToggleSdkKey` read-only so the deprecated `/api/public/...` routes keep working
  until spec 04 removes them. Those legacy keys resolve to the workspace's Production environment.
- Drop `FeatureToggleSdkKey` together with the legacy routes.

## Allowed origins

- Applies to client keys only. Entries are exact origins such as `https://app.example.com`, or a
  single leading wildcard subdomain such as `https://*.example.com`. Up to 20 entries.
- Enforced only when the request has an `Origin` header. React Native and server-side requests have
  none, so they are not blocked.
- The dashboard must explain the limit: "This stops other websites from using your key in a
  browser. It does not stop scripts or servers, because client keys are public."

## API (dashboard, session-authenticated)

| Method and path                                      | Who     | Purpose                                                                                                                                                        |
| ---------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /organizations/:orgId/environments/:envId/keys` | Members | List keys. Client keys include the full key. Server keys include only `secretHint` and metadata.                                                               |
| `POST .../keys`                                      | Admins  | Create a server key (or an extra client key). Body `{ type, label?, allowedOrigins? }`. The full server key is returned only in this response.                 |
| `PATCH .../keys/:id`                                 | Admins  | Change `label` or `allowedOrigins`.                                                                                                                            |
| `POST .../keys/:id/rotate`                           | Admins  | Body `{ immediately?: boolean }`. Creates a replacement with the same settings; the old key gets `expiresAt = now + 24h`, or `revokedAt = now` when immediate. |
| `DELETE .../keys/:id`                                | Admins  | Revoke now.                                                                                                                                                    |

Every create, rotate, and revoke writes an audit event (new `KeyAuditEvent` table or a shared
workspace audit log) with actor and time.

## Dashboard

A "Keys" tab per environment on the feature toggles page (or in workspace settings, decided in the
plan by reusing the environment switcher):

- Client key card: full key with copy button, allowed origins editor, last used time.
- Server keys list: label, `tc_server_…abcd` hint, created by and when, last used, expiry during
  grace, rotate and revoke buttons.
- "Create server key" dialog. After creation, a one-time reveal panel: "Copy this key now. You
  won't be able to see it again." The dialog cannot be closed by clicking outside until the user
  confirms they copied it.
- Rotate dialog with a "Revoke the old key immediately" checkbox, unchecked by default.

## Edge cases

- Deleting an environment revokes all its keys in the same transaction.
- Deleting a workspace removes everything through cascades.
- A server key used in a browser is a leak. If a server key arrives with an `Origin` header, still
  serve the request, but show a warning on the key in the dashboard ("Used from a browser. Rotate
  it.") based on a flag set during the request.
- Key strings must never appear in logs. Log only `keyId`.

## Testing

- Unit: parsing, timing-safe comparison, active and expired logic, origin matching including
  wildcard subdomains.
- E2E: create, list, rotate with grace (old key works, then fails after the clock passes
  `expiresAt`), immediate revoke, viewer can read client key but cannot create, server key secret
  never returned after creation.
- Web: one-time reveal panel behavior.

## Out of scope

Key scopes per toggle, IP allowlists, automatic rotation schedules.
