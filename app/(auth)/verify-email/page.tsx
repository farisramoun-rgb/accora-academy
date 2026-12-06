"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    if (token) {
      fetch(`/api/auth/verify-email?token=${token}`)
        .then((res) => {
          setStatus(res.ok ? "success" : "error");
        })
        .catch(() => setStatus("error"));
    } else {
      setStatus("error");
    }
  }, [token]);

  return (
    <Card>
      <CardHeader className="text-center">
        {status === "loading" && (
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto" />
        )}
        {status === "success" && (
          <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
        )}
        {status === "error" && (
          <XCircle className="mx-auto h-12 w-12 text-destructive" />
        )}
        <CardTitle className="mt-4">
          {status === "loading" && "Verifying your email..."}
          {status === "success" && "Email verified!"}
          {status === "error" && "Verification failed"}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-center">
        {status === "success" && (
          <Button asChild>
            <Link href="/login">Continue to login</Link>
          </Button>
        )}
        {status === "error" && (
          <p className="text-sm text-muted-foreground">
            The verification link may have expired or is invalid.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
