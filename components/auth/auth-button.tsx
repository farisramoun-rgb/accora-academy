"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface AuthButtonProps {
  children: React.ReactNode;
  isLoading?: boolean;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  disabled?: boolean;
}

export function AuthButton({ children, isLoading, type = "submit", onClick, disabled }: AuthButtonProps) {
  return (
    <Button type={type} className="w-full" disabled={isLoading || disabled} onClick={onClick}>
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Please wait…
        </>
      ) : (
        children
      )}
    </Button>
  );
}
