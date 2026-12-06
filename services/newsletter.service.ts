import { prisma } from "@/lib/prisma";
import { sendNewsletterConfirmationEmail } from "@/lib/resend";

/**
 * Upserts by email (re-subscribing an existing address is a no-op, not an error) then makes a
 * best-effort attempt to send a confirmation — same pattern as the contact form: the DB write
 * is the real source of truth, an email-provider hiccup must not fail the subscription itself.
 */
export async function subscribeToNewsletter(email: string, source = "blog") {
  const subscriber = await prisma.newsletterSubscriber.upsert({
    where: { email },
    update: {},
    create: { email, source },
  });

  try {
    await sendNewsletterConfirmationEmail(email);
  } catch {
    // Best-effort only — see comment above.
  }

  return subscriber;
}
