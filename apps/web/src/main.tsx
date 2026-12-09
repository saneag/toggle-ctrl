import { Suspense, lazy } from "react";

import { createRoot } from "react-dom/client";

import { BrowserRouter, Route, Routes } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { App } from "./app.js";
import { legalDocuments } from "./components/legal/legal-content.js";
import { Toaster } from "./components/ui/sonner.js";
import { VersionPage } from "./components/version-page.js";
import "./style.css";
import { setupOverlayScrollbars } from "./utils/overlay-scrollbars.js";

const DocsRoutes = lazy(() =>
  import("./components/docs/docs-routes.js").then((m) => ({ default: m.DocsRoutes })),
);

const LegalPage = lazy(() =>
  import("./components/legal/legal-page.js").then((m) => ({ default: m.LegalPage })),
);

setupOverlayScrollbars();

const queryClient = new QueryClient();

createRoot(document.getElementById("app")!).render(
  <BrowserRouter>
    <QueryClientProvider client={queryClient}>
      <Routes>
        <Route path="/version" element={<VersionPage />} />
        <Route
          path="/docs/*"
          element={
            <Suspense fallback={null}>
              <DocsRoutes />
            </Suspense>
          }
        />
        {legalDocuments.map((document) => (
          <Route
            key={document.path}
            path={document.path}
            element={
              <Suspense fallback={null}>
                <LegalPage document={document} />
              </Suspense>
            }
          />
        ))}
        <Route path="*" element={<App />} />
      </Routes>
      <Toaster position="bottom-right" />
    </QueryClientProvider>
  </BrowserRouter>,
);
