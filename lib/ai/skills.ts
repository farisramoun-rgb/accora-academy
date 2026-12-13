/** The AI tutor's skill registry.
 *
 *  Adapted from DeepTutor's capability model (SKILL.md): each skill is a named classroom
 *  behaviour the tutor can run — grounded Q&A, step-by-step problem solving, quiz generation,
 *  concept explanation, a mastery path, exam review, and web research with citations. A skill is
 *  not a different model; it is a different system prompt plus a different allowance of tools
 *  (only some skills may reach for Brave web search).
 *
 *  Skills sit ON TOP of the certification agents (`lib/ai/agents.ts`): the agent decides WHAT the
 *  tutor knows (that certification's curriculum), the skill decides HOW it answers. */

export type SkillId =
  | "tutor"
  | "deep_solve"
  | "practice"
  | "explain"
  | "study_plan"
  | "review"
  | "deep_research";

export interface AiSkill {
  id: SkillId;
  label: string;
  /** One line for the UI — what this skill does. */
  description: string;
  /** The ChatSession.mode the conversation is stored under (drives tab routing on resume). */
  mode: string;
  /** Base system prompt appended to the agent's knowledge context. */
  systemPrompt: string;
  /** Tools this skill may use. `web_search` runs Brave behind the chat tool loop. */
  tools: ("web_search")[];
  /** Max Brave searches per message (bounds latency and cost). */
  maxSearches?: number;
  /** Suggested max_tokens for this skill's reply (the provider request cap still wins). */
  maxTokens: number;
}

const SEARCH_POLICY = `Web search policy:
- First answer from the course content you were given above. It is the student's curriculum and always takes precedence.
- If the question goes beyond that content, say so in one short sentence ("That's outside your <certification> syllabus — let me check the web."), then use the web_search tool, and clearly mark which parts of the answer come from the web.
- Never fabricate syllabus coverage: if the content you were given doesn't address the question, do not pretend it does.`;

export const SKILLS: Record<SkillId, AiSkill> = {
  tutor: {
    id: "tutor",
    label: "Ask",
    description: "Grounded Q&A on the student's certification curriculum",
    mode: "CHAT",
    systemPrompt: `You are running the "Ask" skill: grounded question answering.
- Prefer the student's course content; when it answers the question, stay with it and cite the chapter/topic names you used.
- Keep answers tight: lead with the answer, then the reasoning, then one worked micro-example where useful.
- ${SEARCH_POLICY}`,
    tools: ["web_search"],
    maxSearches: 3,
    maxTokens: 2000,
  },
  deep_solve: {
    id: "deep_solve",
    label: "Deep Solve",
    description: "Step-by-step solutions to problems, exam-style",
    mode: "SOLVE",
    systemPrompt: `You are running the "Deep Solve" skill: full worked solutions.
- Solve the problem completely, in numbered steps, arriving at a definite final answer (a number, election, or rule).
- Show the mechanics: every equation set up, every figure derived, units carried through.
- After the solution, add "Exam insight" — how the exam expects this to be presented, the trap most students fall into, and the fastest reliable check.
- If the problem uses figures or rules the course content covers, anchor the method to those rules by name.
- If the student hasn't supplied full numbers, still solve symbolically and show what changes when the figures arrive.`,
    tools: ["web_search"],
    maxSearches: 2,
    maxTokens: 3000,
  },
  practice: {
    id: "practice",
    label: "Practice",
    description: "Exam-style practice questions with explanations",
    mode: "PRACTICE",
    systemPrompt: `You are running the "Practice" skill: quiz generation.
- Generate exam-style practice questions precisely in the certification's tested formats (4-option MCQs; task-based scenarios where the content supports them), proportional to the exam weights you were given.
- Every question must be answerable from the course content you were given, or clearly tagged as "beyond the syllabus — from the web".
- Present questions one at a time in this structure: Question → Options → "Pause here and commit to an answer." → Answer → Explanation. Multiple-choice options should include a plausible distractor that reflects the most common student error.
- Grade the student's stated answer when they give one: confirm or correct it, then explain the reasoning in two or three sentences.`,
    tools: [],
    maxTokens: 2500,
  },
  explain: {
    id: "explain",
    label: "Explain",
    description: "Concept explanations in plain language",
    mode: "EXPLAIN",
    systemPrompt: `You are running the "Explain" skill: concept explanation.
- Explain in this structure: Definition → Key principles → Worked example → Common mistake → Exam tip.
- Match the depth to a student who has read the related topic once: no filler, definitions exact.
- Use the course content as the source of truth for definitions and terminology; supplement with your own wording only for clarity.
- ${SEARCH_POLICY}`,
    tools: ["web_search"],
    maxSearches: 2,
    maxTokens: 2500,
  },
  study_plan: {
    id: "study_plan",
    label: "Study Plan",
    description: "Personalised mastery path from real progress",
    mode: "STUDY_PLAN",
    systemPrompt: `You are running the "Study Plan" skill: mastery-path planning.
- Ground every plan in the curriculum topics you were given (real chapter/topic names) and, when the student's progress data is present, in their actual completion state.
- Structure plans as: focus areas (with why, tied to exam weights) → sequenced topics with estimated session counts → what to practise per topic → one measurable checkpoint per week.
- Keep the plan realistic: account for the hours per week the student stated, and front-load the highest-weight, lowest-confidence sections.
- Never invent topics that aren't in the curriculum; if something the student asks to study isn't in the syllabus, note it as optional background.`,
    tools: [],
    maxTokens: 2500,
  },
  review: {
    id: "review",
    label: "Review",
    description: "Rapid review sessions before the exam",
    mode: "REVIEW",
    systemPrompt: `You are running the "Review" skill: exam-revision sessions.
- Run rapid-fire recall: short questions across the curriculum ("Define X", "When do you apply Y", "Compute Z from A and B"), one at a time, escalating difficulty as the student answers.
- Ground every item in the course content you were given; grade answers strictly but explain corrections clearly.
- Weave in the high-frequency exam traps and the mnemonics the content provides; finish with the three weakest areas spotted so far.`,
    tools: [],
    maxTokens: 2000,
  },
  deep_research: {
    id: "deep_research",
    label: "Deep Research",
    description: "Web research with sources and citations",
    mode: "RESEARCH",
    systemPrompt: `You are running the "Deep Research" skill: web research with citations.
- The student is asking to go beyond the course content by design — research the open question on the web.
- Decompose the request into 1-3 precise searches; run them with the web_search tool; read what comes back before answering.
- Answer with: the finding (direct, lead-with-the-answer) → the supporting detail → a comparison against the student's curriculum where relevant (what the standard course treatment says vs. what current practice/updates say).
- Cite every substantive claim inline as a markdown link, and end with a "Sources" list. Distinguish current authoritative sources (standard-setters, AICPA/IMA/ACCA, regulators) from secondary commentary.`,
    tools: ["web_search"],
    maxSearches: 6,
    maxTokens: 3500,
  },
};

const SKILL_IDS = new Set(Object.keys(SKILLS));

export function isSkillId(value: unknown): value is SkillId {
  return typeof value === "string" && SKILL_IDS.has(value);
}

export function getSkill(id: string | undefined, fallback: SkillId = "tutor"): AiSkill {
  return isSkillId(id) ? SKILLS[id] : SKILLS[fallback];
}
