import { MemoryRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UsageReport } from "../types.js";
import { getFeatureToggles } from "../utils/feature-toggles.js";
import { getUsage } from "../utils/usage.js";
import { FirstRunChecklist } from "./first-run-checklist.js";

vi.mock("../utils/feature-toggles.js", () => ({ getFeatureToggles: vi.fn() }));
vi.mock("../utils/usage.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/usage.js")>()),
  getUsage: vi.fn(),
}));

const report: UsageReport = {
  from: "2026-11-09",
  to: "2026-12-08",
  items: [],
  monthToDate: 0,
  quota: null,
  resetsAt: "2027-01-01T00:00:00.000Z",
};

function renderChecklist(userId = "user-1") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <FirstRunChecklist organizationId="workspace-1" userId={userId} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("FirstRunChecklist", () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.mocked(getFeatureToggles).mockResolvedValue({
      toggles: [],
      page: 1,
      total: 0,
      hasMore: false,
    });
    vi.mocked(getUsage).mockResolvedValue(report);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("lists the four steps and checks the toggle step once a toggle exists", async () => {
    vi.mocked(getFeatureToggles).mockResolvedValue({
      toggles: [],
      page: 1,
      total: 2,
      hasMore: false,
    });
    renderChecklist();

    expect(await screen.findByText("Create your first toggle")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Done")).toHaveLength(1);
    expect(screen.getAllByLabelText("Not done")).toHaveLength(3);
  });

  it("completes the app steps automatically and hides when everything is done", async () => {
    vi.mocked(getFeatureToggles).mockResolvedValue({
      toggles: [],
      page: 1,
      total: 1,
      hasMore: false,
    });
    vi.mocked(getUsage).mockResolvedValue({
      ...report,
      items: [
        { date: "2026-12-08", environmentId: "env-1", requests: 3, rateLimited: 0, rejected: 0 },
      ],
    });
    renderChecklist();

    await vi.waitFor(() => expect(getUsage).toHaveBeenCalled());
    await vi.waitFor(() => expect(screen.queryByText("Get started")).not.toBeInTheDocument());
  });

  it("remembers the dismissal per user and workspace", async () => {
    const { unmount } = renderChecklist();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss checklist" }));
    expect(screen.queryByText("Get started")).not.toBeInTheDocument();
    expect(localStorage.getItem("toggle-ctrl:checklist-dismissed:user-1:workspace-1")).toBe("true");
    unmount();

    renderChecklist("user-2");
    expect(await screen.findByText("Get started")).toBeInTheDocument();
  });
});
