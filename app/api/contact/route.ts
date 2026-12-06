import { NextRequest, NextResponse } from "next/server";
import { submitContactMessage } from "@/services/contact.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, audience, subject, message } = body as Record<string, unknown>;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof audience !== "string" ||
      !audience.trim() ||
      typeof subject !== "string" ||
      !subject.trim() ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (!email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }

    await submitContactMessage({
      name: name.trim(),
      email: email.trim(),
      audience,
      subject,
      message: message.trim(),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to send message";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
