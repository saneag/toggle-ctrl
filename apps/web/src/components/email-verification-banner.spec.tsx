import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { CurrentUser } from "../types.js";
import { resendVerificationEmail } from "../utils/resend-verification-email.js";
import { EmailVerificationBanner } from "./email-verification-banner.js";

vi.mock("../utils/resend-verification-email.js", () => ({ resendVerificationEmail: vi.fn() }));

const user: CurrentUser = {
  id: "u1",
  name: "Alex",
  email: "alex@example.com",
  plan: "FREE",
  planSource: "DEFAULT",
  isSuperAdmin: false,
  emailVerified: false,
  termsAcceptedAt: "2026-12-09T00:00:00.000Z",
  termsVersion: "v1",
  currentTermsVersion: "v1",
};

function renderBanner(current: CurrentUser) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EmailVerificationBanner user={current} />
    </QueryClientProvider>,
  );
}

describe("EmailVerificationBanner", () => {
  it("asks unverified users to verify and resends the email", async () => {
    vi.mocked(resendVerificationEmail).mockResolvedValue({ success: true });
    renderBanner(user);

    expect(screen.getByText(/Verify your email address/)).toBeInTheDocument();
    expect(screen.getByText("alex@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));
    await waitFor(() => expect(resendVerificationEmail).toHaveBeenCalledTimes(1));
  });

  it("stays hidden once the email address is verified", () => {
    renderBanner({ ...user, emailVerified: true });

    expect(screen.queryByText(/Verify your email address/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resend email" })).not.toBeInTheDocument();
  });
});
