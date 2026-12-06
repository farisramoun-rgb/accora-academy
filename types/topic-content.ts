export type WeightLevel = "LOW" | "MEDIUM" | "HIGH";

export interface QuickCheckQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface FrameworkStep {
  id: string;
  text: string;
}

/** The "Logic / Framework" section — visual/structural study tools (mnemonics, step-by-step
 *  processes, decision trees, summary tables) rather than narrative explanation. `notes` is
 *  markdown (via the same MarkdownEditor/remark-gfm pipeline used elsewhere), which already
 *  supports GFM tables and fenced code blocks — enough to cover decision trees, ASCII diagrams,
 *  and summary tables without a bespoke widget for each. */
export interface Framework {
  mnemonic?: string;
  /** What each letter/part of the mnemonic stands for. */
  mnemonicMeaning?: string;
  steps: FrameworkStep[];
  notes?: string;
}

export interface WorkedExampleStep {
  id: string;
  text: string;
  /** "We do this because..." — optional, shown under the step when present. */
  reasoning?: string;
}

export interface WorkedExample {
  /** Optional short scenario/character setup shown above the Given box. */
  scenario?: string;
  given: string[];
  steps: WorkedExampleStep[];
  conclusion: string;
  /** The trap or key takeaway called out at the end of the example. */
  examInsight?: string;
}

export interface CommonMistake {
  id: string;
  mistake: string;
  correction: string;
  why?: string;
}

export interface ExamStrategyTrigger {
  id: string;
  /** "If you see..." */
  trigger: string;
  /** "...think" */
  action: string;
}

export interface ExamStrategy {
  frequency?: WeightLevel;
  triggers: ExamStrategyTrigger[];
  /** A specific trap to watch for on the exam. */
  trap?: string;
  /** A time-saving shortcut. */
  shortcut?: string;
}

export type MediaType = "IMAGE" | "VIDEO" | "PDF";

export interface MediaAttachment {
  id: string;
  type: MediaType;
  url: string;
  label: string;
}

/** One sub-topic within Concept Explanation. A topic can cover more than one distinct concept
 *  (e.g. two related rules), each getting its own full Definition/Plain Language/Analogy/Body/
 *  Exam Insight set rather than cramming multiple ideas into one block. Arabic fields are
 *  embedded per-section (not a separate parallel structure) so a translation always stays
 *  attached to the exact section it belongs to, even as sections are added/reordered/removed. */
export interface ConceptSection {
  id: string;
  title?: string;
  definition?: string;
  plainLanguage?: string;
  analogy?: string;
  body?: string;
  examInsight?: string;
  titleAr?: string;
  definitionAr?: string;
  plainLanguageAr?: string;
  analogyAr?: string;
  bodyAr?: string;
  examInsightAr?: string;
  /** Interactive simulator (raw JSON — validated via lib/simulation/spec before rendering). */
  simulator?: unknown;
  simulatorAr?: unknown;
}

/** One "by the end of this topic, you will be able to..." statement. A topic can list several —
 *  Arabic is embedded per-item (same convention as ConceptSection) so a translation stays
 *  attached to the exact objective it belongs to as items are added/reordered/removed. */
export interface LearningObjective {
  id: string;
  text: string;
  textAr?: string;
}

/** A specific way students commonly fail on this topic — distinct from Common Mistakes (a
 *  factual mistake + correction): this is a framing/approach failure, shown as a numbered
 *  Q1/Q2/... insight with a wrong-phrasing example and a right-phrasing example side by side.
 *  Arabic is embedded per-item, same convention as ConceptSection/LearningObjective. */
export interface FailurePoint {
  id: string;
  /** The coaching insight, e.g. "Focus on WHAT to measure instead of WHY we measure it". */
  insight: string;
  wrongExample: string;
  rightExample: string;
  insightAr?: string;
  wrongExampleAr?: string;
  rightExampleAr?: string;
}

export interface TopicRichContent {
  objectives?: LearningObjective[];
  examWeight?: WeightLevel;
  learningTimeMinutes?: number;
  questionsRange?: string;
  tbsChance?: WeightLevel;
  conceptSections?: ConceptSection[];
  framework?: Framework;
  media?: MediaAttachment[];
  quickCheck?: QuickCheckQuestion[];
  workedExample?: WorkedExample;
  commonMistakes?: CommonMistake[];
  examStrategy?: ExamStrategy;
  mostStudentsFail?: FailurePoint[];
}

/** Downloadable study-material resources, distinct from inline `media` above.
 *  SLIDES/WORKED_EXAMPLE attach to a topic; FORMULA_SHEET attaches to a chapter;
 *  REFERENCE_CARD can attach to either. */
export type AttachmentKind = "SLIDES" | "FORMULA_SHEET" | "WORKED_EXAMPLE" | "REFERENCE_CARD";

export interface AttachmentRecord {
  id: string;
  kind: AttachmentKind;
  label: string;
  url: string;
  order: number;
  topicId?: string | null;
  chapterId?: string | null;
}

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, string> = {
  SLIDES: "Slides",
  FORMULA_SHEET: "Formula Sheet",
  WORKED_EXAMPLE: "Worked Example",
  REFERENCE_CARD: "Reference Card",
};
