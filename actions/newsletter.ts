"use server";

import { subscribeToNewsletter } from "@/services/newsletter.service";

export async function subscribeToNewsletterAction(email: string) {
  const trimmed = email.trim();
  if (!trimmed || !trimmed.includes("@")) {
    return { error: "Enter a valid email address" };
  }

  try {
    await subscribeToNewsletter(trimmed, "blog");
    return { success: true };
  } catch {
    return { error: "Something went wrong. Please try again." };
  }
}
