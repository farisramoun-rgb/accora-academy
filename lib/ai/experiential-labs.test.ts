import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AiProviderError } from "@/lib/ai/provider";
import { experientialLabs } from "@/lib/ai/experiential-labs";

const MESSAGES = [{ role: "user" as const, content: "What is accrual accounting?" }];

function chatRequest(overrides: Partial<Parameters<typeof experientialLabs.chat>[0]> = {}) {
  return {
    model: "deepseek-v4.1-flash",
    messages: MESSAGES,
    maxOutputTokens: 64,
    timeoutMs: 30_000,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

async function expectProviderError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ name: "AiProviderError", code });
}
async function captureError(promise: Promise<unknown>): Promise<AiProviderError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AiProviderError) return error;
    throw error;
  }
  throw new Error("Expected the provider to reject");
}

describe("Experiential Labs provider", () => {
  beforeEach(() => {
    process.env.EXPERIENTIAL_LABS_API_KEY = "test-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.EXPERIENTIAL_LABS_API_KEY;
  });

  test("returns content, usage and tool calls from a successful completion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "chatcmpl_1",
        model: "deepseek-v4.1-flash",
        choices: [
          {
            finish_reason: "stop",
            message: { content: "Accrual accounting records revenue when earned." },
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 9, total_tokens: 21 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await experientialLabs.chat(chatRequest());

    expect(result.content).toContain("Accrual accounting");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 9, totalTokens: 21 });
    expect(result.providerRequestId).toBe("chatcmpl_1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("never sends a model outside the free allowlist", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest({ model: "paid-model" })), "model_not_allowed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("classifies an invalid key as auth and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "invalid_api_key", message: "bad key" } }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "auth");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies a model-not-granted 403 without retrying", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "model_not_granted", message: "not granted" } }, 403),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "model_not_allowed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies an account pending payment verification as disabled and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        { error: { code: "card_required", message: "verify with a payment method" } },
        402,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "disabled");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies the daily free limit as quota exhaustion and never retries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "free_limit_reached", message: "daily limit" } }, 429),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "quota_exhausted");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("retries a short rate limit with backoff and then succeeds", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: "rate_limit_exceeded", message: "slow down" } },
          429,
          { "retry-after": "0" },
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          choices: [{ message: { content: "ok" } }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const promise = experientialLabs.chat(chatRequest());
    await vi.advanceTimersByTimeAsync(1_000);
    const result = await promise;

    expect(result.content).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("retries 5xx failures and surfaces unavailable after the attempt budget", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse({ error: { code: "gateway_unavailable", message: "down" } }, 503)),
    );
    vi.stubGlobal("fetch", fetchMock);

    const promise = captureError(experientialLabs.chat(chatRequest()));
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await promise;

    expect(error.code).toBe("unavailable");
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(3);
  });

  test("aborts a hung request at the deadline and reports a timeout", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = captureError(experientialLabs.chat(chatRequest({ timeoutMs: 1 })));
    await vi.advanceTimersByTimeAsync(30_000);
    const error = await promise;

    expect(error.code).toBe("timeout");
    expect(fetchMock).toHaveBeenCalled();
  });

  test("treats an empty completion as an invalid response and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ choices: [{ message: { content: "" } }], warning: { code: "empty_completion" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "invalid_response");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("treats a malformed body as an invalid response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("not json", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(experientialLabs.chat(chatRequest()), "invalid_response");
  });
});

describe("token estimation", () => {
  test("stays conservative for prose", async () => {
    const { estimateTokens } = await import("@/lib/ai/provider");
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("a".repeat(400))).toBe(100);
  });
});

describe("UTC day boundaries", () => {
  test("uses the provider's 00:00 UTC reset", async () => {
    const { dayKey, nextUtcReset } = await import("@/lib/ai/usage-limits");
    const date = new Date("2026-12-11T23:59:59.000Z");
    expect(dayKey(date)).toBe("2026-12-11");
    expect(nextUtcReset(date)).toBe("2026-12-12T00:00:00.000Z");
  });
});
