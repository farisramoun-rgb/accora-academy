"use server";

import { auth } from "@/lib/auth";
import { createUser, getUserById, updateUserProfile, updateUserOnboarding, updateStreak } from "@/services/auth.service";
import { registerSchema, type RegisterInput } from "@/schemas/register";
import { profileSchema, type ProfileInput } from "@/schemas/account";
import { redirect } from "next/navigation";

export async function registerUser(data: RegisterInput) {
  const validated = registerSchema.safeParse(data);

  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    await createUser(validated.data);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Registration failed" };
  }
}

export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return getUserById(session.user.id);
}

export async function updateUserProfileAction(data: ProfileInput) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const validated = profileSchema.safeParse(data);

  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    await updateUserProfile(session.user.id, validated.data);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Update failed" };
  }
}

export async function completeOnboarding() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  try {
    await updateUserOnboarding(session.user.id);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Onboarding failed" };
  }
}

export async function updateStreakAction() {
  const session = await auth();
  if (!session?.user?.id) return;

  try {
    await updateStreak(session.user.id);
  } catch (error) {
    // Silently fail
  }
}
