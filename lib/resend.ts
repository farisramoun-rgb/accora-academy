import { Resend } from "resend";

// Fallback placeholder prevents a module-load throw during CI/prerender builds
// where RESEND_API_KEY is intentionally absent; real sends use the env key at runtime.
export const resend = new Resend(process.env.RESEND_API_KEY ?? "re_missing_at_build_only");

export const EMAIL_SENDER = {
  name: "Accora Academy",
  email: "noreply@accoraacademy.com",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendWelcomeEmail(email: string, name: string) {
  const siteUrl = (process.env.NEXTAUTH_URL ?? "https://accoraacademy.com").replace(/\/$/, "");
  const safeName = escapeHtml(name.trim() || "there");
  const steps = [
    {
      title: "Choose your certification",
      text: "Pick CPA or CMA and see your full study path, from first lesson to exam-ready.",
    },
    {
      title: "Start your first lesson",
      text: "Short, structured concept cards with worked examples you can finish in minutes.",
    },
    {
      title: "Practice and test yourself",
      text: "Thousands of practice questions, interactive simulators, and timed mock exams that track your readiness.",
    },
  ];
  const stepsHtml = steps
    .map(
      (step, i) => `
        <tr>
          <td style="padding: 10px 0; vertical-align: top;" width="36">
            <div style="width: 26px; height: 26px; border-radius: 50%; background: #6366f1; color: #ffffff; font-size: 13px; font-weight: 700; line-height: 26px; text-align: center;">${i + 1}</div>
          </td>
          <td style="padding: 8px 0; vertical-align: top;">
            <div style="font-size: 15px; font-weight: 600; color: #1a1a2e;">${step.title}</div>
            <div style="font-size: 14px; line-height: 1.5; color: #555a6e; margin-top: 2px;">${step.text}</div>
          </td>
        </tr>`,
    )
    .join("");
  const { error } = await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: "Welcome to Accora Academy!",
    text: `Welcome to Accora Academy, ${name}!

Thanks for creating your account. Here's how to get started:
1. Choose your certification — pick CPA or CMA.
2. Start your first lesson — short concept cards with worked examples.
3. Practice and test yourself — thousands of questions, simulators, and timed mock exams.

Start learning: ${siteUrl}/study

You're receiving this because you created an Accora Academy account.
© 2026 Accora Academy · accoraacademy.com`,
    html: `
      <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">Welcome to Accora Academy — your account is ready. Pick your certification and start your first lesson.</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #eef0f6; margin: 0; padding: 24px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width: 100%; max-width: 600px; background-color: #ffffff; border: 1px solid #e2e4ef; border-radius: 12px; overflow: hidden;">
              <tr>
                <td style="background-color: #1a1a2e; padding: 28px 32px;">
                  <div style="font-family: Arial, Helvetica, sans-serif; font-size: 22px; font-weight: 700; color: #ffffff; letter-spacing: 0.2px;">Accora <span style="color: #818cf8;">Academy</span></div>
                  <div style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: #c7c9d9; margin-top: 6px;">Master CPA &amp; CMA — one lesson at a time.</div>
                </td>
              </tr>
              <tr>
                <td style="padding: 32px 32px 8px 32px; font-family: Arial, Helvetica, sans-serif;">
                  <h1 style="margin: 0; font-size: 24px; line-height: 1.3; color: #1a1a2e;">Welcome to Accora Academy, ${safeName}!</h1>
                  <p style="margin: 14px 0 0 0; font-size: 15px; line-height: 1.65; color: #3f4356;">
                    Thanks for joining us. Your account is ready — structured lessons, interactive simulators,
                    40,000+ practice questions, and timed mock exams are all waiting for you.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding: 16px 32px 0 32px; font-family: Arial, Helvetica, sans-serif;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f6f7fb; border: 1px solid #e8eaf4; border-radius: 10px;">
                    <tr>
                      <td style="padding: 18px 20px 8px 20px; font-size: 12px; font-weight: 700; letter-spacing: 1px; color: #6366f1; text-transform: uppercase;">Get started in 3 steps</td>
                    </tr>
                    <tr>
                      <td style="padding: 0 20px 10px 20px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepsHtml}
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding: 26px 32px 6px 32px; font-family: Arial, Helvetica, sans-serif;">
                  <a href="${siteUrl}/study" style="display: inline-block; padding: 14px 30px; background-color: #6366f1; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: 700;">Start learning</a>
                  <div style="font-size: 13px; color: #8a8fa3; margin-top: 12px;">Explore free previews first — upgrade anytime when you're ready.</div>
                </td>
              </tr>
              <tr>
                <td style="padding: 18px 32px 28px 32px; border-top: 1px solid #e8eaf4; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.6; color: #8a8fa3; text-align: center;">
                  Accora Academy · accoraacademy.com<br />
                  You're receiving this because you created an Accora Academy account.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `,
  });
  // Resend reports failures in the result instead of throwing — surface them so the
  // callers' catch/log paths (and server logs) actually see a failed welcome email.
  if (error) {
    console.error("[email] welcome send failed:", error);
    throw new Error(`Welcome email send failed: ${error.message ?? JSON.stringify(error)}`);
  }
}

