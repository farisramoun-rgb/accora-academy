/**
 * Picks the active AI provider from server-side env (`AI_PROVIDER`).
 *
 * - `AI_PROVIDER=gemini` → Google AI Studio free tier (`GEMINI_API_KEY`)
 * - `AI_PROVIDER=malibu` → Malibu free pool (`MALIBU_API_KEY`)
 * - `AI_PROVIDER=experiential` → Experiential Labs free plan
 * - unset → Malibu if its key is set, else Gemini if its key is set, else Experiential Labs
 *
 * Selection is an administrator/deployment decision made once per process from env;
 * it never falls back automatically at request time. `resolveAiModel` maps the
 * admin-configured model onto the active provider's free allowlist (falling back to
 * that provider's default free model), so a settings row written for another
 * provider can never send a paid or foreign model.
 */

import {
  experientialLabs,
  isFreeModel as isExperientialFreeModel,
  DEFAULT_FREE_MODEL as EXPERIENTIAL_DEFAULT_MODEL,
} from "@/lib/ai/experiential-labs";
import {
  malibu,
  isFreeModel as isMalibuFreeModel,
  DEFAULT_FREE_MODEL as MALIBU_DEFAULT_MODEL,
} from "@/lib/ai/malibu";
import {
  gemini,
  isFreeModel as isGeminiFreeModel,
  DEFAULT_FREE_MODEL as GEMINI_DEFAULT_MODEL,
} from "@/lib/ai/gemini";
import type { AiProvider } from "@/lib/ai/provider";

export type AiProviderName = "malibu" | "gemini" | "experiential";

export function getActiveProviderName(): AiProviderName {
  const selected = (process.env.AI_PROVIDER || "").trim().toLowerCase();
  if (selected === "malibu" || selected === "gemini" || selected === "experiential") return selected;
  if (process.env.MALIBU_API_KEY) return "malibu";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "experiential";
}

export function getActiveProvider(): AiProvider {
  const name = getActiveProviderName();
  if (name === "malibu") return malibu;
  if (name === "gemini") return gemini;
  return experientialLabs;
}

/** Map the configured model onto the active provider's free allowlist. */
export function resolveAiModel(requested: string): string {
  const name = getActiveProviderName();
  if (name === "malibu") return isMalibuFreeModel(requested) ? requested : MALIBU_DEFAULT_MODEL;
  if (name === "gemini") return isGeminiFreeModel(requested) ? requested : GEMINI_DEFAULT_MODEL;
  return isExperientialFreeModel(requested) ? requested : EXPERIENTIAL_DEFAULT_MODEL;
}
