# 10 React Native (`@toggle-ctrl/react-native`)

Status: Draft for review. Depends on: 07, 09. Blocks: none.

## Goal

Use Toggle Ctrl in React Native and Expo apps with the same hooks as React, persistent cache and
overrides, and later a native devtools screen.

## Differences from the web

| Topic           | Web                          | React Native                                     |
| --------------- | ---------------------------- | ------------------------------------------------ |
| Storage         | `localStorage` (synchronous) | AsyncStorage (asynchronous)                      |
| Random IDs      | `crypto.getRandomValues`     | Not always available                             |
| `Origin` header | Sent by browsers             | Not sent, so allowed-origins checks do not apply |
| Devtools        | Web Component overlay        | Needs a React Native component                   |

## Package

`@toggle-ctrl/react-native` re-exports everything from `@toggle-ctrl/react` and adds:

- `asyncStorageAdapter(AsyncStorage)`: wraps `@react-native-async-storage/async-storage`
  (peer dependency) into the core `StorageAdapter`.
- `createNativeClient(options)`: `createClient` with the AsyncStorage adapter and `devtools`
  forced off for the web overlay.

```tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ToggleCtrlProvider, createNativeClient, useFlag } from "@toggle-ctrl/react-native";

const client = createNativeClient({
  key: "tc_client_…",
  storage: AsyncStorage,
  defaults: { "new-onboarding": false },
});
```

## Core changes needed

- The core must hydrate from an asynchronous storage before using cached values (spec 07 step 2
  already allows this). Hooks render defaults until hydration finishes, then update.
- Anonymous key generation falls back to a non-cryptographic UUID when `crypto.getRandomValues`
  is missing. Rollout bucketing does not need cryptographic randomness.

## Devtools (version 1.1, after the first release)

`<ToggleCtrlDevtools visible={isDev} />`: a floating button rendered by the app, opening a
`Modal` with the same list, switches, source badges, and reset actions as the web panel. It uses
`client.overrides` and the same per-environment storage. The app decides when to render it
(for example only in `__DEV__`), because React Native has no browser console switch.

## Compatibility

React Native 0.72 and later, Expo SDK 50 and later (managed workflow, no native modules besides
AsyncStorage). Hermes engine supported.

## Testing

- Unit: adapter maps calls correctly and survives AsyncStorage errors.
- Jest with the `react-native` preset: provider and hooks with a mocked AsyncStorage.
- Manual check in an Expo example app in `examples/expo` on iOS simulator and Android emulator,
  listed as a release checklist item.

## Out of scope

Background refresh when the app returns to the foreground (updates are fetch-once by design),
push-based updates.
