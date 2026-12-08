"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  updateUserProfile,
  updateUserName,
  getUserById,
  getAccountOverview as getAccountOverviewService,
  changePassword,
  deactivateUser,
} from "@/services/auth.service";
import { createPaddleCheckout, cancelPaddleSubscription } from "@/services/payment.service";
import { accountSchema, passwordSchema } from "@/schemas/account";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";

// Email isn't user-editable from this form (the field is read-only in the UI), so this
// intentionally validates only the fields the account page actually submits.
const accountUpdateSchema = accountSchema
  .pick({ name: true, bio: true })
  .partial()
  .extend({ preferredLang: z.enum(["en", "ar"]).optional() });

export async function updateAccount(data: { name?: string; bio?: string; preferredLang?: string }) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = accountUpdateSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    if (validated.data.name !== undefined) {
      await updateUserName(session.user.id, validated.data.name);
    }
    if (validated.data.bio !== undefined || validated.data.preferredLang !== undefined) {
      await updateUserProfile(session.user.id, {
        bio: validated.data.bio,
        preferredLang: validated.data.preferredLang,
      });
    }
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Update failed" };
  }
}

export async function updatePassword(data: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = passwordSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    await changePassword(session.user.id, validated.data.currentPassword, validated.data.newPassword);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update password" };
  }
}

const deactivateSchema = z.object({
  password: z.string().optional(),
  confirmEmail: z.string().optional(),
});

/** Requires re-proving account ownership before deactivating: a password match for accounts
 * that have one, or typing the account's own email for Google-only accounts that don't. */
export async function deactivateAccount(data: { password?: string; confirmEmail?: string }) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = deactivateSchema.safeParse(data);
  if (!validated.success) {
    return { error: "Invalid request" };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, name: true, password: true },
  });
  if (!user) {
    return { error: "User not found" };
  }

  if (user.password) {
    if (!validated.data.password) {
      return { error: "Enter your password to confirm." };
    }
    const isValid = await compare(validated.data.password, user.password);
    if (!isValid) {
      return { error: "Incorrect password." };
    }
  } else {
    if (validated.data.confirmEmail?.trim().toLowerCase() !== user.email?.toLowerCase()) {
      return { error: "Type your email exactly to confirm." };
    }
  }

  await deactivateUser(session.user.id);
  await logAudit({
    actorId: session.user.id,
    actorName: user.name,
    action: "SUSPENDED",
    targetUserId: session.user.id,
    targetLabel: user.email ?? user.name ?? session.user.id,
    metadata: { selfService: true },
  });

  return { success: true };
}

export async function getUserAccount() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const user = await getUserById(session.user.id);
    return { data: user };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch account" };
  }
}

/** Single read for the Account page: profile fields, sign-in methods, subscription, and counts.
 *  Previously the page called three separate server actions (plus a fourth from the login-history
 *  panel), each paying its own `auth()` and its own database round-trips. */
export async function getAccountOverview() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const user = await getAccountOverviewService(session.user.id);
    if (!user) return { data: null };
    // Never send the password hash to the client — only whether one is set.
    const { password, ...rest } = user;
    return { data: { ...rest, hasPassword: !!password } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch account" };
  }
}

export async function createCheckout(plan: "STARTER" | "PRO" | "ELITE" | "UNLIMITED", interval: "monthly" | "yearly") {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const checkout = await createPaddleCheckout(session.user.id, plan, interval);
    return { data: { transactionId: checkout.transactionId, url: checkout.checkoutUrl } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create checkout" };
  }
}

/** Cancels the Paddle subscription at the end of the current billing period (no portal needed):
 *  the user keeps full access until currentPeriodEnd, then the webhook drops them to Free. */
export async function cancelSubscription() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    await cancelPaddleSubscription(session.user.id);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to cancel subscription" };
  }
}