function siteUrl(): string {
  return (process.env.NEXTAUTH_URL ?? "https://accoraacademy.com").replace(/\/$/, "");
}

interface BrandedEmailOptions {
  preview: string;
  heading: string;
  headingColor?: string;
  bodyHtml: string;
  extraHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footnote?: string;
}

/** Shared branded shell (same layout as the welcome email): dark header band,
 *  heading, body copy, optional extra panel, optional CTA, standard footer. */
function brandedEmailHtml({ preview, heading, headingColor = "#1a1a2e", bodyHtml, extraHtml, ctaLabel, ctaUrl, footnote }: BrandedEmailOptions): string {
  return `
      <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${preview}</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #eef0f6; margin: 0; padding: 24px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width: 100%; max-width: 600px; background-color: #ffffff; border: 1px solid #e2e4ef; border-radius: 12px; overflow: hidden;">
              <tr>
                <td style="background-color: #1a1a2e; padding: 28px 32px;">
                  <div style="font-family: Arial, Helvetica, sans-serif; font-size: 22px; font-weight: 700; color: #ffffff; letter-spacing: 0.2px;">Accora <span style="color: #818cf8;">Academy</span></div>
                  <div style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: #c7c9d9; margin-top: 6px;">Master CPA &amp; CMA — one lesson at a time.</div>
                </td>
              </tr>
              <tr>
                <td style="padding: 32px 32px 8px 32px; font-family: Arial, Helvetica, sans-serif;">
                  <h1 style="margin: 0; font-size: 24px; line-height: 1.3; color: ${headingColor};">${heading}</h1>
                  ${bodyHtml}
                </td>
              </tr>
              ${extraHtml ? `<tr><td style="padding: 8px 32px 0 32px;">${extraHtml}</td></tr>` : ""}
              ${ctaLabel && ctaUrl ? `
              <tr>
                <td align="center" style="padding: 24px 32px 6px 32px; font-family: Arial, Helvetica, sans-serif;">
                  <a href="${ctaUrl}" style="display: inline-block; padding: 14px 30px; background-color: #6366f1; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: 700;">${ctaLabel}</a>
                </td>
              </tr>` : ""}
              <tr>
                <td style="padding: 18px 32px 28px 32px; border-top: 1px solid #e8eaf4; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.6; color: #8a8fa3; text-align: center;">
                  ${footnote ? `${footnote}<br />` : ""}
                  Accora Academy · accoraacademy.com
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `;
}

const BODY_TEXT_STYLE = "margin: 14px 0 0 0; font-size: 15px; line-height: 1.65; color: #3f4356;";

/** Sends one branded transactional email; Resend reports failures in the result
 *  (not by throwing), so surface them like the welcome sender does. */
async function sendBrandedEmail(label: string, to: string, subject: string, text: string, html: string): Promise<void> {
  const { error } = await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to,
    subject,
    text,
    html,
  });
  if (error) {
    console.error(`[email] ${label} send failed:`, error);
    throw new Error(`${label} send failed: ${error.message ?? JSON.stringify(error)}`);
  }
}

