/**
 * Opens a Paddle transaction in the Paddle.js overlay (keeps the user on-site; completion
 * redirects to Billing with ?success=true, where the webhook-provisioned plan is picked up).
 * Falls back to Paddle's hosted checkout URL when no client token is configured or the CDN
 * script can't load — the transaction is already created server-side either way.
 *
 * The client token comes from NEXT_PUBLIC_PADDLE_CLIENT_TOKEN (sandbox tokens start with
 * `test_`, which also makes Paddle.js use the sandbox environment automatically).
 */

interface PaddleCheckoutEvent {
  name?: string;
}

interface PaddleGlobal {
  Setup(options: { token: string; eventCallback?: (event: PaddleCheckoutEvent) => void }): void;
  Checkout: { open(options: { transactionId: string }): void };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

let paddleScriptPromise: Promise<boolean> | null = null;

function loadPaddleScript(): Promise<boolean> {
  if (paddleScriptPromise) return paddleScriptPromise;
  paddleScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/paddle.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return paddleScriptPromise;
}

export async function openPaddleCheckout(transactionId: string | undefined, checkoutUrl: string | null | undefined): Promise<void> {
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;

  const redirectToHosted = () => {
    if (checkoutUrl) window.location.href = checkoutUrl;
  };

  if (!token || !transactionId) {
    redirectToHosted();
    return;
  }

  const loaded = await loadPaddleScript();
  if (!loaded || !window.Paddle) {
    redirectToHosted();
    return;
  }

  window.Paddle.Setup({
    token,
    eventCallback: (event) => {
      if (event.name === "checkout.completed") {
        window.location.href = "/settings/billing?success=true";
      }
    },
  });
  window.Paddle.Checkout.open({ transactionId });
}
