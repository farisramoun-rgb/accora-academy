"use server";

import { compare } from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  startTwoFactorEnrollment,
  confirmTwoFactorEnrollment,
  disableTwoFactor,
} from "@/services/two-factor.service";
import { listLoginEvents, revokeLoginEvent } from "@/services/login-event.service";

export async function enrollTwoFactor() {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return { error: "Unauthorized" };
  }

  try {
    const data = await startTwoFactorEnrollment(session.user.id, session.user.email);
    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to start enrollment" };
  }
}

export async function confirmTwoFactor(code: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const data = await confirmTwoFactorEnrollment(session.user.id, code);
    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to confirm two-factor authentication" };
  }
}

export async function disableTwoFactorAction(password: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { password: true } });
  if (!user?.password) {
    return { error: "This account signs in with Google and has no password to verify." };
  }
  if (!password || !(await compare(password, user.password))) {
    return { error: "Incorrect password." };
  }

  try {
    await disableTwoFactor(session.user.id);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to disable two-factor authentication" };
  }
}

export async function getLoginEvents() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const data = await listLoginEvents(session.user.id);
    return { data };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to load login history" };
  }
}

export async function revokeSession(eventId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    await revokeLoginEvent(session.user.id, eventId);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to revoke session" };
  }
}
