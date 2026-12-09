import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

/**
 * Neon serverless adapter so the same client runs on Node (local dev/scripts)
 * and on Cloudflare Workers, where Prisma's binary query engines cannot run.
 * DATABASE_URL should be the pooled Neon connection string in production.
 *
 * Concurrency guard: every query through the HTTP adapter is a separate `fetch` to Neon, and
 * the pooled endpoint rejects fetches in bursts when too many arrive at once (observed live:
 * a 20-request simultaneous burst lost 14 to fast 500s). A small module-level semaphore caps
 * in-flight Neon fetches per isolate so bursts queue briefly instead of failing — waiting
 * costs wall time but no Worker CPU. Installed before the adapter captures `fetch`.
 */
const MAX_CONCURRENT_NEON_FETCHES = 3;
let activeNeonFetches = 0;
const neonWaiters: Array<() => void> = [];

async function acquireNeonSlot(): Promise<void> {
  if (activeNeonFetches < MAX_CONCURRENT_NEON_FETCHES) {
    activeNeonFetches++;
    return;
  }
  // The woken waiter inherits the slot directly from `releaseNeonSlot` — it must NOT increment
  // again. The previous shape woke the waiter and then incremented here, so another caller could
  // take the freed slot in between: the counter drifted above the cap, bursts reached Neon, the
  // pooler rejected them, and the request fell into the long compute-retry path.
  await new Promise<void>((resolve) => neonWaiters.push(resolve));
}

function releaseNeonSlot(): void {
  const next = neonWaiters.shift();
  if (next) {
    // Transfer this slot to the next waiter; the count stays the same.
    next();
  } else {
    activeNeonFetches--;
  }
}

function isNeonUrl(input: RequestInfo | URL): boolean {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return url.includes(".neon.tech");
}

if (typeof globalThis.fetch === "function") {
  const originalFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!isNeonUrl(input)) return originalFetch(input, init);
    await acquireNeonSlot();
    try {
      const res = await originalFetch(input, init);
      // Hold the slot until the body is fully read: the Neon driver consumes the body after
      // fetch() resolves, so releasing at headers would under-count in-flight pooler use.
      const body = await res.text();
      return new Response(body, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      });
    } finally {
      releaseNeonSlot();
    }
  }) as typeof fetch;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createClient(): PrismaClient {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
