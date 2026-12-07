# 08 Devtools overlay

Status: Draft for review. Depends on: 07. Blocks: none.

## Goal

A developer testing an app can switch any flag on or off in their own browser, without touching the
dashboard and without affecting anyone else. The service stays the source of truth. A local
override wins only for that browser and that environment.

## Decisions

- Off by default. Nothing is loaded or shown unless enabled.
- Running `localStorage.toggleCtrlDevtools = true` in the browser console and reloading shows a
  small launcher button. The button opens and closes the panel. `"1"` is also accepted.
  Removing the key and reloading hides it.
- `createClient({ devtools: false })` disables the feature completely, so production builds can
  ignore the console switch.
- Overrides are stored per environment (`overrides:<envId>`, or `overrides:local` in local mode)
  and never sent to the service.
- Browser only. React Native gets its own screen later (spec 10).

## Loading

1. `createClient` runs in a browser, `devtools !== false`, and
   `localStorage.getItem("toggleCtrlDevtools")` is `"true"` or `"1"`.
2. The client registers itself in `globalThis.__TOGGLE_CTRL__.clients` (several clients on one
   page are supported).
3. It calls `import("@toggle-ctrl/js/devtools")` and mounts one `<toggle-ctrl-devtools>`
   element on `document.body`. If the import fails (for example a strict CSP), log once and
   continue normally.

The devtools chunk is not downloaded by apps where the switch is off. Size budget: under 15 KB
gzipped, no framework dependencies.

## UI

Custom element with a Shadow DOM root, so host app CSS cannot affect it and it cannot affect the
host app.

- **Launcher button:** circular, 40 px, fixed bottom-right by default, highest `z-index`. Shows a
  count badge when overrides are active. The user can move it to any of the four corners (stored
  in `localStorage`).
- **Panel:** fixed 360 px wide on desktop, full width on screens under 480 px, overlaying the
  page. Contents:
  - Header: "Toggle Ctrl", environment name, connection status (connected, cached, local, error),
    client selector when several clients exist, close button.
  - Search box.
  - One row per flag (from server values and code defaults, sorted by name): name, a switch
    showing the effective value, a source badge (Server, Cached, Default, Override), and a
    "Reset" button when overridden. When available, the server reason is shown in a tooltip
    (devtools refetches once with `?reasons=true`).
  - Local mode only: "Add flag" field to create an override for a name that has no default.
  - Footer: "Reset all overrides" and a note: "Overrides only affect this browser."
- Flipping a switch calls `client.overrides.set`. The app updates immediately through
  `subscribe`, no reload needed.
- Light and dark themes follow `prefers-color-scheme`. Esc closes the panel. Every control is a
  real button or input with labels, reachable by keyboard.

## Edge cases

- Overrides for flags that later disappear from the server stay in storage but are shown in a
  "Not on server" group with a reset button.
- `localStorage` unavailable (Safari private mode): the switch is treated as off.
- Strict CSP blocking inline styles: styles are set through a constructed stylesheet
  (`adoptedStyleSheets`) with a `<style>` fallback. Document the CSP needed.
- Server-side rendering: nothing runs on the server.

## Security note for the README

Any visitor can type the console command. If an app hides paid features only in the browser, a
visitor can reveal them in their own browser. Disable devtools in production with
`devtools: false`, and always check permissions on your own server.

## Testing

- Unit: console switch parsing, registry, override storage per environment.
- Component tests with Vitest and `happy-dom`: render rows, flip switch updates client and
  notifies subscribers, reset and reset all, search, source badges.
- Playwright: load a demo page, set the switch, reload, open the panel, flip a flag, verify the
  page content changes, verify nothing is requested from the service.

## Out of scope

Editing server values from the devtools, sharing overrides between devices, React Native UI.
