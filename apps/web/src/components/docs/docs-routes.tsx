import { Navigate, Route, Routes } from "react-router-dom";

import { DocsEvaluationPage } from "./docs-evaluation-page.js";
import { DocsGuidesPage } from "./docs-guides-page.js";
import { DocsLayout } from "./docs-layout.js";
import { DocsOverviewPage } from "./docs-overview-page.js";
import { DocsRestPage } from "./docs-rest-page.js";

export function DocsRoutes() {
  return (
    <Routes>
      <Route element={<DocsLayout />}>
        <Route index element={<DocsOverviewPage />} />
        <Route path="rest" element={<DocsRestPage />} />
        <Route path="evaluation" element={<DocsEvaluationPage />} />
        <Route path="guides" element={<DocsGuidesPage />} />
        <Route path="*" element={<Navigate to="/docs" replace />} />
      </Route>
    </Routes>
  );
}
