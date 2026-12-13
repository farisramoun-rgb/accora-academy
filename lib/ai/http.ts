/** Translate internal AI failures into student-safe HTTP responses. */

import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { AiProviderError, aiErrorMessage } from "@/lib/ai/provider";
import {
  AiBusyError,
  AiInputTooLongError,
  AiQuotaError,
} from "@/lib/ai/usage-limits";
import { AiTutorDisabledError } from "@/lib/ai/execute";

interface ErrorPayload {
  error: string;
  code: string;
  retryable: boolean;
  retryAfter?: number;
  retryAt?: string;
}

function secondsUntil(iso: string): number {
  return Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000));
}

export function aiErrorResponse(error: unknown): NextResponse<ErrorPayload> {
  const noStore = { "cache-control": "no-store" };

  if (error instanceof AiTutorDisabledError) {
    return NextResponse.json(
      { error: aiErrorMessage("disabled"), code: "disabled", retryable: false },
      { status: 503, headers: noStore },
    );
  }

  if (error instanceof AiQuotaError) {
    const retryAfter = secondsUntil(error.retryAt);
    return NextResponse.json(
      {
        error: aiErrorMessage("daily_limit"),
        code: "daily_limit",
        retryable: false,
        retryAfter,
        retryAt: error.retryAt,
      },
      { status: 429, headers: { ...noStore, "retry-after": String(retryAfter) } },
    );
  }

  if (error instanceof AiBusyError) {
    return NextResponse.json(
      { error: aiErrorMessage("busy"), code: "busy", retryable: true, retryAfter: 3 },
      { status: 429, headers: { ...noStore, "retry-after": "3" } },
    );
  }

  if (error instanceof AiInputTooLongError) {
    return NextResponse.json(
      { error: aiErrorMessage("input_too_long"), code: "input_too_long", retryable: false },
      { status: 400, headers: noStore },
    );
  }

  if (error instanceof AiProviderError) {
    switch (error.code) {
      case "quota_exhausted":
        return NextResponse.json(
          { error: aiErrorMessage("daily_limit"), code: "daily_limit", retryable: false },
          { status: 429, headers: noStore },
        );
      case "rate_limit":
        return NextResponse.json(
          {
            error: aiErrorMessage("rate_limit"),
            code: "rate_limit",
            retryable: true,
            retryAfter: error.retryAfterSeconds ?? 5,
          },
          {
            status: 429,
            headers: {
              ...noStore,
              "retry-after": String(error.retryAfterSeconds ?? 5),
            },
          },
        );
      case "timeout":
        return NextResponse.json(
          { error: aiErrorMessage("timeout"), code: "timeout", retryable: true },
          { status: 504, headers: noStore },
        );
      case "auth":
      case "model_not_allowed":
      case "disabled":
        logger.error("AI provider authentication/model/account error", error);
        return NextResponse.json(
          { error: aiErrorMessage(error.code), code: error.code, retryable: false },
          { status: 503, headers: noStore },
        );
      case "unavailable":
      case "network":
        return NextResponse.json(
          { error: aiErrorMessage(error.code), code: error.code, retryable: true },
          { status: 503, headers: noStore },
        );
      case "invalid_response":
        return NextResponse.json(
          { error: aiErrorMessage("invalid_response"), code: "invalid_response", retryable: true },
          { status: 502, headers: noStore },
        );
      case "bad_request":
        return NextResponse.json(
          { error: aiErrorMessage("bad_request"), code: "bad_request", retryable: false },
          { status: 400, headers: noStore },
        );
      default:
        logger.error("Unclassified AI provider error", error);
        return NextResponse.json(
          { error: aiErrorMessage("unknown"), code: "unknown", retryable: true },
          { status: 503, headers: noStore },
        );
    }
  }

  logger.error("Unexpected AI route failure", error);
  return NextResponse.json(
    { error: "Something went wrong while answering. Please try again.", code: "unknown", retryable: true },
    { status: 500, headers: noStore },
  );
}