export async function sendPasswordResetEmail(email: string, resetToken: string) {
  const resetUrl = `${siteUrl()}/reset-password?token=${resetToken}`;

  await sendBrandedEmail(
    "password reset",
    email,
    "Reset your password",
    `Reset your password

Click the link below to reset your password. This link expires in 1 hour:
${resetUrl}

If you didn't request this, please ignore this email.

© 2026 Accora Academy · accoraacademy.com`,
    brandedEmailHtml({
      preview: "Reset your Accora Academy password — this link expires in 1 hour.",
      heading: "Reset your password",
      bodyHtml: `<p style="${BODY_TEXT_STYLE}">Click the button below to reset your password. This link expires in 1 hour.</p>`,
      ctaLabel: "Reset Password",
      ctaUrl: resetUrl,
      footnote: "If you didn't request this, please ignore this email.",
    }),
  );
}

export async function sendExamResultEmail(
  email: string,
  name: string,
  examTitle: string,
  score: number,
  passed: boolean
) {
  const safeName = escapeHtml(name.trim() || "there");
  const safeTitle = escapeHtml(examTitle);
  const color = passed ? "#16a34a" : "#dc2626";
  await sendBrandedEmail(
    "exam result",
    email,
    `Exam Results: ${examTitle}`,
    `${passed ? "Congratulations!" : "Keep Learning!"}

Hi ${name}, here are your results for ${examTitle}:

${Math.round(score)}% — ${passed ? "You passed!" : "You need more practice."}

View your progress: ${siteUrl()}/progress

© 2026 Accora Academy · accoraacademy.com`,
    brandedEmailHtml({
      preview: `Your result for ${safeTitle}: ${Math.round(score)}% — ${passed ? "you passed!" : "keep practicing."}`,
      heading: passed ? "Congratulations!" : "Keep Learning!",
      headingColor: color,
      bodyHtml: `<p style="${BODY_TEXT_STYLE}">Hi ${safeName}, here are your results for <strong style="color: #1a1a2e;">${safeTitle}</strong>:</p>`,
      extraHtml: `
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f6f7fb; border: 1px solid #e8eaf4; border-radius: 10px;">
                    <tr>
                      <td align="center" style="padding: 24px 20px; font-family: Arial, Helvetica, sans-serif;">
                        <div style="font-size: 48px; font-weight: 700; line-height: 1; color: ${color};">${Math.round(score)}%</div>
                        <div style="font-size: 14px; color: #555a6e; margin-top: 8px;">${passed ? "You passed!" : "You need more practice."}</div>
                      </td>
                    </tr>
                  </table>`,
      ctaLabel: "View Progress",
      ctaUrl: `${siteUrl()}/progress`,
    }),
  );
}

export async function sendContactConfirmationEmail(email: string, name: string, subject: string) {
  const safeName = escapeHtml(name.trim() || "there");
  const safeSubject = escapeHtml(subject);
  await sendBrandedEmail(
    "contact confirmation",
    email,
    "We received your message",
    `Thanks, ${name}.

We received your message about "${subject}" and someone from our team will follow up at this email address.

This is an automated confirmation — no need to reply to this email.

© 2026 Accora Academy · accoraacademy.com`,
    brandedEmailHtml({
      preview: "We received your message — someone from our team will follow up.",
      heading: `Thanks, ${safeName}.`,
      bodyHtml: `<p style="${BODY_TEXT_STYLE}">We received your message about &ldquo;${safeSubject}&rdquo; and someone from our team will follow up at this email address.</p>`,
      ctaLabel: "Visit Accora Academy",
      ctaUrl: siteUrl(),
      footnote: "This is an automated confirmation — no need to reply to this email.",
    }),
  );
}

export async function sendNewsletterConfirmationEmail(email: string) {
  await sendBrandedEmail(
    "newsletter confirmation",
    email,
    "You're subscribed to the Accora blog",
    `You're on the list.

You'll get one study tip a week from the Accora Academy blog. No spam.

Read the latest articles: ${siteUrl()}/blog

This is an automated confirmation — no need to reply to this email.

© 2026 Accora Academy · accoraacademy.com`,
    brandedEmailHtml({
      preview: "You're subscribed — one study tip a week from the Accora blog.",
      heading: "You're on the list.",
      bodyHtml: `<p style="${BODY_TEXT_STYLE}">You'll get one study tip a week from the Accora Academy blog. No spam.</p>`,
      ctaLabel: "Read the blog",
      ctaUrl: `${siteUrl()}/blog`,
      footnote: "This is an automated confirmation — no need to reply to this email.",
    }),
  );
}
