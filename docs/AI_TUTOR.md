# AI Tutor — Malibu (free pool, default) / Experiential Labs (Free plan)

The tutor is provider-neutral at the service boundary. **Malibu is the active provider**
(selected by `AI_PROVIDER`, defaulting to Malibu when `MALIBU_API_KEY` is set);
Experiential Labs remains implemented but dormant. Every AI feature (tutor chat, explain,
summarize, flashcards) is metered by the same application-side guards. The UI is the
existing Accora Tutor; nothing was restyled.

## Provider and free-plan limits

**Malibu (active by default when `MALIBU_API_KEY` is set):**

- Base URL: `https://api.malibu.tech/v1` (override with `MALIBU_API_BASE`)
- Endpoint: `POST /chat/completions`, OpenAI-compatible, `Authorization: Bearer …`
- Free model: `glm-5.3-flash-uncensored` (single-model allowlist; paid-credit models are
  never sent — the provider rejects any other model before calling)
- Free allowance: 1M tokens/day shared pool, reset daily; exhaustion classifies as
  `quota_exhausted` (student sees the standard free-allowance message). The pool is shared
  with other users, so transient 429s/latency are normal — existing retry/queue handles them.
- Vision: image parts are forwarded OpenAI-style; support on this model is unverified, so
  image failures surface as the standard bad-request message. Do not send PII or payment data.

**Experiential Labs (dormant unless `AI_PROVIDER=experiential`):**

- Base URL: `https://api.experientiallabs.ai/v1` (override with `EXPERIENTIAL_LABS_BASE_URL`)
- Endpoint: `POST /chat/completions`, OpenAI-compatible, `Authorization: Bearer …`
- Free chat models: `deepseek-v4.1-flash` (default) and `gpt-6-luna`
- `clef` is a decision endpoint, **not** a chat model
- Free-plan quotas (shared across free models): 10 requests/min, 250K tokens/min,
  1M tokens/day, reset 00:00 UTC
- Free plan stores request/response content by default and may use de-identified content for
  data licensing; ZDR/capture-off require a paid plan. Do not send PII, passwords, payment data,
  or under-18 data.

The application never calls a model outside the free allowlist, never upgrades the account,
never enables top-ups, and never falls back to a paid model.

**Account verification:** before chat completions are enabled, Experiential Labs may require a
payment method on file (a temporary $1 hold that is released, not charged). Until the owner
completes that step, `/chat/completions` returns 402 `card_required`; the tutor treats it as
`disabled`, answers with the friendly unavailable message and does not retry. Adding billing
details is an owner action — the application never does it and never changes the plan.

## Architecture

| File | Responsibility |
| --- | --- |
| `lib/ai/provider.ts` | Vendor-neutral request/response types, `AiProviderError`, safe copy, token estimate |
| `lib/ai/experiential-labs.ts` | Free-model allowlist, OpenAI-compatible client, timeout, exponential backoff, error classification |
| `lib/ai/malibu.ts` | Malibu free-pool provider (single free model allowlist, same client semantics) |
| `lib/ai/active-provider.ts` | Env-based provider selection (`AI_PROVIDER`) + free-model resolution |
| `lib/ai/usage-limits.ts` | Settings (DB + env), UTC day caps, atomic reservation, usage rows, model resolution |
| `lib/ai/rate-limit.ts` | In-process FIFO + cross-isolate DB lease, capped by `maxConcurrent` |
| `lib/ai/execute.ts` | One metered turn: settings → reserve → concurrency → call → record |
| `lib/ai/http.ts` | Student-safe error responses |
| `lib/ai/prompts.ts` | Exact tutor system prompt and feature prompts |
| `app/api/ai/tutor/route.ts` | Authenticated tutor route; `/api/ai/chat` re-exports it |
| `app/api/ai/usage/route.ts` | Student daily usage |
| `app/api/ai/{explain,summarize,flashcards}/route.ts` | Metered feature routes |
| `app/admin/ai-controls/page.tsx` | Admin form + usage/error dashboard |
| `app/api/admin/ai/{settings,usage}/route.ts` | ADMIN-only APIs, settings changes audit-logged |

Curriculum agents (`lib/ai/agents.ts`) and skills (`lib/ai/skills.ts`) are unchanged. The tutor
still builds: academy persona → certification curriculum → skill behaviour, and Brave web
search still runs through a provider-neutral tool loop.

## Database

Migration: `prisma/migrations/20261211000000_add_ai_tutor_limits/migration.sql` (additive,
idempotent).

- `AiUsage` — one row per request. Inserted as `PENDING` with the reserved tokens before the
  provider call, then updated to `SUCCESS` (actual usage) or `ERROR` (tokens released, request
  slot kept). Daily caps count these rows.
- `AiSetting` — singleton `id = "global"` with administrator limits. Missing row = env defaults.
- `AiConcurrencyLease` — best-effort cross-isolate slot; expired rows are ignored/cleaned lazily.

Apply to the test schema first, then production with owner confirmation:

```bash
# test (schema=landing_test in .env.test)
# The test schema was created with `db push`, so it has no migration baseline and
# `prisma migrate deploy` stops with P3005. Apply the additive SQL with the helper instead:
pnpm exec tsx scripts/apply-ai-migration-test.ts

# production
pnpm exec prisma migrate deploy
pnpm exec prisma generate
```

The Cloudflare deploy workflow does **not** run migrations; apply them before deploying code
that reads the new tables. If the tables already exist (for example after a manual apply), the
migration is still safe to record with `prisma migrate deploy` because every statement is
idempotent and the foreign-key guard is scoped to the current schema.

