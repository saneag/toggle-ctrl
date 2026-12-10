import type {
  AccountSetupEmailInput,
  ActionEmailOptions,
  BillingEmailInput,
  EmailContent,
  InactivityWarningEmailInput,
  InvitationEmailInput,
  MemberAddedEmailInput,
  PasswordResetEmailInput,
  QuotaEmailInput,
  VerifyEmailInput,
} from "./types/email-message.js";

const brandColor = "#1a7a6a";
const logoPath = "/Primary%20black%20logo%20(Horizontal).png";

export function formatRole(role: string): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderActionEmail(options: ActionEmailOptions): string {
  const { preheader, heading, paragraphs, buttonLabel, url, footnote, webUrl } = options;
  const legalUrl = webUrl.replace(/\/+$/, "");
  const logoUrl = `${legalUrl}${logoPath}`;
  const body = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#4b5563;">${paragraph}</p>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef4f3;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef4f3;">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<tr><td align="center" style="padding-bottom:24px;">
<img src="${escapeHtml(logoUrl)}" alt="Toggle Ctrl" height="40" style="display:block;height:40px;width:auto;border:0;">
</td></tr>
<tr><td style="background-color:#ffffff;border-radius:16px;padding:40px 36px;box-shadow:0 4px 24px rgba(26,122,106,0.10);">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;"><tr><td style="height:4px;width:48px;background-color:${brandColor};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
<h1 style="margin:0 0 16px;font-size:26px;line-height:34px;font-weight:700;color:#14142b;">${escapeHtml(heading)}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;"><tr><td style="border-radius:10px;background-color:${brandColor};">
<a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(buttonLabel)}</a>
</td></tr></table>
<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#6b7280;">Button not working? Copy and paste this link into your browser:</p>
<p style="margin:0 0 24px;font-size:13px;line-height:20px;word-break:break-all;"><a href="${escapeHtml(url)}" style="color:${brandColor};">${escapeHtml(url)}</a></p>
<hr style="border:0;border-top:1px solid #e5e7eb;margin:0 0 20px;">
<p style="margin:0;font-size:13px;line-height:20px;color:#6b7280;">${escapeHtml(footnote)}</p>
</td></tr>
<tr><td align="center" style="padding-top:24px;font-size:12px;line-height:18px;color:#7c8a88;">
Toggle Ctrl &middot; Feature flags, controlled.<br>
<a href="${escapeHtml(legalUrl)}/terms" style="color:#7c8a88;">Terms</a> &middot; <a href="${escapeHtml(legalUrl)}/privacy" style="color:#7c8a88;">Privacy</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(lines: string[], url: string, footnote: string): string {
  return [...lines, "", url, "", footnote].join("\n");
}

export function passwordResetEmail({ name, url, webUrl }: PasswordResetEmailInput): EmailContent {
  const footnote = "If you did not ask for this, you can safely ignore this email.";
  return {
    subject: "Reset your Toggle Ctrl password",
    text: renderText(
      [
        `Hi ${name},`,
        "",
        "We received a request to reset your Toggle Ctrl password.",
        "Use this link to choose a new one. It expires in 1 hour:",
      ],
      url,
      footnote,
    ),
    html: renderActionEmail({
      preheader: "Choose a new password. This link expires in 1 hour.",
      heading: "Reset your password",
      paragraphs: [
        `Hi ${escapeHtml(name)},`,
        "We received a request to reset your Toggle Ctrl password. Use the button below to choose a new one. The link expires in <strong>1 hour</strong>.",
      ],
      buttonLabel: "Reset password",
      url,
      footnote,
      webUrl,
    }),
  };
}

