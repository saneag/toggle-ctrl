import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { formatBuiltAt } from "../utils/format-built-at.js";
import { getVersion } from "../utils/get-version.js";
import { VersionPage } from "./version-page.js";

vi.mock("../utils/get-version.js", () => ({ getVersion: vi.fn() }));

describe("formatBuiltAt", () => {
  it("shows a local date without ISO or UTC markers", () => {
    const result = formatBuiltAt("2026-01-02T03:04:05Z");

    expect(result).not.toMatch(/Z|UTC|T03/);
    expect(result).toBe(
      new Date("2026-01-02T03:04:05Z").toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "medium",
      }),
    );
  });

  it.each([null, undefined, "", "not-a-date"])("returns unknown for %s", (value) => {
    expect(formatBuiltAt(value)).toBe("unknown");
  });
});

describe("VersionPage", () => {
  it("shows frontend and backend cards", async () => {
    vi.mocked(getVersion).mockResolvedValue({
      commit: "abc1234",
      builtAt: "2026-01-02T03:04:05Z",
      environment: "production",
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <VersionPage />
      </QueryClientProvider>,
    );

    expect(screen.getByText("Frontend")).toBeInTheDocument();
    expect(await screen.findByText("abc1234")).toBeInTheDocument();
    expect(screen.getByText("production")).toBeInTheDocument();
  });
});