Check any environment without writing to it:

```bash
pnpm exec tsx scripts/check-ai-tables.ts .env.production
```

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `AI_PROVIDER` | `malibu` if `MALIBU_API_KEY` set, else `experiential` | `malibu` or `experiential`; deployment decision, never automatic per request |
| `MALIBU_API_KEY` | — | **Required for Malibu**, server-only. Never `NEXT_PUBLIC_*`. |
| `MALIBU_API_BASE` | `https://api.malibu.tech/v1` | Optional |
| `EXPERIENTIAL_LABS_API_KEY` | — | Required only when `AI_PROVIDER=experiential`; server-only. Never `NEXT_PUBLIC_*`. |
| `EXPERIENTIAL_LABS_BASE_URL` | `https://api.experientiallabs.ai/v1` | Optional |
| `AI_TUTOR_ENABLED` | `true` | Emergency switch fallback |
| `AI_MODEL` | `deepseek-v4.1-flash` | Must be a free chat model |
| `AI_FALLBACK_ENABLED` | `false` | Free fallback only |
| `AI_FALLBACK_MODEL` | `gpt-6-luna` | Must be a free chat model |
| `AI_PER_STUDENT_DAILY_REQUESTS` | `30` | UTC day |
| `AI_PER_STUDENT_DAILY_TOKENS` | `100000` | Reserved then settled |
| `AI_MAX_INPUT_TOKENS` | `4000` | Curriculum context is trimmed to fit |
| `AI_MAX_OUTPUT_TOKENS` | `1000` | Hard cap per reply |
| `AI_GLOBAL_DAILY_REQUESTS` | `500` | All students |
| `AI_GLOBAL_DAILY_TOKENS` | `900000` | Keep below provider's 1M/day |
| `AI_MAX_CONCURRENT` | `5` | Global queue depth |
| `AI_REQUEST_TIMEOUT_MS` | `45000` | Includes provider retries |

Admin values override the env defaults. `EXPERIENTIAL_LABS_API_KEY` is not exposed to the client
bundle and is read only inside `lib/ai/experiential-labs.ts`.

## Behaviour

- **Daily exhausted** → 429 `daily_limit`; friendly “free allowance reached” copy; retry credit
  resets at 00:00 UTC. The rest of Accora keeps working; no paid switch, no charge.
- **Plan allowance** (Free plan's existing message cap) is enforced first; the application caps
  apply on top.
- **Concurrency** → 429 `busy` with retry guidance after the queue wait.
- **Provider errors** → 429 `rate_limit`, 504 `timeout`, 502 `invalid_response`,
  503 `auth`/`model_not_allowed`/`disabled`/`unavailable`/`network`, 400 `bad_request`.
  A 402 `card_required` (account not verified for chat) is treated as `disabled`: never retried,
  never an invitation to top up or upgrade. Raw provider text is logged for admins but never
  returned to students.
- **Retries**: transport failures back off 400 ms → 800 ms (max 3 attempts, bounded by the
  request deadline). Daily-quota, auth, model, malformed-response and bad-request failures are
  never retried.
- **Fallback** (optional, off by default) retries transient failures on the other free model —
  never on quota errors.
- Failed calls keep their request slot but release their token reservation.
- Usage rows store counts, model, status, latency and provider error code/message; they never
  store conversation content.

## Admin workflow

`/admin/ai-controls` (ADMIN only, sidebar → Platform → AI Controls):

- Enable/disable the tutor (emergency stop)
- Select the approved free model; optionally enable the free fallback
- Set per-student/global request and token caps, input/output caps, concurrency and timeout
- View today's usage, the last 7 days, heaviest students and recent provider errors

Saving writes `AiSetting` and an `AI_SETTINGS_UPDATE` audit log entry.

## Privacy

The in-product notice (`/privacy`, “3. AI Processing”) discloses that the AI provider is
Experiential Labs, that the Free plan stores content and may use de-identified content under its
data-licensing program, that ZDR is unavailable on Free, and that students must not submit
sensitive personal data. Requests carry only the question, recent turns and course excerpts;
account identifiers are not attached.

## Testing

```bash
node scripts/check-experiential-labs.mjs   # requires EXPERIENTIAL_LABS_API_KEY
pnpm test
pnpm exec tsc --noEmit
pnpm run build:cf
```

Unit tests (`lib/ai/experiential-labs.test.ts`) mock `fetch` and cover success, invalid key,
model-not-allowed, rate limit, daily quota (no retry), timeout retry, 5xx, and malformed/empty
responses. Database tests (`lib/ai/usage-limits.test.ts`) cover the student caps, token release
on failure and concurrent reservation safety.

> **Test isolation caveat:** the Neon driver adapter used by `lib/prisma.ts` ignores the
> `?schema=landing_test` parameter in `.env.test`; `current_schema()` is still `public`. The
> database tests therefore create and delete isolated rows in whatever database `.env.test`
> points at. Point `.env.test` at a disposable Neon branch/database before running them against
> real data, and use `scripts/check-ai-tables.ts` to confirm no rows are left behind.

Manual checks: daily quota → friendly message and no paid call; concurrency → busy;
unauthorized request → 401; oversized input → 400; tampered `model` in the body is ignored
(selected server-side only).

## Rotating the key

Set `EXPERIENTIAL_LABS_API_KEY` in the deployment environment (Cloudflare dashboard or
`node scripts/deploy-secrets.mjs` from `.env.local`), redeploy/restart, then run
`node scripts/check-experiential-labs.mjs` and ask the tutor one question as a student.
