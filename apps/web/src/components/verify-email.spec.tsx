import { StrictMode } from "react";

import { MemoryRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "../utils/api-request.js";
import { verifyEmail } from "../utils/verify-email.js";
import { VerifyEmail } from "./verify-email.js";

vi.mock("../utils/verify-email.js", () => ({ verifyEmail: vi.fn() }));

function renderPage(token: string | null) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <VerifyEmail token={token} />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
  return { invalidateQueries };
}

describe("VerifyEmail", () => {
  beforeEach(() => {
    vi.mocked(verifyEmail).mockReset();
  });

  it("verifies the token once and refreshes the user and invitations", async () => {
    vi.mocked(verifyEmail).mockResolvedValue({ success: true });
    const { invalidateQueries } = renderPage("abc");

    expect(await screen.findByText("Your email address is verified.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Toggle Ctrl" })).toHaveAttribute("href", "/");
    expect(verifyEmail).toHaveBeenCalledTimes(1);
    expect(vi.mocked(verifyEmail).mock.calls[0]?.[0]).toBe("abc");
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["current-user"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["invitations"] });
  });

  it("shows the API message when the link is invalid", async () => {
    vi.mocked(verifyEmail).mockRejectedValue(
      new ApiRequestError("Verification link is invalid or expired", 400),
    );
    renderPage("expired");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Verification link is invalid or expired",
    );
  });

  it("shows the error state without calling the API when the token is missing", () => {
    renderPage(null);

    expect(screen.getByRole("alert")).toHaveTextContent("Verification link is invalid or expired");
    expect(verifyEmail).not.toHaveBeenCalled();
  });
});
