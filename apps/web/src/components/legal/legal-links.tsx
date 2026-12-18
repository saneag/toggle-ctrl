import { Link } from "react-router-dom";

import { legalPagesEnabled } from "../../utils/legal-pages-enabled.js";
import { legalDocuments } from "./legal-content.js";

export function LegalLinks() {
  if (!legalPagesEnabled()) return null;

  return (
    <nav
      aria-label="Legal"
      className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs"
    >
      {legalDocuments.map((document) => (
        <Link
          className="hover:text-foreground underline-offset-4 hover:underline"
          key={document.path}
          to={document.path}
        >
          {document.title}
        </Link>
      ))}
    </nav>
  );
}
