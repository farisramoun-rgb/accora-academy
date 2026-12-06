import { PLANS, type PlanType } from "@/lib/plan-config";

/** Human labels for the plan limits that matter most on a pricing card — derived from the real
 *  `PLANS` config (the same source entitlement enforcement uses), so marketing copy and actual
 *  enforcement can never drift apart. Shared by the landing pricing cards and the comparison table. */

export function certAccessLabel(plan: PlanType): string {
  const { certAccess, topicPreviewLimit } = PLANS[plan];
  if (certAccess.type === "SECTION") {
    return topicPreviewLimit ? `1 section (${topicPreviewLimit} topics)` : "1 section";
  }
  if (certAccess.type === "FULL_CERT") {
    return certAccess.maxCertifications === 1 ? "1 full certification" : `${certAccess.maxCertifications} full certifications`;
  }
  return "All certifications";
}

export function languageLabel(plan: PlanType): string {
  return (PLANS[plan].languages as readonly string[]).includes("ar") ? "English + Arabic content" : "English content";
}

export function aiMessagesLabel(plan: PlanType): string {
  const { aiMessages } = PLANS[plan].limits;
  const window = PLANS[plan].aiMessagesWindow;
  return aiMessages === -1 ? "Unlimited AI tutor" : `${aiMessages} AI tutor messages / ${window}`;
}

export function mockExamsLabel(plan: PlanType): string {
  const n = PLANS[plan].mockExamAccessCount;
  const retakes = PLANS[plan].mockExamRetakes;
  const access = n === null ? "All mock exams" : `${n} mock exam${n === 1 ? "" : "s"}`;
  const retakeLabel = retakes === null ? "unlimited retakes" : retakes === 0 ? "no retakes" : `${retakes} retake${retakes === 1 ? "" : "s"}`;
  return `${access} · ${retakeLabel}`;
}

/** The four card highlights, in display order. */
export function planHighlights(plan: PlanType): string[] {
  return [certAccessLabel(plan), aiMessagesLabel(plan), mockExamsLabel(plan), languageLabel(plan)];
}
