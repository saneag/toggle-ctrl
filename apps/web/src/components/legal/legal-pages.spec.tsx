import { MemoryRouter, Route, Routes } from "react-router-dom";

import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { legalDocuments } from "./legal-content.js";
import { LegalLinks } from "./legal-links.js";
import { LegalPage } from "./legal-page.js";

describe("legal pages", () => {
  beforeEach(() => vi.stubEnv("VITE_TERMS_ACCEPTANCE_ENABLED", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it.each(legalDocuments)("redirects direct access to $path when disabled", async (document) => {
    vi.stubEnv("VITE_TERMS_ACCEPTANCE_ENABLED", "false");
    render(
      <MemoryRouter initialEntries={[document.path]}>
        <Routes>
          <Route path={document.path} element={<LegalPage document={document} />} />
          <Route path="/" element={<h1>Home</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it.each([undefined, "false"])("hides legal links when the switch is %s", (value) => {
    vi.stubEnv("VITE_TERMS_ACCEPTANCE_ENABLED", value);
    render(
      <MemoryRouter>
        <LegalLinks />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("navigation", { name: "Legal" })).not.toBeInTheDocument();
  });

  it.each(legalDocuments)("shows $title as a placeholder without a session", (document) => {
    render(
      <MemoryRouter>
        <LegalPage document={document} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: document.title })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Draft placeholder text");
  });
});
