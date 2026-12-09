import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";

/**
 * Neon serverless adapter so the same client runs on Node (local dev/scripts)
 * and on Cloudflare Workers, where Prisma's binary query engines cannot run.
 * DATABASE_URL should be the pooled Neon connection string in production.
 *
 * Concurrency guard: every query through the HTTP adapter is a separate `fetch` to Neon, and
 * the pooled endpoint rejects fetches in bursts when too many arrive at once. A small
 * module-level counter caps in-flight Neon fetches per isolate so bursts queue briefly instead of
 * failing — waiting costs wall time but no Worker CPU.
 *
 * The wait MUST NOT hand one request's promise to another. The previous implementation parked
 * waiters on a queue of `resolve` callbacks; when a waiting request ended (client abort), its
 * slot was either never released (the counter stayed at the cap and later requests hung until
 * Cloudflare returned 1101) or the resolver was invoked from a different request, which the
 * runtime rejects with "This promise was created by a request that has since ended". Polling a
 * plain counter is slightly less elegant but keeps every promise owned by the request that awaits
 * it. The counter is only held while a fetch is actually in flight and is released in `finally`.
 */
const MAX_CONCURRENT_NEON_FETCHES = 12;
/** Never wait longer than this for a slot. A leaked slot (an aborted request whose `finally`
 *  never ran) would otherwise park every later request in the isolate until Cloudflare returns
 *  1101. Past the deadline we let the fetch through: the database will queue it, which is far
 *  better than a request that never produces a response. */
const MAX_NEON_SLOT_WAIT_MS = 8_000;
let activeNeonFetches = 0;

async function acquireNeonSlot(): Promise<void> {
  const startedAt = Date.now();
  while (
    activeNeonFetches >= MAX_CONCURRENT_NEON_FETCHES &&
    Date.now() - startedAt < MAX_NEON_SLOT_WAIT_MS
  ) {
    // Jitter keeps queued requests from waking in lockstep and re-contending together.
    await new Promise<void>((resolve) => setTimeout(resolve, 5 + Math.random() * 10));
  }
  activeNeonFetches++;
}

function releaseNeonSlot(): void {
  if (activeNeonFetches > 0) activeNeonFetches--;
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

// `PrismaNeon` is Neon's WebSocket Pool adapter. By default every query goes over a long-lived
// WebSocket that lives in module scope and is shared by every request in the isolate; when one
// request ends while that socket is mid-flight, another request awaiting it fails with
// "This promise was created by a request that has since ended", which surfaced as 1101s under
// burst. Route ordinary queries over stateless HTTP fetch instead (the Pool's `connect()` path
// is still there for interactive `$transaction(async ...)`, and it is scoped to the request that
// opened it). This is also Neon's recommended configuration for Cloudflare Workers.
neonConfig.poolQueryViaFetch = true;

function createClient(): PrismaClient {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
