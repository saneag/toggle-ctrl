import { Text } from "react-native";

import { act, render, screen, waitFor } from "@testing-library/react-native";

import { ToggleCtrlProvider, createNativeClient, useFlag } from "../src/index.js";

const overridesKey = "toggle-ctrl:v1:overrides:local";

function createStorage(values: Record<string, string> = {}) {
  return {
    values,
    getItem: async (key: string) => values[key] ?? null,
    setItem: async (key: string, value: string) => {
      values[key] = value;
    },
    removeItem: async (key: string) => {
      delete values[key];
    },
  };
}

function Flag() {
  const enabled = useFlag("new-onboarding");
  return <Text>{enabled ? "on" : "off"}</Text>;
}

describe("createNativeClient", () => {
  it("renders defaults first and the stored override after hydration", async () => {
    const storage = createStorage({ [overridesKey]: JSON.stringify({ "new-onboarding": true }) });
    const client = createNativeClient({ defaults: { "new-onboarding": false }, storage });
    render(
      <ToggleCtrlProvider client={client}>
        <Flag />
      </ToggleCtrlProvider>,
    );
    expect(screen.getByText("off")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("on")).toBeTruthy());
  });

  it("saves overrides to AsyncStorage", async () => {
    const storage = createStorage();
    const client = createNativeClient({ defaults: { "new-onboarding": false }, storage });
    await client.ready();
    act(() => client.overrides.set("new-onboarding", true));
    await waitFor(() =>
      expect(JSON.parse(storage.values[overridesKey]!)).toEqual({ "new-onboarding": true }),
    );
  });
});
