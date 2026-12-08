# Expo example

Minimal Expo app using `@toggle-ctrl/react-native`. It is not part of the pnpm workspace and is
not built in CI.

```sh
pnpm --filter @toggle-ctrl/react-native... build
cd examples/expo
npm install
EXPO_PUBLIC_TOGGLE_CTRL_KEY=tc_client_… npm start
```

Without a key the app runs locally with defaults and overrides. Press `i` for the iOS simulator or
`a` for the Android emulator.

## Manual device checklist (before a release)

- [ ] The app starts on an iOS simulator and an Android emulator.
- [ ] The flag shows the default first, then the server value.
- [ ] The override button flips the flag, and the override survives an app restart.
- [ ] After a restart in airplane mode, cached flags are shown (status `stale`).
