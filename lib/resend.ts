import { Resend } from "resend";

// Fallback placeholder prevents a module-load throw during CI/prerender builds
// where RESEND_API_KEY is intentionally absent; real sends use the env key at runtime.
export const resend = new Resend(process.env.RESEND_API_KEY ?? "re_missing_at_build_only");

export const EMAIL_SENDER = {
  name: "Accora Academy",
  email: "noreply@accoraacademy.com",
};

export async function sendWelcomeEmail(email: string, name: string) {
  const { error } = await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: "Welcome to Accora Academy!",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a2e;">Welcome to Accora Academy, ${name}!</h1>
        <p>We're excited to have you on board. Here's what you can do next:</p>
        <ul>
          <li>Complete your profile setup</li>
          <li>Choose your certification path</li>
          <li>Start your first lesson</li>
        </ul>
        <a href="${process.env.NEXTAUTH_URL}/home" 
           style="display: inline-block; padding: 12px 24px; background: #6366f1; color: white; text-decoration: none; border-radius: 8px; margin-top: 16px;">
          Get Started
        </a>
      </div>
    `,
  });
  // Resend reports failures in the result instead of throwing — surface them so the
  // callers' catch/log paths (and server logs) actually see a failed welcome email.
  if (error) {
    console.error("[email] welcome send failed:", error);
    throw new Error(`Welcome email send failed: ${error.message ?? JSON.stringify(error)}`);
  }
}

export async function sendPasswordResetEmail(email: string, resetToken: string) {
  const resetUrl = `${process.env.NEXTAUTH_URL}/reset-password?token=${resetToken}`;
  
  await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: "Reset your password",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a2e;">Reset your password</h1>
        <p>Click the button below to reset your password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" 
           style="display: inline-block; padding: 12px 24px; background: #6366f1; color: white; text-decoration: none; border-radius: 8px; margin-top: 16px;">
          Reset Password
        </a>
        <p style="color: #666; margin-top: 16px;">If you didn't request this, please ignore this email.</p>
      </div>
    `,
  });
}

export async function sendExamResultEmail(
  email: string,
  name: string,
  examTitle: string,
  score: number,
  passed: boolean
) {
  await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: `Exam Results: ${examTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: ${passed ? "#16a34a" : "#dc2626"};">
          ${passed ? "Congratulations!" : "Keep Learning!"}
        </h1>
        <p>Hi ${name}, here are your results for <strong>${examTitle}</strong>:</p>
        <div style="background: #f3f4f6; padding: 24px; border-radius: 8px; text-align: center; margin: 16px 0;">
          <div style="font-size: 48px; font-weight: bold; color: ${passed ? "#16a34a" : "#dc2626"};">
            ${Math.round(score)}%
          </div>
          <div style="color: #666;">
            ${passed ? "You passed!" : "You need more practice."}
          </div>
        </div>
        <a href="${process.env.NEXTAUTH_URL}/progress"
           style="display: inline-block; padding: 12px 24px; background: #6366f1; color: white; text-decoration: none; border-radius: 8px;">
          View Progress
        </a>
      </div>
    `,
  });
}

export async function sendContactConfirmationEmail(email: string, name: string, subject: string) {
  await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: "We received your message",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a2e;">Thanks, ${name}.</h1>
        <p>We received your message about &ldquo;${subject}&rdquo; and someone from our team will follow up at this email address.</p>
        <p style="color: #666;">This is an automated confirmation — no need to reply to this email.</p>
      </div>
    `,
  });
}

export async function sendNewsletterConfirmationEmail(email: string) {
  await resend.emails.send({
    from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
    to: email,
    subject: "You're subscribed to the Accora blog",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a2e;">You're on the list.</h1>
        <p>You'll get one study tip a week from the Accora Academy blog. No spam.</p>
        <p style="color: #666;">This is an automated confirmation — no need to reply to this email.</p>
      </div>
    `,
  });
}
