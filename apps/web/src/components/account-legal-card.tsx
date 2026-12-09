import { Scale } from "lucide-react";

import { LegalLinks } from "./legal/legal-links.js";
import { supportEmail } from "./legal/support-email.js";

export function AccountLegalCard() {
  return (
    <section
      className="border-border bg-card/65 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7"
      aria-labelledby="legal-heading"
    >
      <div className="flex items-start gap-4">
        <span className="bg-primary/10 text-primary mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl">
          <Scale aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 space-y-3">
          <h2 className="text-lg font-semibold" id="legal-heading">
            Legal and support
          </h2>
          <LegalLinks />
          <p className="text-muted-foreground text-sm">
            Questions? Contact{" "}
            <a className="text-foreground underline" href={`mailto:${supportEmail}`}>
              {supportEmail}
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
