"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function CertificationStartCta({ slug, label = "Start learning" }: { slug: string; label?: string }) {
  const { isAuthenticated } = useAuth();

  return (
    <Button className="w-full rounded-full" asChild>
      <Link href={isAuthenticated ? `/study?cert=${slug}` : `/register?cert=${slug}`}>
        {label}
        <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
