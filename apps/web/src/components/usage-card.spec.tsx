import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Environment, UsageReport } from "../types.js";
import { getEnvironments } from "../utils/environments.js";
import { getUsage } from "../utils/usage.js";
import { UsageCard } from "./usage-card.js";

vi.mock("../utils/environments.js", () => ({ getEnvironments: vi.fn() }));
vi.mock("../utils/usage.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/usage.js")>()),
  getUsage: vi.fn(),
}));

const environment: Environment = {
  id: "env-prod",
  publicId: "prodpublicid",
  name: "Production",
  position: 0,
  isProtected: true,
  rulesVersion: 1,
  createdAt: "2026-10-24T10:00:00.000Z",
  updatedAt: "2026-10-24T10:00:00.000Z",
};

const emptyReport: UsageReport = {
  from: "2026-11-09",
  to: "2026-12-08",
  items: [],
  monthToDate: 0,
  quota: null,
  resetsAt: "2027-01-01T00:00:00.000Z",
};

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <UsageCard organizationId="workspace-1" />
    </QueryClientProvider>,
  );
}

describe("UsageCard", () => {
  beforeEach(() => {
    vi.mocked(getEnvironments).mockResolvedValue([environment]);
  });

  it("says there are no requests yet and shows no quota on Pro", async () => {
    vi.mocked(getUsage).mockResolvedValue(emptyReport);
    renderCard();

    expect(await screen.findByText("No requests yet")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("shows the monthly quota with a progress bar for free workspaces", async () => {
    vi.mocked(getUsage).mockResolvedValue({
      ...emptyReport,
      monthToDate: 32_400,
      quota: 50_000,
    });
    renderCard();

    expect(
      await screen.findByText("32,400 of 50,000 requests this month, resets on 1 Jan"),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Monthly requests used" })).toBeInTheDocument();
  });
});
