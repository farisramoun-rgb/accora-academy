import { NextResponse } from "next/server";

/**
 * Converts an uncaught route failure into a JSON 503 instead of letting it escape to the
 * Workers runtime, which answers with an opaque "1101 Worker threw exception" HTML page and no
 * diagnostics. The real error is logged for Cloudflare's log stream; the client only gets a
 * generic message plus `retry-after`, so no internal detail (connection strings, query text,
 * stack frames) is ever exposed.
 */
export function routeErrorResponse(error: unknown): NextResponse {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[route-error] ${detail}`);
  return NextResponse.json(
    { error: "Service temporarily unavailable" },
    { status: 503, headers: { "retry-after": "2" } }
  );
}
