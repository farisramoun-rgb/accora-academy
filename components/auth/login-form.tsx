"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthButton } from "./auth-button";
import { SocialLogin } from "./social-login";
import { PasswordInput } from "./password-input";
import { useAuth } from "@/hooks/use-auth";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    if (!twoFactorRequired) {
      // A UX-only lookup — lib/auth.ts's authorize() re-verifies the password (and the 2FA
      // code, once entered) itself, so this call can't be used to skip either check.
      try {
        const res = await fetch("/api/auth/precheck", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const precheck = await res.json();

        if (!precheck.valid) {
          setError("Invalid email or password");
          setIsLoading(false);
          emailRef.current?.focus();
          return;
        }

        if (precheck.twoFactorRequired) {
          setTwoFactorRequired(true);
          setIsLoading(false);
          setTimeout(() => codeRef.current?.focus(), 0);
          return;
        }
      } catch {
        setError("Something went wrong. Please try again.");
        setIsLoading(false);
        return;
      }
    }

    const result = await login(email, password, twoFactorRequired ? code : undefined);

    if (result.error) {
      setError(twoFactorRequired ? "Invalid code. Please try again." : "Invalid email or password");
      setIsLoading(false);
      if (twoFactorRequired) {
        setCode("");
        codeRef.current?.focus();
      } else {
        emailRef.current?.focus();
      }
    }
  };

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>
          Login with your Google account or email
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {twoFactorRequired ? (
            <div className="space-y-2">
              <Label htmlFor="code">Two-factor code</Label>
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code from your authenticator app, or a backup code.
              </p>
              <Input
                ref={codeRef}
                id="code"
                name="code"
                autoComplete="one-time-code"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
          ) : (
            <>
              <SocialLogin />

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  ref={emailRef}
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="m@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="ml-auto text-sm text-muted-foreground hover:text-foreground"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <p role="alert" aria-live="polite" className="text-sm text-destructive empty:hidden">
            {error}
          </p>

          <AuthButton isLoading={isLoading}>{twoFactorRequired ? "Verify" : "Login"}</AuthButton>

          {twoFactorRequired && (
            <button
              type="button"
              onClick={() => {
                setTwoFactorRequired(false);
                setCode("");
                setError("");
              }}
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
            >
              Back
            </button>
          )}

          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-primary hover:underline">
              Sign up
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
