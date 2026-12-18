export function legalPagesEnabled(): boolean {
  return import.meta.env.VITE_TERMS_ACCEPTANCE_ENABLED === "true";
}
