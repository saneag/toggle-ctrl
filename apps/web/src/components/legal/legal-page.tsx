import { useEffect } from "react";

import { Link, Navigate } from "react-router-dom";

import { TriangleAlert } from "lucide-react";

import { legalPagesEnabled } from "../../utils/legal-pages-enabled.js";
import { BrandMark } from "../brand-mark.js";
import { legalVersionDate } from "./legal-content.js";
import { LegalLinks } from "./legal-links.js";
import type { LegalPageProps } from "./legal.types.js";

export function LegalPage({ document }: LegalPageProps) {
  const enabled = legalPagesEnabled();
  useEffect(() => {
    if (!enabled) return;
    window.document.title = `${document.title} · Toggle Ctrl`;
  }, [document.title, enabled]);

  if (!enabled) return <Navigate to="/" replace />;

  return (
    <div className="app-page-surface bg-app-background text-foreground min-h-svh">
      <header className="border-b px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link to="/" aria-label="Toggle Ctrl home">
            <BrandMark variant="horizontal" />
          </Link>
          <LegalLinks />
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
        <div
          className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-3 rounded-lg border p-4 text-sm"
          role="note"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>
            Draft placeholder text. This page is not a legal document and has not been reviewed by a
            lawyer.
          </p>
        </div>
        <header>
          <h1 className="text-3xl font-bold tracking-tight">{document.title}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{document.summary}</p>
          <p className="text-muted-foreground mt-1 text-sm">Version: {legalVersionDate}</p>
        </header>
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold">{section.heading}</h2>
            <p className="text-muted-foreground mt-1 text-sm leading-6">{section.body}</p>
          </section>
        ))}
      </main>
    </div>
  );
}
