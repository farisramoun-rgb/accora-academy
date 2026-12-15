/**
 * Validators for LLM-generated CPA questions (MCQs + TBS cases). Generation prompts
 * already demand strict JSON shapes; these checks are the last gate before anything
 * is written to the question bank: structure, distinct options, substantive
 * explanations/model answers, and no option-letter references in explanations
 * (options are shuffled after generation, so letter references would rot).
 */

export interface GeneratedMcq {
  stem: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  problemType: "CONCEPTUAL" | "CALCULATION" | null;
}

export interface GeneratedTbs {
  title: string;
  scenario: string;
  tasks: Array<{ prompt: string; answer: string }>;
}

type Validation<T> = { ok: true; value: T } | { ok: false; issues: string[] };

/** Strips markdown bold/zero-width noise and collapses inline whitespace. */
export function cleanGeneratedText(s: string): string {
  return s
    .replace(/[​-‍﻿]/g, "")
    .replace(/\*\*/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseGeneratedMcq(raw: unknown): Validation<GeneratedMcq> {
  const issues: string[] = [];
  if (!isRecord(raw)) return { ok: false, issues: ["not a JSON object"] };

  const stem = typeof raw.stem === "string" ? cleanGeneratedText(raw.stem) : "";
  if (stem.length < 30) issues.push(`stem too short (${stem.length} chars)`);

  const rawOptions = Array.isArray(raw.options) ? raw.options : [];
  const options = rawOptions.map((o) => (typeof o === "string" ? cleanGeneratedText(o) : ""));
  if (options.length !== 4) issues.push(`expected 4 options, got ${options.length}`);
  if (options.some((o) => !o)) issues.push("an option is empty");
  const distinct = new Set(options.map((o) => o.toLowerCase()));
  if (distinct.size !== options.length && options.length === 4) issues.push("options are not distinct");

  const correctIndex = raw.correctIndex;
  if (typeof correctIndex !== "number" || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    issues.push("correctIndex must be an integer 0..3");
  }

  const explanation = typeof raw.explanation === "string" ? cleanGeneratedText(raw.explanation) : "";
  if (explanation.length < 60) issues.push(`explanation too short (${explanation.length} chars)`);
  if (/\b[A-E]\)|\boption\s+[A-E]\b|\bchoice\s+[A-E]\b/i.test(explanation)) {
    issues.push("explanation references option letters");
  }

  if (issues.length > 0) return { ok: false, issues };

  const difficultyRaw = typeof raw.difficulty === "string" ? raw.difficulty.toUpperCase() : "";
  const difficulty = difficultyRaw === "EASY" || difficultyRaw === "HARD" ? difficultyRaw : "MEDIUM";
  const problemType =
    raw.problemType === "CALCULATION" ? "CALCULATION" : raw.problemType === "CONCEPTUAL" ? "CONCEPTUAL" : null;

  return {
    ok: true,
    value: {
      stem,
      options,
      correctIndex: correctIndex as number,
      explanation,
      difficulty,
      problemType,
    },
  };
}

export function parseGeneratedTbs(raw: unknown): Validation<GeneratedTbs> {
  const issues: string[] = [];
  if (!isRecord(raw)) return { ok: false, issues: ["not a JSON object"] };

  const title = typeof raw.title === "string" ? cleanGeneratedText(raw.title) : "";
  if (title.length < 5) issues.push("title too short");

  const scenario = typeof raw.scenario === "string" ? cleanGeneratedText(raw.scenario) : "";
  if (scenario.length < 400) issues.push(`scenario too short (${scenario.length} chars)`);

  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  if (rawTasks.length < 3 || rawTasks.length > 5) issues.push(`expected 3-5 tasks, got ${rawTasks.length}`);
  const tasks: Array<{ prompt: string; answer: string }> = [];
  rawTasks.forEach((t, i) => {
    if (!isRecord(t)) {
      issues.push(`task ${i + 1} is not an object`);
      return;
    }
    const prompt = typeof t.prompt === "string" ? cleanGeneratedText(t.prompt) : "";
    const answer = typeof t.answer === "string" ? cleanGeneratedText(t.answer) : "";
    if (prompt.length < 25) issues.push(`task ${i + 1} prompt too short`);
    if (answer.length < 40) issues.push(`task ${i + 1} answer too short`);
    tasks.push({ prompt, answer });
  });

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, value: { title, scenario, tasks } };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 4)) >>> 0) / 4294967296;
  };
}

/** Deterministic per-question option shuffle (same scheme as the MCQ importers). */
export function shuffleGeneratedOptions(stem: string, options: string[]): { newOptions: string[]; order: number[] } {
  const rand = mulberry32(hashString(stem));
  const order = options.map((_, i) => i);
  for (let j = order.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [order[j], order[k]] = [order[k], order[j]];
  }
  return { newOptions: order.map((idx) => options[idx]), order };
}
