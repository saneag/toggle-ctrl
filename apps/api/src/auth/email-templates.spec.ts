import {
  invitationEmail,
  passwordResetEmail,
  paymentFailedEmail,
  quotaEmail,
} from "./email-templates.js";

const webUrl = "https://app.test";

describe("email templates", () => {
  it("renders the reset email with a button, the link, and a text fallback", () => {
    const email = passwordResetEmail({
      name: "Ada",
      url: "https://app.test/set-password?t=1",
      webUrl,
    });
    expect(email.html).toContain('href="https://app.test/set-password?t=1"');
    expect(email.html).toContain("Primary%20black%20logo%20(Horizontal).png");
    expect(email.text).toContain("https://app.test/set-password?t=1");
  });

  it("escapes user-controlled values in the HTML but not in the plain text", () => {
    const email = invitationEmail({
      workspaceName: '<script>alert("x")</script>',
      roleLabel: "Viewer",
      inviterName: "A & B",
      existingAccount: false,
      url: "https://app.test/signup?invite=1",
      webUrl,
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("A &amp; B");
    expect(email.text).toContain("A & B invited you");
  });

  it("asks existing accounts to sign in instead of creating one", () => {
    const email = invitationEmail({
      workspaceName: "Acme",
      roleLabel: "Viewer",
      inviterName: "Ada",
      existingAccount: true,
      url: "https://app.test/",
      webUrl,
    });
    expect(email.html).toContain("Sign in to accept");
    expect(email.html).not.toContain("Accept invitation<");
  });

  it("renders the quota emails for both thresholds", () => {
    const input = {
      name: "Ada",
      workspaceName: "Acme",
      quota: 50000,
      url: "https://app.test/w",
      webUrl,
    };
    const warning = quotaEmail({ ...input, threshold: 80 });
    const reached = quotaEmail({ ...input, threshold: 100 });
    expect(warning.subject).toContain("80%");
    expect(warning.text).toContain("50,000");
    expect(reached.subject).toContain("reached");
    expect(reached.html).toContain('href="https://app.test/w"');
  });

  it("renders the payment failed email with the deadline and link", () => {
    const email = paymentFailedEmail({
      name: "Ada",
      date: new Date("2027-02-01T00:00:00Z"),
      url: "https://app.test/portal",
      webUrl,
    });
    expect(email.text).toContain("February 1, 2027");
    expect(email.html).toContain('href="https://app.test/portal"');
  });
});
