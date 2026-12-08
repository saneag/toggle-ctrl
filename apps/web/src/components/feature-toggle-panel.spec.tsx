import { MemoryRouter, useLocation } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Environment, FeatureToggle, SdkKey } from "../types.js";
import { getEnvironments } from "../utils/environments.js";
import {
  createFeatureToggle,
  deleteFeatureToggle,
  getFeatureToggleHistory,
  getFeatureToggles,
} from "../utils/feature-toggles.js";
import { getSdkKeys } from "../utils/sdk-keys.js";
import { FeatureTogglePanel } from "./feature-toggle-panel.js";

vi.mock("../utils/sdk-keys.js", () => ({
  createSdkKey: vi.fn(),
  getSdkKeys: vi.fn(),
  revokeSdkKey: vi.fn(),
  rotateSdkKey: vi.fn(),
  updateSdkKey: vi.fn(),
}));

vi.mock("../utils/environments.js", () => ({ getEnvironments: vi.fn() }));

vi.mock("../utils/feature-toggles.js", () => ({
  createFeatureToggle: vi.fn(),
  deleteFeatureToggle: vi.fn(),
  getDeletedFeatureToggles: vi.fn(),
  getFeatureToggleHistory: vi.fn(),
  getFeatureToggles: vi.fn(),
  restoreFeatureToggle: vi.fn(),
  updateFeatureToggle: vi.fn(),
  updateFeatureToggleEnvironment: vi.fn(),
}));

const environmentTimestamps = {
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T10:00:00.000Z",
};
const development: Environment = {
  id: "env-dev",
  publicId: "devpublicid1",
  name: "Development",
  position: 0,
  isProtected: false,
  rulesVersion: 1,
  ...environmentTimestamps,
};
const production: Environment = {
  id: "env-prod",
  publicId: "prodpublicid",
  name: "Production",
  position: 1,
  isProtected: true,
  rulesVersion: 1,
  ...environmentTimestamps,
};

const clientKey: SdkKey = {
  id: "key-1",
  keyId: "abcDEF123456",
  type: "CLIENT",
  label: null,
  key: "tc_client_abcDEF123456_secret",
  secretHint: "cret",
  allowedOrigins: [],
  expiresAt: null,
  lastUsedAt: null,
  usedFromBrowser: false,
  createdBy: "Morgan Admin",
  createdAt: "2026-10-24T10:00:00.000Z",
};

const toggle: FeatureToggle = {
  id: "toggle-1",
  environmentId: "env-prod",
  states: [
    { environmentId: "env-dev", enabled: true, hasTargeting: false },
    { environmentId: "env-prod", enabled: false, hasTargeting: false },
  ],
  name: "checkout-flow",
  description: "Controls checkout",
  enabled: false,
  targeting: null,
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T11:00:00.000Z",
  createdBy: "Taylor User",
  updatedBy: "Morgan Admin",
};

function LocationProbe() {
  return <p data-testid="search">{useLocation().search}</p>;
}

