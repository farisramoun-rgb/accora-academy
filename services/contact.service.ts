import { prisma } from "@/lib/prisma";
import { sendContactConfirmationEmail } from "@/lib/resend";

interface ContactInput {
  name: string;
  email: string;
  audience: string;
  subject: string;
  message: string;
}

/**
 * Persists the message first — the record is the real, non-lossy source of truth — then makes
 * a best-effort attempt to confirm receipt by email. A confirmation-email failure (bad API key,
 * Resend outage) must not make the submission itself fail, since the message is already saved.
 */
export async function submitContactMessage(input: ContactInput) {
  const record = await prisma.contactMessage.create({ data: input });

  try {
    await sendContactConfirmationEmail(input.email, input.name, input.subject);
  } catch {
    // Best-effort only — see comment above.
  }

  return record;
}
