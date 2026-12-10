export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

export type ActionEmailOptions = {
  preheader: string;
  heading: string;
  paragraphs: string[];
  buttonLabel: string;
  url: string;
  footnote: string;
  webUrl: string;
};

export type PasswordResetEmailInput = { name: string; url: string; webUrl: string };
export type VerifyEmailInput = { name: string; url: string; webUrl: string };
export type InvitationEmailInput = {
  workspaceName: string;
  roleLabel: string;
  inviterName: string;
  existingAccount: boolean;
  url: string;
  webUrl: string;
};
export type MemberAddedEmailInput = {
  name: string;
  workspaceName: string;
  roleLabel: string;
  url: string;
  webUrl: string;
};
export type AccountSetupEmailInput = {
  name: string;
  workspaceName: string;
  roleLabel: string;
  url: string;
  webUrl: string;
};
export type QuotaEmailInput = {
  name: string;
  workspaceName: string;
  threshold: 80 | 100;
  quota: number;
  url: string;
  webUrl: string;
};
export type InactivityWarningEmailInput = {
  name: string;
  workspaceNames: string[];
  deletionDate: Date;
  daysLeft: number;
  url: string;
  webUrl: string;
};
export type BillingEmailInput = {
  name: string;
  date: Date;
  url: string;
  webUrl: string;
};
