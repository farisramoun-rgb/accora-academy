import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AiProviderError } from "@/lib/ai/provider";
import { malibu } from "@/lib/ai/malibu";

const MESSAGES = [{ role: "user" as const, content: "What is accrual accounting?" }];

function chatRequest(overrides: Partial<Parameters<typeof malibu.chat>[0]> = {}) {
  return {
    model: "glm-5.3-flash-uncensored",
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

describe("Malibu provider", () => {
  beforeEach(() => {
    process.env.MALIBU_API_KEY = "test-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.MALIBU_API_KEY;
  });

  test("returns content, usage and provider request id from a successful completion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "chatcmpl_1",
        model: "glm-5.3-flash-uncensored",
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

    const result = await malibu.chat(chatRequest());

    expect(result.content).toContain("Accrual accounting");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 9, totalTokens: 21 });
    expect(result.providerRequestId).toBe("chatcmpl_1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-key" });
  });

  test("never sends a model outside the free allowlist", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest({ model: "paid-model" })), "model_not_allowed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("classifies a missing key as auth without calling fetch", async () => {
    delete process.env.MALIBU_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "auth");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("classifies an invalid key as auth and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "invalid_api_key", message: "Invalid API key", type: "authentication_error" } }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "auth");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies the daily free limit as quota exhaustion and never retries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "free_limit_reached", message: "daily token limit reached" } }, 429),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "quota_exhausted");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies an unfunded-balance 402 as disabled and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "insufficient_balance", message: "no funded balance" } }, 402),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "disabled");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("does not retry a rate limit when the server asks for a long wait", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "rate_limited", message: "slow down" } }, 429, { "retry-after": "60" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "rate_limit");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("returns the requested model even when the gateway reports a backend variant id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "chatcmpl_2",
        model: "Solstice-AI/GLM-5.3-Flash-UNCENSORED-mlx-oQ4e-DFlash2",
        choices: [{ finish_reason: "stop", message: { content: "Assets equal liabilities plus equity." } }],
        usage: { prompt_tokens: 10, completion_tokens: 7, total_tokens: 17 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await malibu.chat(chatRequest());
    expect(result.model).toBe("glm-5.3-flash-uncensored");
  });

  test("classifies an empty completion as invalid_response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        model: "glm-5.3-flash-uncensored",
        choices: [{ finish_reason: "stop", message: { content: "" } }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(malibu.chat(chatRequest()), "invalid_response");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("streams content deltas via onToken and resolves with the full response", async () => {
    const sseLines = [
      `data: {"id":"chatcmpl_s","model":"glm-5.3-flash-uncensored","choices":[{"delta":{"content":"Assets "}}]}`,
      `data: {"choices":[{"delta":{"content":"equal liabilities + equity."}}]}`,
      `data: {"choices":[{"delta":{},"finish_reason":"stop"}]}`,
      `data: {"choices":[],"usage":{"prompt_tokens":10,"completion_tokens":7,"total_tokens":17}}`,
      `data: [DONE]`,
      ``,
    ];
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const line of sseLines) controller.enqueue(encoder.encode(line + "\n"));
        controller.close();
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const tokens: string[] = [];
    const result = await malibu.chatStream!(chatRequest(), { onToken: (t) => tokens.push(t) });

    expect(tokens.join("")).toBe("Assets equal liabilities + equity.");
    expect(result.content).toBe("Assets equal liabilities + equity.");
    expect(result.usage.totalTokens).toBe(17);
    expect(result.model).toBe("glm-5.3-flash-uncensored");
    expect(result.providerRequestId).toBe("chatcmpl_s");
  });

  test("accumulates streamed tool-call deltas", async () => {
    const sseLines = [
      `data: {"id":"chatcmpl_t","choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"web_","arguments":""}}]}}]}`,
      `data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"search","arguments":"{\\"query\\":\\"FASB update\\"}"}}]}}]}`,
      `data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}`,
      `data: [DONE]`,
      ``,
    ];
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const line of sseLines) controller.enqueue(encoder.encode(line + "\n"));
        controller.close();
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await malibu.chatStream!(chatRequest(), {});
    expect(result.toolCalls).toEqual([
      { id: "call_1", name: "web_search", arguments: '{"query":"FASB update"}' },
    ]);
  });
});
