import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Public Paddle configuration for the browser.
 *
 * Client-side tokens are designed to be published in frontend code (Paddle.js puts them in the
 * page); they only unlock checkout/price preview, never account management. Reading the token
 * here — instead of inlining NEXT_PUBLIC_* at build time — means it comes from the same Worker
 * variables as PADDLE_API_KEY and can be changed without a redeploy.
 *
 * The fallback is a sandbox-only token (prefix `test_`, harmless if published) so the sandbox
 * deployment keeps working even if the dashboard variable list is edited. It is never returned
 * when a live API key is configured: a live account must supply its own live client token.
 */
const SANDBOX_CLIENT_TOKEN_FALLBACK = "test_b5a24aa7980c26c40f98d98c364";

export async function GET() {
  const configured =
    process.env.PADDLE_CLIENT_TOKEN ?? process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? null;

  const apiKey = process.env.PADDLE_API_KEY ?? "";
  const sandbox = apiKey.includes("sdbx") || apiKey.startsWith("test_");
  const clientToken = configured ?? (sandbox ? SANDBOX_CLIENT_TOKEN_FALLBACK : null);

  return NextResponse.json(
    { clientToken },
    { headers: { "Cache-Control": "no-store" } }
  );
}
