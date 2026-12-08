import { MemoryRouter, Route, Routes } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DocsRoutes } from "./docs-routes.js";

function renderDocs(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/docs/*" element={<DocsRoutes />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("docs pages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["/docs", "Use Toggle Ctrl from any backend"],
    ["/docs/evaluation", "Evaluation algorithm"],
    ["/docs/guides", "Guides"],
  ])("shows %s without a session request", (path, heading) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    renderDocs(path);

    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/auth"), expect.anything());
  });

  it("lists the endpoints from the OpenAPI description", async () => {
    const openApi = {
      paths: { "/api/sdk/v1/flags": { post: { summary: "Evaluate every active flag." } } },
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(openApi))));

    renderDocs("/docs/rest");

    expect(await screen.findByText("Evaluate every active flag.")).toBeInTheDocument();
    expect(screen.getByText("POST")).toBeInTheDocument();
  });

  it("still describes the endpoints when the OpenAPI description cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));

    renderDocs("/docs/rest");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "POST /flags" })).toBeInTheDocument();
  });

  it("offers golden.json for download", () => {
    renderDocs("/docs/evaluation");

    expect(screen.getByRole("link", { name: /download golden\.json/i })).toHaveAttribute(
      "href",
      "/docs/golden.json",
    );
  });
});
