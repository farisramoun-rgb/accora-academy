import type { Metadata } from "next";
import type { ReactNode } from "react";

import AuthHero from "@/components/auth/auth-hero";

export const metadata: Metadata = {
  title: "Authentication | Accora Academy",
  description: "Login or create your account.",
};

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-muted p-4 lg:p-6">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1800px] overflow-hidden rounded-3xl bg-card shadow-2xl">

        {/* Left Hero Section */}
        <div className="hidden w-[55%] lg:block">
          <AuthHero />
        </div>

        {/* Right Form Section */}
        <div className="flex w-full items-center justify-center bg-card px-6 py-10 sm:px-10 lg:w-[45%] lg:px-16">
          <div className="w-full max-w-md">
            {children}
          </div>
        </div>

      </div>
    </main>
  );
}