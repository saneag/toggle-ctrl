import type { LegalDocument } from "./legal.types.js";

// Draft placeholders only. A lawyer must provide the real texts before launch.
export const legalVersionDate = "2026-12-09";

const placeholder = "[Placeholder] Replace this section with text reviewed by a lawyer.";

export const termsDocument: LegalDocument = {
  path: "/terms",
  title: "Terms of Service",
  summary: "Draft outline of the topics the Terms of Service must cover.",
  sections: [
    { heading: "Service description", body: placeholder },
    { heading: "Accounts", body: placeholder },
    { heading: "Free and Pro plans", body: placeholder },
    { heading: "Fair use and rate limits", body: placeholder },
    { heading: "Acceptable use", body: placeholder },
    { heading: "Payment through the Merchant of Record", body: placeholder },
    { heading: "Cancellation", body: placeholder },
    { heading: "Availability (no guaranteed uptime on Free)", body: placeholder },
    {
      heading: "Inactive accounts",
      body: "[Placeholder] Workspaces of accounts inactive for 24 months may be deleted after two email warnings, 30 and 7 days before.",
    },
    { heading: "Liability limits", body: placeholder },
    { heading: "Termination", body: placeholder },
    { heading: "Governing law", body: placeholder },
  ],
};

export const privacyDocument: LegalDocument = {
  path: "/privacy",
  title: "Privacy Policy",
  summary: "Draft outline of the topics the Privacy Policy must cover.",
  sections: [
    {
      heading: "Data collected",
      body: "[Placeholder] Account data, workspace data, and SDK request metadata.",
    },
    {
      heading: "Data not stored",
      body: "[Placeholder] User attributes sent for evaluation are not stored.",
    },
    { heading: "Purposes and legal bases", body: placeholder },
    { heading: "Retention", body: placeholder },
    { heading: "Subprocessors", body: placeholder },
    { heading: "Your rights", body: placeholder },
    {
      heading: "Cookies",
      body: "[Placeholder] Only the strictly necessary session cookie and cookieless Cloudflare Web Analytics are used, so no cookie banner is shown.",
    },
    { heading: "Contact", body: placeholder },
  ],
};

export const dpaDocument: LegalDocument = {
  path: "/dpa",
  title: "Data Processing Agreement",
  summary: "Draft placeholder for the Data Processing Agreement template for business customers.",
  sections: [
    { heading: "Roles of the parties", body: placeholder },
    { heading: "Processing of end-user identifiers and attributes", body: placeholder },
    { heading: "Security measures", body: placeholder },
    { heading: "Subprocessors", body: placeholder },
    { heading: "Data subject requests and deletion", body: placeholder },
  ],
};

export const subprocessorsDocument: LegalDocument = {
  path: "/subprocessors",
  title: "Subprocessors",
  summary: "Draft placeholder for the list of subprocessors.",
  sections: [
    { heading: "Hosting", body: placeholder },
    { heading: "Email provider", body: placeholder },
    { heading: "Payment provider", body: placeholder },
    { heading: "Error tracking", body: placeholder },
    { heading: "Uptime monitoring", body: placeholder },
  ],
};

export const legalDocuments = [termsDocument, privacyDocument, dpaDocument, subprocessorsDocument];
