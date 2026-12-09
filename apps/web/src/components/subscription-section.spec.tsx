import { MemoryRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SubscriptionView } from "../types.js";
import { getSubscription } from "../utils/get-subscription.js";
import { SubscriptionSection } from "./subscription-section.js";

vi.mock("../utils/get-subscription.js", () => ({ getSubscription: vi.fn() }));

const free: SubscriptionView = {
  enabled: true,
  plan: "FREE",
  planSource: "DEFAULT",
  status: null,
  interval: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
};

function renderSection(view: SubscriptionView) {
  vi.mocked(getSubscription).mockResolvedValue(view);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SubscriptionSection />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SubscriptionSection", () => {
  it("offers monthly and yearly upgrades to Free users", async () => {
    renderSection(free);
    expect(await screen.findByRole("button", { name: "Upgrade monthly ($10)" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Upgrade yearly \(\$96/ })).toBeEnabled();
  });

  it("shows the status, renewal date, and manage button to Pro users", async () => {
    renderSection({
      ...free,
      plan: "PRO",
      planSource: "SUBSCRIPTION",
      status: "ACTIVE",
      interval: "YEAR",
      currentPeriodEnd: "2027-02-01T12:00:00.000Z",
    });
    expect(await screen.findByText("Renews on")).toBeInTheDocument();
    expect(screen.getByText("February 1, 2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Manage subscription" })).toBeInTheDocument();
  });

  it("warns past-due users until the end of the grace period", async () => {
    renderSection({
      ...free,
      plan: "PRO",
      planSource: "SUBSCRIPTION",
      status: "PAST_DUE",
      interval: "MONTH",
      currentPeriodEnd: "2027-02-01T12:00:00.000Z",
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Update your card by February 8, 2027 to keep Pro.",
    );
  });
});
