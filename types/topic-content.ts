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

/** One block of structured study content (frameworks, worked-example steps, scenario
 *  applications). Imported CMA content uses this block model; older topics may still use
 *  the legacy `steps`/`notes` fields on Framework instead. */
export type ContentBlockKind = "text" | "notes" | "bulletList" | "steps" | "table";

export interface ContentBlockItem {
  id?: string;
  text: string;
  /** Nesting depth for bullet lists: 0 = top level, 1 = sub-bullet, … */
  level?: number;
}

export interface ContentBlock {
  id: string;
  kind: ContentBlockKind | string;
  title?: string;
  text?: string;
  items?: Array<ContentBlockItem | string>;
  steps?: Array<FrameworkStep | string>;
  columns?: string[];
  rows?: string[][];
}

export type TextItem = ContentBlockItem | string;

export function blockItemText(item: TextItem): string {
  return typeof item === "string" ? item : item.text;
}

/** True when a block carries any visible content (text, list items, steps, or table cells). */
export function contentBlockHasContent(block: ContentBlock): boolean {
  if (block.text?.trim()) return true;
  if ((block.items ?? []).some((item) => blockItemText(item).trim())) return true;
  if ((block.steps ?? []).some((step) => blockItemText(step as TextItem).trim())) return true;
  if ((block.rows ?? []).some((row) => row.some((cell) => String(cell ?? "").trim()))) return true;
  return false;
}

/** True when a Logic / Framework section has anything to show. Empty framework objects
 *  (imported topics whose framework block(s) hold no text) must not render an empty
 *  bordered box on the study page. */
export function frameworkHasContent(framework: Framework | undefined | null): boolean {
  if (!framework) return false;
  if (framework.mnemonic?.trim()) return true;
  if (framework.notes?.trim()) return true;
  if ((framework.steps ?? []).some((step) => step.text?.trim())) return true;
  return (framework.blocks ?? []).some(contentBlockHasContent);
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
  /** Legacy step list (older topics). Newer imported topics carry `blocks` instead. */
  steps?: FrameworkStep[];
  notes?: string;
  blocks?: ContentBlock[];
}

export interface WorkedExampleStep {
  id: string;
  text: string;
  /** "We do this because..." — optional, shown under the step when present. */
  reasoning?: string;
  /** Structured blocks (lists/tables) that make up the step body (imported topics). */
  blocks?: ContentBlock[];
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
  /** The exact answer the trigger points to (imported topics). */
  answer?: string;
}

export interface ExamStrategyShortcutGroup {
  id?: string;
  title?: string;
  items?: TextItem[];
}

export interface ExamStrategy {
  frequency?: WeightLevel;
  triggers: ExamStrategyTrigger[];
  /** A specific trap to watch for on the exam. */
  trap?: string;
  /** A time-saving shortcut (legacy single string). */
  shortcut?: string;
  /** Grouped shortcuts (imported topics). */
  shortcuts?: ExamStrategyShortcutGroup[];
  memoryAids?: TextItem[];
  computationShortcuts?: TextItem[];
  managerialInterpretation?: TextItem[];
  eliminationStrategy?: TextItem[];
  timeManagement?: TextItem[];
  failReasons?: TextItem[];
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
/** One ordered part of a concept section in the imported block model. */
export interface ConceptPart {
  id: string;
  kind: "definition" | "body" | "example" | "examInsight" | "analogy" | "plainLanguage" | "rule" | "memoryAid" | string;
  /** Sub-heading from the document, shown above the part (cards use it as their label). */
  title?: string;
  text: string;
  /** Tables/lists that belong to this part (imported documents with structured data). */
  blocks?: ContentBlock[];
}

export interface ConceptSection {
  id: string;
  title?: string;
  /** Ordered definition/body/example/insight parts (imported topics). */
  parts?: ConceptPart[];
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

export interface TbsPractice {
  prompt: string;
  modelAnswer: string;
}

export interface ScenarioApplication {
  scenario?: string;
  blocks?: ContentBlock[];
  insight?: string;
}

/** The closing summary table of a document topic (Concept | Key Point | Formula | Exam Trap). */
export interface FinalSummary {
  blocks?: ContentBlock[];
}

export interface TopicRichContent {
  objectives?: LearningObjective[];
  examWeight?: WeightLevel;
  learningTimeMinutes?: number;
  difficulty?: string;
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
  tbsPractice?: TbsPractice;
  scenarioApplication?: ScenarioApplication;
  finalSummary?: FinalSummary;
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
