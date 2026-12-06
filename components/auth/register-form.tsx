"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthButton } from "./auth-button";
import { SocialLogin } from "./social-login";
import { PasswordInput } from "./password-input";
import { PasswordStrengthBar } from "./password-strength-bar";
import { useAuth } from "@/hooks/use-auth";

export function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const passwordRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const certSlug = searchParams.get("cert") ?? undefined;

  const failValidation = (message: string, focus?: HTMLElement | null) => {
    setError(message);
    focus?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!acceptTerms) {
      setError("You must accept the terms and conditions");
      return;
    }

    if (password !== confirmPassword) {
      failValidation("Passwords don't match", passwordRef.current);
      return;
    }

    if (password.length < 8) {
      failValidation("Password must be at least 8 characters", passwordRef.current);
      return;
    }

    if (!/[A-Z]/.test(password)) {
      failValidation("Password must contain at least one uppercase letter", passwordRef.current);
      return;
    }

    if (!/[a-z]/.test(password)) {
      failValidation("Password must contain at least one lowercase letter", passwordRef.current);
      return;
    }

    if (!/[0-9]/.test(password)) {
      failValidation("Password must contain at least one number", passwordRef.current);
      return;
    }

    setIsLoading(true);

    const result = await register(name, email, password, certSlug);

    if (result.error) {
      setError(result.error);
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Create an account</CardTitle>
        <CardDescription>
          Start your journey to accounting certification
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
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
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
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
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              ref={passwordRef}
              id="password"
              name="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <PasswordStrengthBar password={password} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <div className="flex items-start space-x-3 rounded-lg border border-input bg-secondary/20 p-4">
            <input
              type="checkbox"
              id="terms"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              aria-label="I agree to the Terms and Conditions and Privacy Policy"
              className="mt-1 h-4 w-4 cursor-pointer accent-primary flex-shrink-0"
            />
            <div className="flex-1 space-y-2">
              <div className="text-sm font-medium leading-relaxed">
                <span>I agree to the </span>
                <Link href="/terms" className="text-primary font-semibold hover:underline">
                  Terms and Conditions
                </Link>
                <span> and </span>
                <Link href="/privacy" className="text-primary font-semibold hover:underline">
                  Privacy Policy
                </Link>
              </div>
              <p className="text-xs text-muted-foreground">
                By creating an account, you agree to our terms. We’ll keep your data secure and private.
              </p>
            </div>
          </div>

          <p role="alert" aria-live="polite" className="text-sm text-destructive empty:hidden">
            {error}
          </p>

          <AuthButton isLoading={isLoading} disabled={!acceptTerms}>
            Create account
          </AuthButton>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Log in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
