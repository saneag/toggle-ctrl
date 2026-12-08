import { MemoryRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Environment, SdkKey } from "../types.js";
import { getEnvironments } from "../utils/environments.js";
import { getSdkKeys } from "../utils/sdk-keys.js";
import { ConnectPage } from "./connect-page.js";

vi.mock("../utils/environments.js", () => ({ getEnvironments: vi.fn() }));
vi.mock("../utils/sdk-keys.js", () => ({ getSdkKeys: vi.fn() }));

const timestamps = {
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
  ...timestamps,
};
const production: Environment = { ...development, id: "env-prod", name: "Production", position: 1 };

function makeKey(environmentName: string, type: SdkKey["type"]): SdkKey {
  return {
    id: `${environmentName}-${type}`,
    keyId: "abcDEF123456",
    type,
    label: null,
    key: type === "CLIENT" ? `tc_client_${environmentName}_secret` : null,
    secretHint: "cret",
    allowedOrigins: [],
    expiresAt: null,
    lastUsedAt: null,
    usedFromBrowser: false,
    createdBy: null,
    createdAt: "2026-10-24T10:00:00.000Z",
  };
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ConnectPage organizationId="workspace-1" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("ConnectPage", () => {
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    vi.mocked(getEnvironments).mockResolvedValue([development, production]);
    vi.mocked(getSdkKeys).mockImplementation(async (_organization, environmentId) => [
      makeKey(environmentId === "env-dev" ? "dev" : "prod", "CLIENT"),
      makeKey("server", "SERVER"),
    ]);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("fills the selected environment's client key into the snippet and copies it", async () => {
    renderPage();

    expect(await screen.findByText(/tc_client_prod_secret/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Copy JavaScript snippet" })[0]);
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining('key: "tc_client_prod_secret"'),
      ),
    );

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Development" }), { button: 0 });
    expect(await screen.findByText(/tc_client_dev_secret/)).toBeInTheDocument();
  });

  it("shows a server key placeholder with a link to the keys tab, and a local mode tab", async () => {
    renderPage();
    await screen.findByText(/tc_client_prod_secret/);

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Node (server key)" }), { button: 0 });
    expect(await screen.findByText(/process.env.TOGGLE_CTRL_SERVER_KEY/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a server key" })).toHaveAttribute(
      "href",
      "/workspaces/workspace-1/feature-toggles?env=env-prod&view=keys",
    );

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Local mode" }), { button: 0 });
    expect(
      await screen.findByText(/Without a key the SDK never calls the service/),
    ).toBeInTheDocument();
  });
});