function renderPanel(role = "ADMIN") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <FeatureTogglePanel organizationId="workspace-1" role={role} />
        <LocationProbe />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("FeatureTogglePanel", () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.mocked(getEnvironments).mockResolvedValue([development, production]);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.mocked(getFeatureToggles).mockResolvedValue({
      toggles: [toggle],
      page: 1,
      total: 1,
      hasMore: false,
    });
    vi.mocked(getFeatureToggleHistory).mockResolvedValue([]);
    vi.mocked(getSdkKeys).mockResolvedValue([clientKey]);
    vi.mocked(createFeatureToggle).mockResolvedValue(toggle);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("shows state and creator and updater attribution", async () => {
    renderPanel("VIEWER");

    expect(await screen.findByRole("heading", { name: "checkout-flow" })).toBeInTheDocument();
    expect(screen.getByText(/Created by Taylor User/)).toBeInTheDocument();
    expect(screen.getByText(/Updated by Morgan Admin/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create toggle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("creates a toggle with its selected initial state", async () => {
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Create toggle" }));
    fireEvent.change(screen.getByLabelText("Toggle name"), {
      target: { value: "test-feature-toggle" },
    });
    fireEvent.change(screen.getByLabelText(/Description/), {
      target: { value: "A test rollout" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Start enabled" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Create toggle" }).at(-1)!);

    await waitFor(() =>
      expect(createFeatureToggle).toHaveBeenCalledWith("workspace-1", {
        name: "test-feature-toggle",
        description: "A test rollout",
        enabledIn: ["env-prod"],
      }),
    );
  });

  it("shows the selected environment in the URL and per-environment state dots", async () => {
    renderPanel();

    await screen.findByRole("heading", { name: "checkout-flow" });
    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("?env=env-prod"));
    expect(screen.getByLabelText("Development: on")).toBeInTheDocument();
    expect(screen.getByLabelText("Production: off")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Development" }), { button: 0 });

    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("?env=env-dev"));
    expect(localStorage.getItem("toggle-ctrl:environment:workspace-1")).toBe("env-dev");
    await waitFor(() =>
      expect(getFeatureToggles).toHaveBeenLastCalledWith("workspace-1", 1, "env-dev", {
        search: "",
        state: null,
        targeted: false,
      }),
    );
  });

  it("asks for confirmation before deleting and lists environments where it is on", async () => {
    vi.mocked(deleteFeatureToggle).mockResolvedValue(undefined);
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Delete checkout-flow" }));
    expect(await screen.findByText(/It is turned off in every environment/)).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("Development")).toBeInTheDocument();
    expect(deleteFeatureToggle).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteFeatureToggle).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete checkout-flow" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete toggle" }));
    await waitFor(() =>
      expect(deleteFeatureToggle).toHaveBeenCalledWith("workspace-1", "toggle-1"),
    );
  });

  it("debounces search, keeps filters in the URL, and clears them", async () => {
    renderPanel();
    await screen.findByRole("heading", { name: "checkout-flow" });
    vi.mocked(getFeatureToggles).mockClear();

    fireEvent.change(screen.getByLabelText(/Search feature toggles/), { target: { value: "pay" } });
    expect(getFeatureToggles).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("search=pay"));
    expect(getFeatureToggles).toHaveBeenLastCalledWith("workspace-1", 1, "env-prod", {
      search: "pay",
      state: null,
      targeted: false,
    });

    fireEvent.pointerDown(screen.getByRole("button", { name: /Filters/ }), {
      button: 0,
      ctrlKey: false,
    });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "On" }));
    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("state=on"));
    expect(getFeatureToggles).toHaveBeenLastCalledWith("workspace-1", 1, "env-prod", {
      search: "pay",
      state: "on",
      targeted: false,
    });
  });

  it("shows no matches with a button that clears the filters", async () => {
    renderPanel();
    await screen.findByRole("heading", { name: "checkout-flow" });
    vi.mocked(getFeatureToggles).mockResolvedValue({
      toggles: [],
      page: 1,
      total: 0,
      hasMore: false,
    });

    fireEvent.change(screen.getByLabelText(/Search feature toggles/), { target: { value: "zzz" } });
    expect(await screen.findByText("No toggles match")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(screen.getByTestId("search")).not.toHaveTextContent("search="));
    expect(screen.getByLabelText(/Search feature toggles/)).toHaveValue("");
  });

  it("disables state controls for managers in a protected environment", async () => {
    renderPanel("MANAGER");

    const control = await screen.findByRole("switch", { name: "Turn on checkout-flow" });
    expect(control).toBeDisabled();
    fireEvent.focus(control.parentElement!);
    expect(
      (await screen.findAllByText("Only admins can change Production")).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Edit targeting for checkout-flow" })).toBeDisabled();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Development" }), { button: 0 });

    await waitFor(() =>
      expect(screen.getByRole("switch", { name: /checkout-flow/ })).toBeEnabled(),
    );
  });

  it("shows the keys of the selected environment on the Keys tab", async () => {
    renderPanel("VIEWER");
    await screen.findByRole("heading", { name: "checkout-flow" });

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Keys" }), { button: 0 });

    expect(await screen.findByDisplayValue(clientKey.key!)).toBeInTheDocument();
    expect(getSdkKeys).toHaveBeenCalledWith("workspace-1", "env-prod");
    expect(screen.queryByRole("button", { name: "Create key" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rotate/ })).not.toBeInTheDocument();
  });
});
