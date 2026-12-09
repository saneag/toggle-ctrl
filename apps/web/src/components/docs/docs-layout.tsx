import { useEffect } from "react";

import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { cn } from "cn";

import { BrandMark } from "../brand-mark.js";
import { LegalLinks } from "../legal/legal-links.js";

const pages = [
  { to: "/docs", title: "Overview", end: true },
  { to: "/docs/rest", title: "REST reference", end: false },
  { to: "/docs/evaluation", title: "Evaluation algorithm", end: false },
  { to: "/docs/guides", title: "Guides", end: false },
];

export function DocsLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = pages.find((item) => item.to === pathname);
    document.title = `${page?.title ?? "Docs"} · Toggle Ctrl docs`;
  }, [pathname]);

  return (
    <div className="app-page-surface bg-app-background text-foreground min-h-svh">
      <header className="border-b px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link to="/" aria-label="Toggle Ctrl home">
            <BrandMark variant="horizontal" />
          </Link>
          <span className="text-muted-foreground text-sm font-medium">Backend API docs</span>
        </div>
      </header>
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10 md:flex-row">
        <nav aria-label="Docs" className="flex shrink-0 gap-1 md:w-48 md:flex-col">
          {pages.map((page) => (
            <NavLink
              key={page.to}
              to={page.to}
              end={page.end}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  isActive ? "bg-muted" : "text-muted-foreground hover:bg-muted/60",
                )
              }
            >
              {page.title}
            </NavLink>
          ))}
        </nav>
        <main className="flex min-w-0 flex-1 flex-col gap-8">
          <Outlet />
          <LegalLinks />
        </main>
      </div>
    </div>
  );
}
