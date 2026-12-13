import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { gemini } from "@/lib/ai/gemini";

const MESSAGES = [{ role: "user" as const, content: "What is accrual accounting?" }];

function chatRequest(overrides: Partial<Parameters<typeof gemini.chat>[0]> = {}) {
  return {
    model: "gemini-3.5-flash-lite",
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

describe("Gemini provider", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
  });

  test("returns content and usage from a successful completion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "chatcmpl_1",
        model: "gemini-3.5-flash-lite",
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

    const result = await gemini.chat(chatRequest());

    expect(result.content).toContain("Accrual accounting");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 9, totalTokens: 21 });
    expect(result.model).toBe("gemini-3.5-flash-lite");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-key" });
  });

  test("never sends a model outside the free allowlist", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(gemini.chat(chatRequest({ model: "gemini-2.5-pro" })), "model_not_allowed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("classifies an invalid key as auth and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "invalid_api_key", message: "bad key" } }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(gemini.chat(chatRequest()), "auth");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("classifies a quota 429 as quota exhaustion after the free fallback also exhausts", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(
          jsonResponse({ error: { code: "RESOURCE_EXHAUSTED", message: "quota exceeded" } }, 429),
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expectProviderError(gemini.chat(chatRequest()), "quota_exhausted");
    // Primary model, then one retry on the secondary free model.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("falls back to the secondary free model when the primary quota is exhausted", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "RESOURCE_EXHAUSTED", message: "quota exceeded" } }, 429),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          id: "chatcmpl_fb",
          model: "gemini-3.1-flash-lite-preview",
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

    const result = await gemini.chat(chatRequest());

    expect(result.content).toContain("Accrual accounting");
    expect(result.model).toBe("gemini-3.1-flash-lite-preview");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string);
    expect(secondBody.model).toBe("gemini-3.1-flash-lite-preview");
  });

  test("streams content deltas via onToken", async () => {
    const sseLines = [
      `data: {"id":"chatcmpl_s","model":"gemini-3.5-flash-lite","choices":[{"delta":{"content":"Assets "}}]}`,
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
    const result = await gemini.chatStream!(chatRequest(), { onToken: (t) => tokens.push(t) });

    expect(tokens.join("")).toBe("Assets equal liabilities + equity.");
    expect(result.content).toBe("Assets equal liabilities + equity.");
    expect(result.model).toBe("gemini-3.5-flash-lite");
  });
});
