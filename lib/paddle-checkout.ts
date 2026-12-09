/**
 * Paddle.js (v2) checkout helpers.
 *
 * Two Paddle.js generations exist and they are not compatible: the legacy
 * `cdn.paddle.com/paddle/paddle.js` with `Paddle.Setup()` belongs to Paddle Classic. Paddle
 * Billing (what this app uses) requires `cdn.paddle.com/paddle/v2/paddle.js` and
 * `Paddle.Initialize({ token })`. The old code loaded v1 and called `Setup`, so the overlay never
 * opened and the hosted-link fallback landed on a page with no Paddle.js — "no checkout page".
 *
 * The client-side token comes from the server at request time (/api/paddle/config) rather than
 * being inlined at build time, so it follows the Worker variables like every other Paddle value.
 * Sandbox tokens (`test_...`) also switch Paddle.js to the sandbox environment.
 */

interface PaddleCheckoutEvent {
  name?: string;
}

interface PaddleGlobal {
  Environment?: { set(environment: "sandbox" | "production"): void };
  Initialize(options: {
    token: string;
    // Paddle Retain: the SIGNED-IN customer's Paddle customer ID (`ctm_...`) — never our
    // internal user ID or the customer's email. Omit entirely when unknown (guest checkout).
    pwCustomer?: { id: string };
    eventCallback?: (event: PaddleCheckoutEvent) => void;
  }): void;
  Checkout: { open(options: { transactionId: string }): void };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

export type PaddleReadiness = "ready" | "no-token" | "failed";

const PADDLE_SCRIPT_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";

let scriptPromise: Promise<boolean> | null = null;
let readinessPromise: Promise<PaddleReadiness> | null = null;
let clientToken: string | null | undefined;
let initialized = false;

async function fetchClientToken(): Promise<string | null> {
  if (clientToken !== undefined) return clientToken;
  try {
    const res = await fetch("/api/paddle/config", { cache: "no-store" });
    if (!res.ok) {
      clientToken = null;
      return null;
    }
    const data = (await res.json()) as { clientToken?: string | null };
    clientToken = data.clientToken ?? null;
  } catch {
    clientToken = null;
  }
  return clientToken;
}

function loadPaddleScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Paddle) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = PADDLE_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      // Let a later attempt retry a transient CDN failure.
      scriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

async function initializePaddle(paddleCustomerId?: string): Promise<PaddleReadiness> {
  const token = await fetchClientToken();
  if (!token) return "no-token";

  const loaded = await loadPaddleScript();
  if (!loaded || !window.Paddle) return "failed";

  if (initialized) return "ready";

  try {
    if (token.startsWith("test_")) window.Paddle.Environment?.set("sandbox");
    window.Paddle.Initialize({
      token,
      ...(paddleCustomerId ? { pwCustomer: { id: paddleCustomerId } } : {}),
      eventCallback: (event) => {
        if (event.name === "checkout.completed") {
          window.location.href = "/settings/billing?success=true";
        }
      },
    });
    initialized = true;
    return "ready";
  } catch {
    return "failed";
  }
}

/** Loads Paddle.js and calls `Initialize` once per page. Safe to call from several components.
 *  `paddleCustomerId` (the signed-in user's `ctm_...`) is only honoured on the FIRST call that
 *  actually initializes — Paddle.js cannot be re-initialized with a different customer. */
export function ensurePaddle(paddleCustomerId?: string): Promise<PaddleReadiness> {
  if (!readinessPromise) {
    readinessPromise = initializePaddle(paddleCustomerId);
    void readinessPromise.then((result) => {
      // Don't pin a failed attempt: a later click may succeed after the CDN recovers.
      if (result !== "ready") readinessPromise = null;
    });
  }
  return readinessPromise;
}

/**
 * Opens the Paddle overlay for an already-created transaction.
 * Falls back to the hosted checkout link (which now has Paddle.js on /pricing and auto-opens)
 * when the overlay can't load. Throws an actionable error when there's no client token at all —
 * silently redirecting to a link that also can't open would look like nothing happened.
 */
export async function openPaddleCheckout(
  transactionId: string | undefined,
  checkoutUrl: string | null | undefined,
  paddleCustomerId?: string
): Promise<"overlay" | "redirected"> {
  const redirectToHosted = (): "redirected" => {
    if (!checkoutUrl) {
      throw new Error("Checkout link is missing. Please reload the page and try again.");
    }
    window.location.href = checkoutUrl;
    return "redirected";
  };

  if (!transactionId) return redirectToHosted();

  const readiness = await ensurePaddle(paddleCustomerId);
  if (readiness === "no-token") {
    throw new Error(
      "Checkout isn't configured yet (missing Paddle client token). Please contact support."
    );
  }
  if (readiness === "failed" || !window.Paddle) return redirectToHosted();

  try {
    window.Paddle.Checkout.open({ transactionId });
    return "overlay";
  } catch {
    return redirectToHosted();
  }
}
