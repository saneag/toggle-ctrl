# 06 Dashboard usability

Status: Draft for review. Depends on: 01, 03, 05 (usage chart only). Blocks: none.

## Goal

Make the dashboard comfortable for everyday use and make connecting an app obvious, before the
SDK launches.

## Current gaps (from the review on 2026-12-07)

- Deleting a toggle has no confirmation.
- No search or filter for toggles.
- No guidance on how to use the SDK key in an app.
- Only admins can see the SDK key.
- No view of SDK usage.
- A new workspace shows an empty toggle list with no next step.

## Changes

### 1. Delete confirmation

A dialog before deleting a toggle: "Delete new-checkout? It is turned off in every environment and
can be restored for 7 days." If the toggle is on in any environment, list those environments in
the dialog. Uses the existing `Dialog` component.

### 2. Toggle search and filters

- Search box above the list (name and description, case-insensitive, debounced 300 ms).
- Filters (shadcn `DropdownMenu` with checkboxes, like the members filter): state in the selected
  environment (on, off), "has targeting".
- Server-side: `GET .../feature-toggles?environmentId=&search=&state=on|off&targeted=true`. The
  search keeps the existing pagination.
- The URL stores search and filters, so a filtered view can be shared.

### 3. "Connect your app" page

New section in the workspace: `/workspaces/:id/connect`.

- Environment picker, then framework tabs: JavaScript, React, React Native, Vue, Angular, Svelte,
  Node (server key), .NET or other backends (REST).
- Each tab shows the install command and a short snippet, pre-filled with the selected
  environment's client key. Server snippets show a placeholder and a link to create a server key.
- A "Local mode" tab shows how to try the SDK with no key.
- Copy buttons on every code block. Snippets live in one data file so they stay in sync with the
  SDK READMEs (spec 07).

### 4. Key visibility

Implemented by spec 03: every member can copy client keys; only admins manage server keys. This
spec only places the Keys tab next to the toggles list and links to it from the connect page.

### 5. Usage chart

On the workspace overview, a card with daily SDK requests for the last 30 days, one line per
environment. Free workspaces also show "32,400 of 50,000 requests this month, resets on 1 Jan"
with a progress bar and an upgrade link (spec 13). Use the shadcn chart component (Recharts).

### 6. First-run checklist

A new workspace's overview shows a dismissible checklist:

1. Create your first toggle.
2. Copy your client key.
3. Install the SDK (links to the connect page).
4. Your app made its first request (checked automatically when usage is greater than zero).

Dismissal is stored in `localStorage`, keyed by user and workspace. It may reappear on another
device, which is acceptable for a checklist.

## Edge cases

- Search with no results shows "No toggles match" and a "Clear filters" button.
- Viewers see the connect page and client keys but no create or rotate actions.
- The chart handles workspaces with no usage ("No requests yet").

## Testing

- Web: delete dialog flow, search debounce and URL sync, filter combinations, connect page copies
  the right key for the selected environment, checklist auto-completes.
- E2E: search and filter query parameters on the API.
- Visual check in the browser at desktop and mobile widths.

## Out of scope

Bulk actions on many toggles, tags, favorites for toggles, and a full audit log page.
