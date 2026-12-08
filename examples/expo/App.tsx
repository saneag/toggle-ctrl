import { Button, SafeAreaView, Text } from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Feature,
  ToggleCtrlProvider,
  createNativeClient,
  useFlag,
  useToggleCtrl,
  useToggleCtrlStatus,
} from "@toggle-ctrl/react-native";

// Without a key the client runs locally with defaults and overrides only.
const client = createNativeClient({
  key: process.env.EXPO_PUBLIC_TOGGLE_CTRL_KEY,
  storage: AsyncStorage,
  defaults: { "new-onboarding": false },
});

function Screen() {
  const toggleCtrl = useToggleCtrl();
  const { status } = useToggleCtrlStatus();
  const isNew = useFlag("new-onboarding");

  return (
    <SafeAreaView style={{ padding: 24 }}>
      <Text>Status: {status}</Text>
      <Feature name="new-onboarding" fallback={<Text>Old onboarding</Text>}>
        <Text>New onboarding</Text>
      </Feature>
      <Button
        title={`Turn new-onboarding ${isNew ? "off" : "on"}`}
        onPress={() => toggleCtrl.overrides.set("new-onboarding", !isNew)}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ToggleCtrlProvider client={client}>
      <Screen />
    </ToggleCtrlProvider>
  );
}
