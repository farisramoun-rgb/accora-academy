"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";

export function useAuth() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const login = async (email: string, password: string, code?: string) => {
    const result = await signIn("credentials", {
      email,
      password,
      code,
      redirect: false,
    });

    if (result?.error) {
      return { error: result.error };
    }

    router.push("/home");
    router.refresh();
    return { success: true };
  };

  const loginWithGoogle = async () => {
    await signIn("google", { callbackUrl: "/home" });
  };

  const register = async (name: string, email: string, password: string, certSlug?: string) => {
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { error: data.error };
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        return { error: "Account created but login failed. Please try logging in." };
      }

      router.push(certSlug ? `/onboarding?cert=${encodeURIComponent(certSlug)}` : "/onboarding");
      return { success: true };
    } catch {
      return { error: "An unexpected error occurred" };
    }
  };

  const logout = async () => {
    await signOut({ callbackUrl: "/" });
  };

  return {
    user: session?.user,
    session,
    status,
    isAuthenticated: status === "authenticated",
    isLoading: status === "loading",
    login,
    loginWithGoogle,
    register,
    logout,
    update,
  };
}
