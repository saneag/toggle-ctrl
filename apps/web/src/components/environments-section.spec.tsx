import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Environment, PlanReport } from "../types.js";
import {
  createEnvironment,
  deleteEnvironment,
  getEnvironments,
  reorderEnvironments,
  updateEnvironment,
} from "../utils/environments.js";
import { getPlanReport } from "../utils/get-plan-report.js";
import { EnvironmentsSection } from "./environments-section.js";

vi.mock("../utils/environments.js", () => ({
  createEnvironment: vi.fn(),
  deleteEnvironment: vi.fn(),
  getEnvironments: vi.fn(),
  reorderEnvironments: vi.fn(),
  updateEnvironment: vi.fn(),
}));

vi.mock("../utils/get-plan-report.js", () => ({ getPlanReport: vi.fn() }));

function makeEnvironment(id: string, name: string, position: number, isProtected: boolean) {
  return {
    id,
    name,
    position,
    isProtected,
    publicId: `${id}-public`,
    rulesVersion: 1,
    createdAt: "2026-10-24T10:00:00.000Z",
    updatedAt: "2026-10-24T10:00:00.000Z",
  } satisfies Environment;
}

const development = makeEnvironment("env-dev", "Development", 0, false);
const production = makeEnvironment("env-prod", "Production", 1, true);

function renderSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EnvironmentsSection organizationId="workspace-1" />
    </QueryClientProvider>,
  );
}

describe("EnvironmentsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getEnvironments).mockResolvedValue([development, production]);
    vi.mocked(createEnvironment).mockResolvedValue(development);
    vi.mocked(updateEnvironment).mockResolvedValue(development);
    vi.mocked(reorderEnvironments).mockResolvedValue([production, development]);
    vi.mocked(deleteEnvironment).mockResolvedValue({ id: "env-dev" });
    vi.mocked(getPlanReport).mockRejectedValue(new Error("No plan report"));
  });

  it("adds, protects, and reorders environments", async () => {
    renderSection();
    await screen.findByText("Production");

    fireEvent.change(screen.getByLabelText("New environment name"), { target: { value: " QA " } });
    fireEvent.click(screen.getByRole("button", { name: "Add environment" }));
    await waitFor(() =>
      expect(createEnvironment).toHaveBeenCalledWith("workspace-1", { name: "QA" }),
    );

    fireEvent.click(screen.getByRole("switch", { name: "Protect Development" }));
    await waitFor(() =>
      expect(updateEnvironment).toHaveBeenCalledWith("workspace-1", "env-dev", {
        isProtected: true,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Move Development down" }));
    await waitFor(() =>
      expect(reorderEnvironments).toHaveBeenCalledWith("workspace-1", ["env-prod", "env-dev"]),
    );
  });

  it("renames an environment", async () => {
    renderSection();
    fireEvent.click(await screen.findByRole("button", { name: "Rename Development" }));
    fireEvent.change(screen.getByLabelText("New name for Development"), {
      target: { value: "Dev" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(updateEnvironment).toHaveBeenCalledWith("workspace-1", "env-dev", { name: "Dev" }),
    );
  });

  it("disables adding an environment when the workspace reached its plan limit", async () => {
    const report = {
      plan: "FREE",
      planSource: "DEFAULT",
      limits: {
        workspaces: { max: 1, message: "One workspace." },
        environments: { max: 2, message: "Two environments." },
        members: { max: 3, message: "Three members." },
      },
      monthlySdkRequests: 50000,
      workspaces: [
        {
          id: "workspace-1",
          name: "Acme",
          readOnly: false,
          environments: 2,
          members: 1,
          sdkRequests: 0,
        },
      ],
    } satisfies PlanReport;
    vi.mocked(getPlanReport).mockResolvedValue(report);
    renderSection();
    await screen.findByText("Production");

    fireEvent.change(screen.getByLabelText("New environment name"), { target: { value: "QA" } });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Add environment" })).toBeDisabled(),
    );
  });

  it("requires typing the name to delete and warns about SDK keys", async () => {
    renderSection();
    fireEvent.click(await screen.findByRole("button", { name: "Delete Development" }));

    expect(
      screen.getByText(/Apps using this environment's keys will fall back to their defaults/),
    ).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Delete environment" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Type Development to confirm/), {
      target: { value: "Development" },
    });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(deleteEnvironment).toHaveBeenCalledWith("workspace-1", "env-dev", "Development"),
    );
  });
});
