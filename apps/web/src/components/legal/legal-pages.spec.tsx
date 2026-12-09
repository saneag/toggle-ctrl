import { MemoryRouter } from "react-router-dom";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { legalDocuments } from "./legal-content.js";
import { LegalPage } from "./legal-page.js";

describe("legal pages", () => {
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
