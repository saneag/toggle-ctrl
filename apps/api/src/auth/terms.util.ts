import { BadRequestException } from "@nestjs/common";

// Change this value when the Terms or Privacy Policy change; everyone is asked to accept again.
export const currentTermsVersion = "2026-12-09-draft";

export function readTermsAcceptance(value: unknown): void {
  if (value !== true) {
    throw new BadRequestException("You must agree to the Terms and Privacy Policy");
  }
}

export function termsAcceptanceData() {
  return { termsAcceptedAt: new Date(), termsVersion: currentTermsVersion };
}
