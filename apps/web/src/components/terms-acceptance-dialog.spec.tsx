import { MemoryRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CurrentUser } from "../types.js";
import { TermsAcceptanceDialog } from "./terms-acceptance-dialog.js";

const user: CurrentUser = {
  id: "u1",
  name: "Alex",
  email: "alex@example.com",
  plan: "FREE",
  planSource: "DEFAULT",
  isSuperAdmin: false,
  emailVerified: true,
  termsAcceptedAt: null,
  termsVersion: null,
  currentTermsVersion: "v1",
};

function renderDialog(current: CurrentUser) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TermsAcceptanceDialog user={current} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TermsAcceptanceDialog", () => {
  beforeEach(() => vi.stubEnv("VITE_TERMS_ACCEPTANCE_ENABLED", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "false"])("stays hidden when the switch is %s", (value) => {
    vi.stubEnv("VITE_TERMS_ACCEPTANCE_ENABLED", value);
    renderDialog(user);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks users who have not accepted the current version", () => {
    renderDialog(user);
    expect(screen.getByRole("button", { name: "I agree" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("stays hidden once the current version is accepted", () => {
    renderDialog({ ...user, termsVersion: "v1", termsAcceptedAt: "2026-12-09T00:00:00.000Z" });
    expect(screen.queryByRole("button", { name: "I agree" })).not.toBeInTheDocument();
  });
});
