import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Environment, FeatureToggle } from "../types.js";
import {
  evaluateFeatureToggleDraft,
  updateFeatureToggleEnvironment,
} from "../utils/feature-toggles.js";
import { TargetingDialog } from "./targeting-dialog.js";

vi.mock("../utils/feature-toggles.js", () => ({
  evaluateFeatureToggleDraft: vi.fn(),
  updateFeatureToggleEnvironment: vi.fn(),
}));

const environment: Environment = {
  id: "env-prod",
  publicId: "prodpublicid",
  name: "Production",
  position: 1,
  isProtected: true,
  rulesVersion: 1,
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T10:00:00.000Z",
};

const toggle: FeatureToggle = {
  id: "toggle-1",
  environmentId: "env-prod",
  states: [{ environmentId: "env-prod", enabled: true, hasTargeting: false }],
  name: "new-checkout",
  description: null,
  enabled: true,
  targeting: null,
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T10:00:00.000Z",
  createdBy: "Taylor",
  updatedBy: "Taylor",
};

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <TargetingDialog
        organizationId="workspace-1"
        toggle={toggle}
        environment={environment}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );
  return { onClose };
}

describe("TargetingDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.mocked(updateFeatureToggleEnvironment).mockResolvedValue({ ...toggle });
  });

  it("builds a rule and saves the parsed targeting", async () => {
    const { onClose } = renderDialog();
    fireEvent.change(screen.getByLabelText("Always on for these user keys"), {
      target: { value: "vip" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
    fireEvent.change(screen.getByLabelText("Rule 1 attribute"), { target: { value: "country" } });
    fireEvent.change(screen.getByLabelText("Rule 1 values"), { target: { value: "US, CA" } });
    fireEvent.change(screen.getByLabelText("Default rollout percentage"), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save targeting" }));

    await waitFor(() => expect(updateFeatureToggleEnvironment).toHaveBeenCalled());
    expect(updateFeatureToggleEnvironment).toHaveBeenCalledWith(
      "workspace-1",
      "toggle-1",
      "env-prod",
      {
        targeting: {
          allowKeys: ["vip"],
          denyKeys: [],
          defaultRollout: 25,
          rules: [
            {
              conditions: [{ attribute: "country", operator: "equals", values: ["US", "CA"] }],
              outcome: { type: "on" },
            },
          ],
        },
      },
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("names the environment it applies to", () => {
    renderDialog();
    expect(screen.getByText(/new-checkout is on in Production/)).toBeInTheDocument();
  });

  it("shows a validation message instead of saving an incomplete rule", async () => {
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Add rule" }));
    fireEvent.click(screen.getByRole("button", { name: "Save targeting" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Rule 1 needs an attribute/);
    expect(updateFeatureToggleEnvironment).not.toHaveBeenCalled();
  });

  it("tests a user against the unsaved draft", async () => {
    vi.mocked(evaluateFeatureToggleDraft).mockResolvedValue({
      value: true,
      reason: { kind: "ALLOW_LIST" },
    });
    renderDialog();
    fireEvent.change(screen.getByLabelText("User key"), { target: { value: "vip" } });
    fireEvent.click(screen.getByRole("button", { name: "Test user" }));
    expect(await screen.findByText("This user is on the allow list.")).toBeInTheDocument();
  });
});