export function verifyEmailEmail({ name, url, webUrl }: VerifyEmailInput): EmailContent {
  const footnote = "If you did not create a Toggle Ctrl account, you can safely ignore this email.";
  return {
    subject: "Verify your Toggle Ctrl email address",
    text: renderText(
      [
        `Hi ${name},`,
        "",
        "Confirm that this is your email address to join workspaces you are invited to.",
        "Use this link. It expires in 24 hours:",
      ],
      url,
      footnote,
    ),
    html: renderActionEmail({
      preheader: "Confirm your email address. This link expires in 24 hours.",
      heading: "Verify your email address",
      paragraphs: [
        `Hi ${escapeHtml(name)},`,
        "Confirm that this is your email address to join workspaces you are invited to. The link expires in <strong>24 hours</strong>.",
      ],
      buttonLabel: "Verify email",
      url,
      footnote,
      webUrl,
    }),
  };
}

export function invitationEmail({
  workspaceName,
  roleLabel,
  inviterName,
  existingAccount,
  url,
  webUrl,
}: InvitationEmailInput): EmailContent {
  const footnote =
    "This invitation expires in 7 days. If you were not expecting it, ignore this email.";
  return {
    subject: `${inviterName} invited you to ${workspaceName} on Toggle Ctrl`,
    text: renderText(
      [
        `${inviterName} invited you to join ${workspaceName} on Toggle Ctrl as ${roleLabel}.`,
        existingAccount
          ? "Sign in to your account to accept the invitation:"
          : "Accept the invitation to start managing feature flags with your team:",
      ],
      url,
      footnote,
    ),
    html: renderActionEmail({
      preheader: `${inviterName} invited you to ${workspaceName}.`,
      heading: `Join ${workspaceName}`,
      paragraphs: [
        `<strong>${escapeHtml(inviterName)}</strong> invited you to join <strong>${escapeHtml(workspaceName)}</strong> on Toggle Ctrl as ${escapeHtml(roleLabel)}.`,
        existingAccount
          ? "Sign in to your Toggle Ctrl account and accept the invitation from your workspaces page."
          : "Accept the invitation to start managing feature flags with your team.",
      ],
      buttonLabel: existingAccount ? "Sign in to accept" : "Accept invitation",
      url,
      footnote,
      webUrl,
    }),
  };
}

export function memberAddedEmail({
  name,
  workspaceName,
  roleLabel,
  url,
  webUrl,
}: MemberAddedEmailInput): EmailContent {
  const footnote = "You are receiving this because a workspace admin added you.";
  return {
    subject: `You were added to ${workspaceName} on Toggle Ctrl`,
    text: renderText(
      [`Hi ${name},`, "", `You now have ${roleLabel} access to ${workspaceName} on Toggle Ctrl.`],
      url,
      footnote,
    ),
    html: renderActionEmail({
      preheader: `You now have ${roleLabel} access to ${workspaceName}.`,
      heading: `You're in: ${workspaceName}`,
      paragraphs: [
        `Hi ${escapeHtml(name)},`,
        `A workspace admin added you to <strong>${escapeHtml(workspaceName)}</strong>. You now have <strong>${escapeHtml(roleLabel)}</strong> access.`,
      ],
      buttonLabel: "Open workspace",
      url,
      footnote,
      webUrl,
    }),
  };
}

export function accountSetupEmail({
  name,
  workspaceName,
  roleLabel,
  url,
  webUrl,
}: AccountSetupEmailInput): EmailContent {
  const footnote =
    "This link expires in 24 hours. If you were not expecting it, ignore this email.";
  return {
    subject: `Set up your Toggle Ctrl account for ${workspaceName}`,
    text: renderText(
      [
        `Hi ${name},`,
        "",
        `You were added to ${workspaceName} on Toggle Ctrl as ${roleLabel}.`,
        "Set your password to finish creating your account:",
      ],
      url,
      footnote,
    ),
    html: renderActionEmail({
      preheader: `Set your password to join ${workspaceName}.`,
      heading: "Finish setting up your account",
      paragraphs: [
        `Hi ${escapeHtml(name)},`,
        `You were added to <strong>${escapeHtml(workspaceName)}</strong> on Toggle Ctrl as ${escapeHtml(roleLabel)}. Set your password to finish creating your account.`,
      ],
      buttonLabel: "Set your password",
      url,
      footnote,
      webUrl,
    }),
  };
}

