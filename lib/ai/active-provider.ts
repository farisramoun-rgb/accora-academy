/**
 * Picks the active AI provider from server-side env (`AI_PROVIDER`).
 *
 * - `AI_PROVIDER=malibu` → Malibu free pool (default when `MALIBU_API_KEY` is set)
 * - `AI_PROVIDER=experiential` → Experiential Labs free plan
 * - unset → Malibu if its key is present, otherwise Experiential Labs
 *
 * Selection is an administrator/deployment decision made once per process from env;
 * it never falls back automatically at request time. `resolveAiModel` maps the
 * admin-configured model onto the active provider's free allowlist (falling back to
 * that provider's default free model), so a settings row written for the other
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
import type { AiProvider } from "@/lib/ai/provider";

export type AiProviderName = "malibu" | "experiential";

export function getActiveProviderName(): AiProviderName {
  const selected = (process.env.AI_PROVIDER || "").trim().toLowerCase();
  if (selected === "malibu" || selected === "experiential") return selected;
  return process.env.MALIBU_API_KEY ? "malibu" : "experiential";
}

export function getActiveProvider(): AiProvider {
  return getActiveProviderName() === "malibu" ? malibu : experientialLabs;
}

/** Map the configured model onto the active provider's free allowlist. */
export function resolveAiModel(requested: string): string {
  if (getActiveProviderName() === "malibu") {
    return isMalibuFreeModel(requested) ? requested : MALIBU_DEFAULT_MODEL;
  }
  return isExperientialFreeModel(requested) ? requested : EXPERIENTIAL_DEFAULT_MODEL;
}
