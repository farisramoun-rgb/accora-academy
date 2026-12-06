import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { resend, EMAIL_SENDER } from "@/lib/resend";
import { logger } from "@/lib/logger";

export async function POST() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: "RESEND_API_KEY is not configured" }, { status: 400 });
  }

  const to = session.user.email;
  if (!to) {
    return NextResponse.json({ error: "Your account has no email address on file" }, { status: 400 });
  }

  try {
    const result = await resend.emails.send({
      from: `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`,
      to,
      subject: "Test email — Integration check",
      html: `<p>This is a test email triggered from Admin → Monetization → Integrations at ${new Date().toISOString()}.</p>`,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 502 });
    }

    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (error) {
    logger.error("Test email failed", error as Error);
    return NextResponse.json({ error: (error as Error).message || "Failed to send test email" }, { status: 502 });
  }
}
