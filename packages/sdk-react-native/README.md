# @toggle-ctrl/react-native

React Native and Expo bindings for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature
flags. It re-exports everything from [`@toggle-ctrl/react`](../sdk-react/README.md) (the provider
and hooks) and adds AsyncStorage persistence. Requires React Native 0.72 or later, or Expo SDK 50
or later (managed workflow). Hermes is supported.

## Install

```sh
npm install @toggle-ctrl/react-native @toggle-ctrl/js @toggle-ctrl/react @react-native-async-storage/async-storage
```

## Quick start

```tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ToggleCtrlProvider, createNativeClient, useFlag } from "@toggle-ctrl/react-native";

const client = createNativeClient({
  key: "tc_client_…",
  storage: AsyncStorage,
  defaults: { "new-onboarding": false },
});

export default function App() {
  return (
    <ToggleCtrlProvider client={client}>
      <Onboarding />
    </ToggleCtrlProvider>
  );
}

function Onboarding() {
  const isNew = useFlag("new-onboarding");
  return isNew ? <NewOnboarding /> : <OldOnboarding />;
}
```

A runnable app is in [`examples/expo`](../../examples/expo).

## API

| Export                             | Purpose                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `createNativeClient`               | `createClient` with AsyncStorage as the storage and the web devtools overlay off. Without `storage`, values stay in memory. |
| `asyncStorageAdapter`              | Wraps AsyncStorage into the core storage adapter. Storage errors are ignored, so a failing disk never breaks flags.         |
| Everything in `@toggle-ctrl/react` | `ToggleCtrlProvider`, `useFlag`, `useFlags`, `useFlagDetails`, `useToggleCtrl`, `useToggleCtrlStatus`, `Feature`.           |

## Behavior on native

- AsyncStorage is asynchronous. Hooks render the `defaults` first, then update when the cached
  values are loaded and again when the fetch completes.
- React Native does not send an `Origin` header, so the allowed-origins check does not apply to
  mobile apps. Use a client key and treat it as public.
- Anonymous user keys fall back to a non-cryptographic random UUID when `crypto.getRandomValues`
  is missing. Rollout bucketing does not need cryptographic randomness.
- Flags are fetched once when the client starts. There is no refresh when the app returns to the
  foreground.
- The native devtools screen is planned for version 1.1.
