import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PlanReport } from "../types.js";
import { PlanSummary } from "./plan-summary.js";

const freeReport = {
  plan: "FREE",
  planSource: "DEFAULT",
  limits: {
    workspaces: { max: 1, message: "One workspace." },
    environments: { max: 2, message: "Two environments." },
    members: { max: 3, message: "Three members." },
  },
  monthlySdkRequests: 50000,
  workspaces: [
    { id: "w1", name: "Acme", readOnly: false, environments: 2, members: 3, sdkRequests: 1234 },
    { id: "w2", name: "Beta", readOnly: true, environments: 1, members: 1, sdkRequests: 0 },
  ],
} satisfies PlanReport;

describe("PlanSummary", () => {
  it("shows the limits and the usage of each owned workspace", () => {
    render(<PlanSummary report={freeReport} />);

    expect(screen.getByText("2 of 1")).toBeInTheDocument();
    const acme = screen.getByRole("row", { name: /Acme/ });
    expect(acme).toHaveTextContent("2 of 2");
    expect(acme).toHaveTextContent("3 of 3");
    expect(acme).toHaveTextContent("1,234 of 50,000");
    expect(screen.getByRole("row", { name: /Beta/ })).toHaveTextContent("Read-only");
  });

  it("shows Unlimited for Pro limits", () => {
    const proReport = {
      ...freeReport,
      plan: "PRO",
      limits: {
        workspaces: { max: null, message: null },
        environments: { max: null, message: null },
        members: { max: null, message: null },
      },
      monthlySdkRequests: null,
      workspaces: [],
    } satisfies PlanReport;
    render(<PlanSummary report={proReport} />);

    expect(screen.getByText("0 of Unlimited")).toBeInTheDocument();
    expect(screen.getAllByText("Unlimited")).toHaveLength(3);
  });
});
