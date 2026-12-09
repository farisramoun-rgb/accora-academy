import { NextResponse } from "next/server";

/**
 * Converts an uncaught route failure into a JSON 503 instead of letting it escape to the
 * Workers runtime, which answers with an opaque "1101 Worker threw exception" HTML page and no
 * diagnostics. The detail is only attached when the caller passes `?__debug=1`; that switch is
 * a temporary diagnostic aid while we track down the burst-time failures on the hot data routes.
 */
export function routeErrorResponse(
  error: unknown,
  request?: { nextUrl?: { searchParams: URLSearchParams } }
): NextResponse {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[route-error] ${detail}`);
  const debug = request?.nextUrl?.searchParams.get("__debug") === "1";
  return NextResponse.json(
    { error: "Service temporarily unavailable", ...(debug ? { detail: detail.slice(0, 300) } : {}) },
    { status: 503, headers: { "retry-after": "2" } }
  );
}