export function quotaEmail({
  name,
  workspaceName,
  threshold,
  quota,
  url,
  webUrl,
}: QuotaEmailInput): EmailContent {
  const amount = quota.toLocaleString("en-US");
  const reached = threshold === 100;
  const footnote = "You are receiving this because you are an admin of this workspace.";
  const summary = reached
    ? `${workspaceName} used all ${amount} SDK requests included this month.`
    : `${workspaceName} used 80% of the ${amount} SDK requests included this month.`;
  const consequence = reached
    ? "SDK requests now get a 429 answer until the quota resets on the 1st (UTC). Your apps keep working with cached values and defaults."
    : "When the quota is used up, SDK requests get a 429 answer until it resets on the 1st (UTC).";
  return {
    subject: reached
      ? `${workspaceName} reached its monthly SDK request quota`
      : `${workspaceName} used 80% of its monthly SDK request quota`,
    text: renderText([`Hi ${name},`, "", summary, consequence], url, footnote),
    html: renderActionEmail({
      preheader: summary,
      heading: reached ? "Monthly quota reached" : "80% of your monthly quota used",
      paragraphs: [
        `Hi ${escapeHtml(name)},`,
        `<strong>${escapeHtml(workspaceName)}</strong> ${reached ? `used all ${amount} SDK requests included this month` : `used 80% of the ${amount} SDK requests included this month`}.`,
        escapeHtml(consequence),
      ],
      buttonLabel: "Open workspace",
      url,
      footnote,
      webUrl,
    }),
  };
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function billingEmail(
  { name, url, webUrl }: BillingEmailInput,
  subject: string,
  message: string,
  buttonLabel: string,
): EmailContent {
  const footnote = "You are receiving this because of your Toggle Ctrl subscription.";
  return {
    subject,
    text: renderText([`Hi ${name},`, "", message], url, footnote),
    html: renderActionEmail({
      preheader: message,
      heading: subject,
      paragraphs: [`Hi ${escapeHtml(name)},`, escapeHtml(message)],
      buttonLabel,
      url,
      footnote,
      webUrl,
    }),
  };
}

export function paymentFailedEmail(input: BillingEmailInput): EmailContent {
  return billingEmail(
    input,
    "Your Toggle Ctrl payment failed",
    `We could not charge your card. Update your payment method by ${formatDate(input.date)} to keep Pro.`,
    "Update payment method",
  );
}

export function subscriptionCanceledEmail(input: BillingEmailInput): EmailContent {
  return billingEmail(
    input,
    "Your Toggle Ctrl subscription was canceled",
    `Your subscription was canceled. You keep Pro until ${formatDate(input.date)}.`,
    "Open plan settings",
  );
}

export function proEndedEmail(input: BillingEmailInput): EmailContent {
  return billingEmail(
    input,
    "Your Toggle Ctrl Pro plan ended",
    `Your Pro plan ended on ${formatDate(input.date)}. Workspaces beyond your first are now read-only until you upgrade again. Nothing was deleted.`,
    "Upgrade to Pro",
  );
}

export function inactivityWarningEmail({
  name,
  workspaceNames,
  deletionDate,
  daysLeft,
  url,
  webUrl,
}: InactivityWarningEmailInput): EmailContent {
  const subject = `Your Toggle Ctrl workspaces may be deleted in ${daysLeft} days`;
  const message = `Your account has been inactive for almost 24 months. Workspaces you own may be deleted after ${formatDate(deletionDate)} unless you sign in: ${workspaceNames.join(", ")}.`;
  const footnote = "Signing in to your account is enough to keep your workspaces.";
  return {
    subject,
    text: renderText([`Hi ${name},`, "", message, "Sign in to keep them:"], url, footnote),
    html: renderActionEmail({
      preheader: `Sign in within ${daysLeft} days to keep your workspaces.`,
      heading: subject,
      paragraphs: [`Hi ${escapeHtml(name)},`, escapeHtml(message)],
      buttonLabel: "Sign in",
      url,
      footnote,
      webUrl,
    }),
  };
}
