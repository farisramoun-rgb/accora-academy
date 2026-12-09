# Performance playbook

How this app stays fast on the free tiers (Cloudflare Workers + Neon), and what to check
before adding new read paths. Measured values are from production in December 2026.

## Hard budgets (free tier)

| Budget | Limit | Consequence when exceeded |
| --- | --- | --- |
| Worker CPU per request | 10 ms | 1102 / slow renders |
| Subrequests per invocation | 50 | 1101 (unhandled exception) — the usual culprit |
| Static asset revalidation | — | `max-age=0` forces ~20 revalidations per navigation |

**Count subrequests before shipping a route.** Every Prisma query through the Neon HTTP
adapter is one `fetch` subrequest. Deep `include:` trees are the trap: the adapter runs them
as one query per parent row per relation (the overview tree measured **23.6 s** and 100+
queries). Use flat `findMany` + `select`, join in JS. Rule of thumb: keep hot routes under
~25 fetches cold.

## Caching (`lib/server-cache.ts`)

Two layers, both TTL-based:

1. Per-isolate Map (sync, keeps `Date` objects).
2. A **named** Cache API namespace (`caches.open("accora-server-cache")` — per colo, JSON;
   survives isolate churn, and most requests land on a fresh isolate at low traffic, so
   layer 1 alone rarely hits twice).

Layer-2 writes are awaited, never fire-and-forget: a detached put can be cancelled once the
response is sent, which left the namespace empty. Do **not** use `caches.default` here — that is
the zone's public CDN cache, and synthetic key URLs are not stored there (if they were, per-user
payloads would be fetchable at the key URL). Keys are synthetic `http://cache.local/...` URLs,
never fetched; this mirrors OpenNext's own regional cache.

**Never memoise or share a `Promise` across requests.** The Workers runtime cannot settle a
promise whose creating request has ended; the next request awaiting it throws
`This promise was created by a request that has since ended, so it can never settle` — which
surfaced in production as 1101s on every authed route under burst. Two places did this: the
`caches.open()` handle was stored as a promise (now resolved first, then the `Cache` instance is
stored) and `withServerCache` had a cross-request single-flight map (removed; the Map caches
settled values only, and the Neon semaphore bounds duplicate computes). Cache values, not
in-flight work.

`withServerCache(key, ttlMs, compute)` checks both layers and retries the compute after 350 ms
and again after 1500 ms on failure (Neon fetch failures arrive in short bursts; failures are
never cached). Keys are per-user for user payloads. TTLs: entitlement 15 s, dashboard/progress/
notifications/exams-summary/activity 30 s, revocation 30 s, accessible topics & curriculum trees
60 s, overview payload 20 s.

Invalidation: write paths call `invalidateServerCache(prefix)` (study writes, quick-check,
check-in, exam submit, entitlement changes). Cross-isolate Cache-API entries written by other
isolates simply expire within their TTL — accepted staleness windows are the TTLs above.

## Data access rules

- **Neon transport (`lib/prisma.ts`).** `PrismaNeon` is the WebSocket Pool adapter, so set
  `neonConfig.poolQueryViaFetch = true`: ordinary queries then go over stateless HTTP `fetch`.
  The default module-level WebSocket is shared by every request in the isolate, so one request
  could await I/O owned by another that had ended — the same "promise was created by a request
  that has since ended" failure, surfacing as 1101s under burst. Interactive
  `$transaction(async …)` still opens a request-scoped socket, which is why this project keeps
  `PrismaNeon` rather than switching to `PrismaNeonHTTP`. Every Neon `fetch` passes through a
  per-isolate counter capped at **12** in-flight queries (roughly one request's fan-out, so a
  request does not queue against itself); waiters poll the counter with jitter — never a queue
  of shared `resolve` callbacks — and stop waiting after 8 s, so a leaked slot cannot park later
  requests until Cloudflare answers 1101.
- **Batch once, compute in memory.** `/api/progress` loads ~13 shared datasets and derives all
  sections (`compute*` functions in `services/`). Never call one service from another merely
  to reuse its result — that was the original 3× fan-out (insights re-ran six services).
- **Parallelize independent queries** with `Promise.all`, but cap fan-out: ~40 concurrent Neon
  HTTP queries saturates the pooler and fails in bursts. Sequential stages on the critical
  path cost ~170 ms each (Morocco → us-east-1) plus a ~2 s first-query wake after idle.
- **Select only needed columns.** Full topic rows carry `content`/`richContent` text blobs;
  selecting them for catalogue lists cost 16 s vs 4.5 s.
- **Indexes** live in `scripts/sql/performance-indexes.sql` (idempotent, applied directly to
  Neon) and are mirrored as `@@index` in `prisma/schema.prisma`. Never `prisma migrate dev` /
  `db push` in this project — schema changes are raw SQL only.

## Static delivery

Only Inter (the default theme's family) is preloaded. The other five theme families and Playfair —
used only by the dark/midnight marketing treatment — ship their CSS but load on first use, so the
landing page no longer preloads ten woff2 files for fonts a light-theme visitor never renders.
Images are served unoptimised from the assets binding (see `next.config.ts`), so keep the sources
small: `logo.png` is a CSS mask served on every page and was 1.3 MB at 1024²; it is now ~27 KB at
512², and the icon mark is ~2 KB at 128².

## Known structural costs (accepted)

- Neon project is in **us-east-1**; each query RTT from Morocco is ~170 ms and batches
  partially serialize at the pooler. An EU-region Neon project would cut this to ~40 ms but
  requires a data migration.
- Neon free scale-to-zero: first query after ~5 min idle pays a ~2 s wake-up. Do not ping to
  keep it awake — that burns the free compute-hours quota.
- Per-isolate caches fragment across isolates by design; the Cache API layer covers the colo.

## Measured production values (Dec 2026, final build `bb8cc09`)

- Burst (48 concurrent requests per route, 6 rounds × 8): **0 failures** on
  `/api/plans`, `/api/study`, `/api/dashboard`, `/api/progress`, `/api/entitlements`,
  `/api/study/overview`. Typical p50 ~220–280 ms (authed, warm colo cache); p95 ~1.3 s;
  worst cold burst `/api/study` p95 ~3.9 s. The earlier 1101s under the same probe were the
  cross-request promise sharing fixed by `83825f1` / `dbb8a80` / `f362cf5`.
- Cold recompute (35 s gaps, past the 30 s TTL): `/api/dashboard` ~1.2–1.9 s,
  `/api/progress` ~1.6–3.5 s (includes Neon wake-up when the database has scaled to zero).
- `/api/plans` is public with the `pricing:active` payload cached 60 s; `/api/study` cold
  ≈1.5–2.4 s, warm ≈0.3 s.
- Requests alternate between the MRS and CDG colos, so per-colo Cache API entries only help
  half the time; a global (KV) tier for the shared catalogue/plans payloads remains optional
  future work, not implemented.

## Before adding a new hot route

1. Count its cold subrequests (queries × relation levels). Keep ≤ ~25, never ≥ 50.
2. Reuse an existing loader/compute if the data overlaps (`loadDashboard`, progress computes).
3. Cache it with `withServerCache` (per-user key, 15–60 s) and invalidate on writes.
4. Measure locally with `tsx --env-file=.env.local`, then in production signed in.
   Unauthenticated timings prove nothing about the authenticated path.
