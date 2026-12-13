/**
 * Small global AI concurrency queue.
 *
 * Two layers, because a Cloudflare Worker isolate cannot see other isolates:
 *   - an in-process FIFO cap (cheap, exact within one isolate);
 *   - a best-effort `AiConcurrencyLease` row so separate isolates also respect the same cap.
 *
 * The lease is deliberately best-effort: if the lease table is unavailable, the request still
 * runs behind the in-process queue rather than taking the whole tutor down. Leases expire, so a
 * crashed isolate cannot block the tutor indefinitely.
 */

import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { AiSettings } from "@/lib/ai/usage-limits";
import { AiBusyError } from "@/lib/ai/usage-limits";

interface QueueState {
  active: number;
  waiters: Array<() => void>;
}

const globalForQueue = globalThis as unknown as { aiQueue?: QueueState };
const state: QueueState = globalForQueue.aiQueue ?? { active: 0, waiters: [] };
globalForQueue.aiQueue = state;

const LOCAL_WAIT_MS = 20_000;
const LEASE_WAIT_MS = 8_000;
const LEASE_POLL_MS = 300;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function acquireLocal(maxConcurrent: number): Promise<void> {
  if (state.active < maxConcurrent) {
    state.active += 1;
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const waiter = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      const index = state.waiters.indexOf(waiter);
      if (index >= 0) state.waiters.splice(index, 1);
      reject(new AiBusyError());
    }, LOCAL_WAIT_MS);
    state.waiters.push(waiter);
  });
}

function releaseLocal(): void {
  // Hand the slot straight to the next waiter; only decrement when nobody is waiting.
  const next = state.waiters.shift();
  if (next) next();
  else state.active = Math.max(0, state.active - 1);
}

type LeaseOutcome =
  | { status: "acquired"; token: string }
  | { status: "saturated" }
  | { status: "unavailable" };

/** Try to take a cross-isolate slot. `saturated` is a real global cap (the caller should answer
 *  with the friendly "busy" message), while `unavailable` means the lease table itself could not
 *  be reached and the in-process queue is the only guard left. */
async function acquireLease(settings: AiSettings): Promise<LeaseOutcome> {
  const deadline = Date.now() + LEASE_WAIT_MS;
  let sawContention = false;
  while (Date.now() < deadline) {
    try {
      const acquired = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT hashtext('ai-concurrency-lease') AS lock
          FROM (SELECT pg_advisory_xact_lock(hashtext('ai-concurrency-lease'))) AS acquired`;
        const now = new Date();
        await tx.aiConcurrencyLease.deleteMany({ where: { expiresAt: { lt: now } } });
        const active = await tx.aiConcurrencyLease.count({ where: { expiresAt: { gte: now } } });
        if (active >= settings.maxConcurrent) return null;

        const token = crypto.randomUUID();
        await tx.aiConcurrencyLease.create({
          data: {
            token,
            expiresAt: new Date(now.getTime() + settings.requestTimeoutMs + 30_000),
          },
        });
        return token;
      });
      if (acquired) return { status: "acquired", token: acquired };
      sawContention = true;
    } catch (error) {
      // Lease enforcement is a cross-isolate safety net, not a reason to fail a student's turn.
      logger.warn("AI concurrency lease unavailable; proceeding with in-process queue only", {
        detail: error instanceof Error ? error.message : String(error),
      });
      return { status: "unavailable" };
    }
    await sleep(LEASE_POLL_MS);
  }
  return sawContention ? { status: "saturated" } : { status: "unavailable" };
}

async function releaseLease(token: string): Promise<void> {
  try {
    await prisma.aiConcurrencyLease.deleteMany({ where: { token } });
  } catch (error) {
    logger.warn("Failed to release AI concurrency lease", {
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Run `fn` while holding one global AI slot. Always releases both layers, including on throw. */
export async function withConcurrencySlot<T>(
  settings: AiSettings,
  fn: () => Promise<T>,
): Promise<T> {
  await acquireLocal(settings.maxConcurrent);
  let leaseToken: string | null = null;
  try {
    const outcome = await acquireLease(settings);
    if (outcome.status === "saturated") {
      // The cross-isolate cap is full and did not free up in time. Answering "busy" is truthful
      // and keeps the free-plan allowance from being spent on requests we cannot serve promptly.
      throw new AiBusyError();
    }
    leaseToken = outcome.status === "acquired" ? outcome.token : null;
    return await fn();
  } finally {
    if (leaseToken) await releaseLease(leaseToken);
    releaseLocal();
  }
}
