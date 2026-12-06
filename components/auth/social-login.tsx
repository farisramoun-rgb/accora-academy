"use client";

import { Button } from "@/components/ui/button";
import { signIn } from "next-auth/react";

export function SocialLogin() {
  return (
    <div>
      <Button
        variant="outline"
        type="button"
        className="w-full"
        onClick={() => signIn("google", { callbackUrl: "/home" })}
      >
        <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.94 3.15-4.51 3.15-7.85z"
            fill="currentColor"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="currentColor"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.64 8.19 1.39 9.46 1.39 10.82s.25 2.63.79 3.75l3.66-.48z"
            fill="currentColor"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 3.47 15.08 2.25 12 2.25c-2.97 0-5.46 1.68-6.98 4.22l3.66 2.07C9.49 6.59 10.66 5.38 12 5.38z"
            fill="currentColor"
          />
        </svg>
        Google
      </Button>
      {/* Apple sign-in hidden until an Apple Developer account provides
          APPLE_ID/APPLE_SECRET — NextAuth has no Apple provider configured,
          so the button only errored. Re-add alongside the provider. */}
    </div>
  );
}
