import { afterEach, describe, expect, test } from "vitest";
import { experientialLabs } from "@/lib/ai/experiential-labs";
import { malibu } from "@/lib/ai/malibu";
import { getActiveProvider, getActiveProviderName, resolveAiModel } from "@/lib/ai/active-provider";

const KEYS = ["AI_PROVIDER", "MALIBU_API_KEY", "GEMINI_API_KEY", "EXPERIENTIAL_LABS_API_KEY"];

afterEach(() => {
  for (const key of KEYS) delete process.env[key];
});

describe("active provider selection", () => {
  test("AI_PROVIDER=malibu selects Malibu even without other keys", () => {
    process.env.AI_PROVIDER = "malibu";
    expect(getActiveProviderName()).toBe("malibu");
    expect(getActiveProvider()).toBe(malibu);
  });

  test("AI_PROVIDER=experiential selects Experiential Labs even when a Malibu key exists", () => {
    process.env.AI_PROVIDER = "experiential";
    process.env.MALIBU_API_KEY = "test-key";
    expect(getActiveProvider()).toBe(experientialLabs);
  });

  test("unset AI_PROVIDER falls back to Malibu only when its key is present", () => {
    process.env.MALIBU_API_KEY = "test-key";
    expect(getActiveProvider()).toBe(malibu);
    delete process.env.MALIBU_API_KEY;
    expect(getActiveProvider()).toBe(experientialLabs);
  });

  test("AI_PROVIDER=gemini selects Gemini; unset falls back to Gemini when only its key exists", async () => {
    const { gemini } = await import("@/lib/ai/gemini");
    process.env.AI_PROVIDER = "gemini";
    expect(getActiveProvider()).toBe(gemini);
    expect(resolveAiModel("deepseek-v4.1-flash")).toBe("gemini-3.5-flash-lite");
    expect(resolveAiModel("gemini-3.5-flash-lite")).toBe("gemini-3.5-flash-lite");

    delete process.env.AI_PROVIDER;
    process.env.GEMINI_API_KEY = "test-key";
    expect(getActiveProvider()).toBe(gemini);
  });

  test("resolveAiModel maps foreign and paid models onto the active free default", () => {
    process.env.AI_PROVIDER = "malibu";
    expect(resolveAiModel("glm-5.3-flash-uncensored")).toBe("glm-5.3-flash-uncensored");
    expect(resolveAiModel("deepseek-v4.1-flash")).toBe("glm-5.3-flash-uncensored");
    expect(resolveAiModel("some-paid-model")).toBe("glm-5.3-flash-uncensored");

    process.env.AI_PROVIDER = "experiential";
    expect(resolveAiModel("gpt-6-luna")).toBe("gpt-6-luna");
    expect(resolveAiModel("glm-5.3-flash-uncensored")).toBe("deepseek-v4.1-flash");
  });
});
