"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loading } from "@/components/shared/loading";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Save,
  History,
  Eye,
  Check,
  Target,
  BookOpen,
  Sparkles,
  Calculator,
  TriangleAlert,
  Compass,
  ListChecks,
  Paperclip,
  Languages,
  ChevronRight,
  UserX,
  Trash2,
  Plus,
  Building2,
  ClipboardList,
  ListOrdered,
} from "lucide-react";
import { MediaAttachmentsEditor } from "@/components/admin/media-attachments-editor";
import { AttachmentsEditor } from "@/components/admin/attachments-editor";
import { LearningObjectivesEditor } from "@/components/admin/learning-objectives-editor";
import { ConceptSectionsEditor } from "@/components/admin/concept-sections-editor";
import { FrameworkEditor } from "@/components/admin/framework-editor";
import { WorkedExampleEditor } from "@/components/admin/worked-example-editor";
import { CommonMistakesEditor } from "@/components/admin/common-mistakes-editor";
import { ExamStrategyEditor } from "@/components/admin/exam-strategy-editor";
import { MostStudentsFailEditor } from "@/components/admin/most-students-fail-editor";
import { ScenarioApplicationEditor } from "@/components/admin/scenario-application-editor";
import { TbsPracticeEditor } from "@/components/admin/tbs-practice-editor";
import { ContentBlocksEditor } from "@/components/admin/block-editor";
import { VersionHistoryDialog } from "@/components/admin/version-history-dialog";
import { SectionHeader } from "@/components/study/section-header";
import {
  type TopicRichContent,
  type QuickCheckQuestion,
  type WeightLevel,
  type MediaAttachment,
  type LearningObjective,
  type ConceptSection,
  type Framework,
  type WorkedExample,
  type CommonMistake,
  type ExamStrategy,
  type FailurePoint,
  type ScenarioApplication,
  type TbsPractice,
  type FinalSummary,
  type ContentBlock,
  type TextItem,
  blockItemText,
} from "@/types/topic-content";

const WEIGHT_OPTIONS: WeightLevel[] = ["LOW", "MEDIUM", "HIGH"];

function emptyQuestion(): QuickCheckQuestion {
  return { question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" };
}
function emptyFramework(): Framework {
  return { mnemonic: "", mnemonicMeaning: "", steps: [], notes: "" };
}
function emptyWorkedExample(): WorkedExample {
  return { scenario: "", given: [], steps: [], conclusion: "", examInsight: "" };
}
function emptyExamStrategy(): ExamStrategy {
  return { triggers: [], trap: "", shortcut: "" };
}
function cleanTextItems(items?: TextItem[]): TextItem[] | undefined {
  const cleaned = (items ?? [])
    .map((it, i) => ({
      id: typeof it === "object" && it.id ? it.id : `item-${i}`,
      text: blockItemText(it).trim(),
    }))
    .filter((it) => it.text);
  return cleaned.length > 0 ? cleaned : undefined;
}
function cleanBlocks(blocks?: ContentBlock[]): ContentBlock[] | undefined {
  const cleaned = (blocks ?? [])
    .map((b, bi) => ({
      ...b,
      title: b.title?.trim() || undefined,
      text: b.text?.trim() || undefined,
      items: cleanTextItems(b.items),
      steps: b.steps
        ? b.steps
            .map((s, si) => ({ id: typeof s === "object" && s.id ? s.id : `step-${bi}-${si}`, text: blockItemText(s as TextItem).trim() }))
            .filter((s) => s.text)
        : undefined,
      columns: b.columns?.map((c) => c.trim()),
      rows: b.rows?.map((r) => r.map((c) => c.trim())),
    }))
    .filter(
      (b) =>
        b.text ||
        (b.items?.length ?? 0) > 0 ||
        (b.steps?.length ?? 0) > 0 ||
        (b.rows?.some((r) => r.some((c) => c.trim())) ?? false),
    );
  return cleaned.length > 0 ? cleaned : undefined;
}

interface TopicData {
  id: string;
  slug: string;
  title: string;
  content: string | null;
  isPublished: boolean;
  richContent: TopicRichContent | null;
  titleAr: string | null;
  contentAr: string | null;
  chapter: { id: string; slug: string; title: string; certification: { id: string; name: string }; book: { id: string; title: string } };
}

// Every topic follows the same fixed document-section structure, in the same order — nothing here is
// optional/addable per-topic; an empty section just means that topic hasn't been written yet.
export default function TopicEditPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params.id as string;

  const [topic, setTopic] = useState<TopicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  const [objectives, setObjectives] = useState<LearningObjective[]>([]);
  const [examWeight, setExamWeight] = useState<WeightLevel | "">("");
  const [learningTimeMinutes, setLearningTimeMinutes] = useState("");
  const [questionsRange, setQuestionsRange] = useState("");
  const [tbsChance, setTbsChance] = useState<WeightLevel | "">("");

  const [conceptSections, setConceptSections] = useState<ConceptSection[]>([]);

  const [framework, setFramework] = useState<Framework>(emptyFramework());
  const [workedExample, setWorkedExample] = useState<WorkedExample>(emptyWorkedExample());
  const [commonMistakes, setCommonMistakes] = useState<CommonMistake[]>([]);
  const [examStrategy, setExamStrategy] = useState<ExamStrategy>(emptyExamStrategy());
  const [mostStudentsFail, setMostStudentsFail] = useState<FailurePoint[]>([]);
  const [scenarioApplication, setScenarioApplication] = useState<ScenarioApplication>({});
  const [tbsPractice, setTbsPractice] = useState<TbsPractice>({ prompt: "", modelAnswer: "" });
  const [finalSummary, setFinalSummary] = useState<FinalSummary>({});
  const [quickCheck, setQuickCheck] = useState<QuickCheckQuestion[]>([]);
  const [media, setMedia] = useState<MediaAttachment[]>([]);

  const [titleAr, setTitleAr] = useState("");
  const [contentAr, setContentAr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/topics/${topicId}`);
      if (!res.ok) {
        setTopic(null);
        return;
      }
      const { data } = (await res.json()) as { data: TopicData };
      setTopic(data);
      setTitle(data.title ?? "");
      setContent(data.content ?? "");
      setIsPublished(!!data.isPublished);

      const rc = data.richContent;
      setObjectives(rc?.objectives && rc.objectives.length > 0 ? rc.objectives : [{ id: `objective-${Date.now()}`, text: "" }]);
      setExamWeight(rc?.examWeight ?? "");
      setLearningTimeMinutes(rc?.learningTimeMinutes ? String(rc.learningTimeMinutes) : "");
      setQuestionsRange(rc?.questionsRange ?? "");
      setTbsChance(rc?.tbsChance ?? "");
      setConceptSections(rc?.conceptSections && rc.conceptSections.length > 0 ? rc.conceptSections : [{ id: `concept-${Date.now()}` }]);
      setFramework(rc?.framework ?? emptyFramework());
      setWorkedExample(rc?.workedExample ?? emptyWorkedExample());
      setCommonMistakes(rc?.commonMistakes ?? []);
      setExamStrategy(rc?.examStrategy ?? emptyExamStrategy());
      setMostStudentsFail(rc?.mostStudentsFail ?? []);
      setScenarioApplication(rc?.scenarioApplication ?? {});
      setTbsPractice(rc?.tbsPractice ?? { prompt: "", modelAnswer: "" });
      setFinalSummary(rc?.finalSummary ?? {});
      setMedia(rc?.media ?? []);
      setQuickCheck(rc?.quickCheck && rc.quickCheck.length > 0 ? rc.quickCheck : [emptyQuestion(), emptyQuestion(), emptyQuestion()]);

      setTitleAr(data.titleAr ?? "");
      setContentAr(data.contentAr ?? "");
    } finally {
      setLoading(false);
    }
  }, [topicId]);

  useEffect(() => {
    // Deferred a microtask so `load`'s synchronous setLoading(true) prefix isn't called
    // directly within the effect body.
    Promise.resolve().then(() => {
      load();
    });
  }, [load]);

  function updateQuestion(index: number, patch: Partial<QuickCheckQuestion>) {
    setQuickCheck((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }
  function updateOption(qIndex: number, optIndex: number, value: string) {
    setQuickCheck((prev) =>
      prev.map((q, i) => (i === qIndex ? { ...q, options: q.options.map((o, j) => (j === optIndex ? value : o)) } : q))
    );
  }
  function addQuestion() {
    setQuickCheck((prev) => [...prev, emptyQuestion()]);
  }
  function removeQuestion(index: number) {
    setQuickCheck((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const cleanedObjectives = objectives
        .map((o) => ({ ...o, text: o.text.trim(), textAr: o.textAr?.trim() || undefined }))
        .filter((o) => o.text);

      const cleanedConceptSections = conceptSections
        .map((s) => ({
          ...s,
          title: s.title?.trim() || undefined,
          definition: s.definition?.trim() || undefined,
          plainLanguage: s.plainLanguage?.trim() || undefined,
          analogy: s.analogy?.trim() || undefined,
          body: s.body?.trim() || undefined,
          examInsight: s.examInsight?.trim() || undefined,
          titleAr: s.titleAr?.trim() || undefined,
          definitionAr: s.definitionAr?.trim() || undefined,
          plainLanguageAr: s.plainLanguageAr?.trim() || undefined,
          analogyAr: s.analogyAr?.trim() || undefined,
          bodyAr: s.bodyAr?.trim() || undefined,
          examInsightAr: s.examInsightAr?.trim() || undefined,
        }))
        .filter(
          (s) =>
            s.title || s.definition || s.plainLanguage || s.analogy || s.body || s.examInsight ||
            s.titleAr || s.definitionAr || s.plainLanguageAr || s.analogyAr || s.bodyAr || s.examInsightAr ||
            (s.parts?.length ?? 0) > 0
        );

      const cleanedFrameworkSteps = (framework.steps ?? []).filter((s) => s.text.trim());
      const cleanedFrameworkBlocks = cleanBlocks(framework.blocks);
      const hasFrameworkContent = !!(
        framework.mnemonic?.trim() ||
        cleanedFrameworkSteps.length > 0 ||
        framework.notes?.trim() ||
        cleanedFrameworkBlocks
      );

      const cleanedGiven = workedExample.given.map((g) => g.trim()).filter(Boolean);
      const cleanedSteps = workedExample.steps
        .filter((s) => s.text.trim())
        .map((s) => ({ ...s, text: s.text.trim(), reasoning: s.reasoning?.trim() || undefined, blocks: cleanBlocks(s.blocks) }));
      const hasWorkedExampleContent = !!(workedExample.conclusion.trim() || cleanedSteps.length > 0 || cleanedGiven.length > 0);

      const cleanedMistakes = commonMistakes.filter((m) => m.mistake.trim() && m.correction.trim());

      const cleanedTriggers = examStrategy.triggers
        .filter((t) => t.trigger.trim() && t.action.trim())
        .map((t) => ({ ...t, trigger: t.trigger.trim(), action: t.action.trim(), answer: t.answer?.trim() || undefined }));
      const cleanedShortcutGroups = (examStrategy.shortcuts ?? [])
        .map((g) => ({ ...g, title: g.title?.trim() || undefined, items: cleanTextItems(g.items) }))
        .filter((g) => g.title || g.items);
      const cleanedMemoryAids = cleanTextItems(examStrategy.memoryAids);
      const cleanedComputationShortcuts = cleanTextItems(examStrategy.computationShortcuts);
      const cleanedManagerialInterpretation = cleanTextItems(examStrategy.managerialInterpretation);
      const cleanedEliminationStrategy = cleanTextItems(examStrategy.eliminationStrategy);
      const cleanedTimeManagement = cleanTextItems(examStrategy.timeManagement);
      const cleanedFailReasons = cleanTextItems(examStrategy.failReasons);
      const hasExamStrategyContent = !!(
        cleanedTriggers.length > 0 ||
        examStrategy.trap?.trim() ||
        examStrategy.shortcut?.trim() ||
        cleanedShortcutGroups.length > 0 ||
        cleanedMemoryAids ||
        cleanedComputationShortcuts ||
        cleanedManagerialInterpretation ||
        cleanedEliminationStrategy ||
        cleanedTimeManagement ||
        cleanedFailReasons
      );

      const cleanedScenarioBlocks = cleanBlocks(scenarioApplication.blocks);
      const cleanedScenarioApplication: ScenarioApplication | undefined =
        scenarioApplication.scenario?.trim() || cleanedScenarioBlocks || scenarioApplication.insight?.trim()
          ? {
              scenario: scenarioApplication.scenario?.trim() || undefined,
              blocks: cleanedScenarioBlocks,
              insight: scenarioApplication.insight?.trim() || undefined,
            }
          : undefined;
      const cleanedTbsPractice: TbsPractice | undefined =
        tbsPractice.prompt.trim() || tbsPractice.modelAnswer.trim()
          ? { prompt: tbsPractice.prompt.trim(), modelAnswer: tbsPractice.modelAnswer.trim() }
          : undefined;
      const cleanedFinalSummary: FinalSummary | undefined = cleanBlocks(finalSummary.blocks)
        ? { blocks: cleanBlocks(finalSummary.blocks) }
        : undefined;

      const cleanedFailurePoints = mostStudentsFail
        .map((p) => ({
          ...p,
          insight: p.insight.trim(),
          wrongExample: p.wrongExample.trim(),
          rightExample: p.rightExample.trim(),
          insightAr: p.insightAr?.trim() || undefined,
          wrongExampleAr: p.wrongExampleAr?.trim() || undefined,
          rightExampleAr: p.rightExampleAr?.trim() || undefined,
        }))
        .filter((p) => p.insight && p.wrongExample && p.rightExample);

      const richContent: TopicRichContent = {
        objectives: cleanedObjectives.length > 0 ? cleanedObjectives : undefined,
        examWeight: examWeight || undefined,
        learningTimeMinutes: learningTimeMinutes ? Number(learningTimeMinutes) : undefined,
        questionsRange: questionsRange || undefined,
        tbsChance: tbsChance || undefined,
        conceptSections: cleanedConceptSections.length > 0 ? cleanedConceptSections : undefined,
        framework: hasFrameworkContent
          ? {
              mnemonic: framework.mnemonic?.trim() || undefined,
              mnemonicMeaning: framework.mnemonicMeaning?.trim() || undefined,
              steps: cleanedFrameworkSteps,
              notes: framework.notes?.trim() || undefined,
              blocks: cleanedFrameworkBlocks,
            }
          : undefined,
        media,
        quickCheck: quickCheck.filter((q) => q.question.trim() && q.options.every((o) => o.trim())),
        workedExample: hasWorkedExampleContent
          ? {
              scenario: workedExample.scenario?.trim() || undefined,
              given: cleanedGiven,
              steps: cleanedSteps,
              conclusion: workedExample.conclusion.trim(),
              examInsight: workedExample.examInsight?.trim() || undefined,
            }
          : undefined,
        commonMistakes: cleanedMistakes.length > 0 ? cleanedMistakes : undefined,
        examStrategy: hasExamStrategyContent
          ? {
              frequency: examStrategy.frequency || undefined,
              triggers: cleanedTriggers,
              trap: examStrategy.trap?.trim() || undefined,
              shortcut: examStrategy.shortcut?.trim() || undefined,
              shortcuts: cleanedShortcutGroups.length > 0 ? cleanedShortcutGroups : undefined,
              memoryAids: cleanedMemoryAids,
              computationShortcuts: cleanedComputationShortcuts,
              managerialInterpretation: cleanedManagerialInterpretation,
              eliminationStrategy: cleanedEliminationStrategy,
              timeManagement: cleanedTimeManagement,
              failReasons: cleanedFailReasons,
            }
          : undefined,
        mostStudentsFail: cleanedFailurePoints.length > 0 ? cleanedFailurePoints : undefined,
        scenarioApplication: cleanedScenarioApplication,
        tbsPractice: cleanedTbsPractice,
        finalSummary: cleanedFinalSummary,
      };

      const res = await fetch(`/api/admin/topics/${topicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content,
          isPublished,
          richContent,
          titleAr,
          contentAr,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error ?? "Could not save this topic.");
        return;
      }
      toast.success("Topic saved");
      load();
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;
  if (!topic) return <div className="p-6">Topic not found</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <nav className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Link href="/admin/topics" className="hover:text-foreground">
              Topics
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={`/admin/topics?chapterId=${topic.chapter.id}`} className="hover:text-foreground">
              {topic.chapter.certification.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={`/admin/topics?chapterId=${topic.chapter.id}`} className="hover:text-foreground">
              {topic.chapter.book.title}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={`/admin/topics?chapterId=${topic.chapter.id}`} className="hover:text-foreground">
              {topic.chapter.title}
            </Link>
          </nav>
          <h1 className="mt-1 truncate text-2xl font-bold">{title || "Untitled Topic"}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" onClick={() => router.push("/admin/topics")}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <Button variant="outline" asChild>
            <a href={`/study/${topic.chapter.slug}/${topic.slug}`} target="_blank" rel="noreferrer">
              <Eye className="h-4 w-4" />
              Preview
            </a>
          </Button>
          <Button variant="outline" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4" />
            History
          </Button>
          <Button onClick={handleSave} disabled={saving || !title.trim()}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="content">Description</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Short intro paragraph shown under the title..."
              rows={3}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
            Published
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <SectionHeader icon={Target} label="Learning Objectives" iconClassName="text-primary" chipClassName="bg-primary/10" />
          <LearningObjectivesEditor objectives={objectives} onChange={setObjectives} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Exam Weight</Label>
              <Select value={examWeight} onValueChange={(v) => setExamWeight((v as WeightLevel) ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {WEIGHT_OPTIONS.map((w) => (
                    <SelectItem key={w} value={w}>
                      {w.charAt(0) + w.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>TBS Chance</Label>
              <Select value={tbsChance} onValueChange={(v) => setTbsChance((v as WeightLevel) ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {WEIGHT_OPTIONS.map((w) => (
                    <SelectItem key={w} value={w}>
                      {w.charAt(0) + w.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Learning Time (min)</Label>
              <Input type="number" value={learningTimeMinutes} onChange={(e) => setLearningTimeMinutes(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Questions Range</Label>
              <Input placeholder="e.g. 3-5" value={questionsRange} onChange={(e) => setQuestionsRange(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader icon={BookOpen} label="Concept Explanation" iconClassName="text-primary" chipClassName="bg-primary/10" />
          <p className="text-xs text-muted-foreground">
            Covers more than one concept? Add another section below instead of cramming both into one.
          </p>
          <ConceptSectionsEditor sections={conceptSections} onChange={setConceptSections} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={Sparkles}
            label="Logic / Framework"
            iconClassName="text-amber-600 dark:text-amber-400"
            chipClassName="bg-amber-100 dark:bg-amber-950/40"
          />
          <FrameworkEditor value={framework} onChange={setFramework} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={Calculator}
            label="Worked Example"
            iconClassName="text-teal-600 dark:text-teal-400"
            chipClassName="bg-teal-100 dark:bg-teal-950/40"
          />
          <WorkedExampleEditor value={workedExample} onChange={setWorkedExample} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={TriangleAlert}
            label="Common Mistakes"
            iconClassName="text-orange-600 dark:text-orange-400"
            chipClassName="bg-orange-100 dark:bg-orange-950/40"
          />
          <CommonMistakesEditor mistakes={commonMistakes} onChange={setCommonMistakes} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={Compass}
            label="Exam Strategy & Tips"
            iconClassName="text-violet-600 dark:text-violet-400"
            chipClassName="bg-violet-100 dark:bg-violet-950/40"
          />
          <ExamStrategyEditor value={examStrategy} onChange={setExamStrategy} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={UserX}
            label="Most Students Fail"
            iconClassName="text-red-600 dark:text-red-400"
            chipClassName="bg-red-100 dark:bg-red-950/40"
          />
          <MostStudentsFailEditor points={mostStudentsFail} onChange={setMostStudentsFail} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={ListChecks}
            label="Quick Check"
            iconClassName="text-indigo-600 dark:text-indigo-400"
            chipClassName="bg-indigo-100 dark:bg-indigo-950/40"
          />
          {quickCheck.map((q, qIndex) => (
            <div key={qIndex} className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <p className="text-xs font-medium text-muted-foreground">Question {qIndex + 1}</p>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => removeQuestion(qIndex)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <Input
                placeholder="Question text"
                value={q.question}
                onChange={(e) => updateQuestion(qIndex, { question: e.target.value })}
              />
              {q.options.map((opt, optIndex) => (
                <div key={optIndex} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateQuestion(qIndex, { correctIndex: optIndex })}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs data-[correct=true]:border-emerald-500 data-[correct=true]:bg-emerald-500 data-[correct=true]:text-white"
                    data-correct={q.correctIndex === optIndex}
                    title="Mark as correct answer"
                  >
                    {q.correctIndex === optIndex ? <Check className="h-3.5 w-3.5" /> : optIndex + 1}
                  </button>
                  <Input
                    placeholder={`Option ${optIndex + 1}`}
                    value={opt}
                    onChange={(e) => updateOption(qIndex, optIndex, e.target.value)}
                  />
                </div>
              ))}
              <Textarea
                placeholder="Explanation (shown after answering)"
                value={q.explanation}
                onChange={(e) => updateQuestion(qIndex, { explanation: e.target.value })}
                rows={2}
              />
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
            <Plus className="h-4 w-4" />
            Add Question
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={Building2}
            label="Scenario-Based Application"
            iconClassName="text-sky-600 dark:text-sky-400"
            chipClassName="bg-sky-100 dark:bg-sky-950/40"
          />
          <ScenarioApplicationEditor value={scenarioApplication} onChange={setScenarioApplication} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={ClipboardList}
            label="TBS Practice"
            iconClassName="text-rose-600 dark:text-rose-400"
            chipClassName="bg-rose-100 dark:bg-rose-950/40"
          />
          <TbsPracticeEditor value={tbsPractice} onChange={setTbsPractice} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <SectionHeader
            icon={ListOrdered}
            label="Final Summary"
            iconClassName="text-amber-600 dark:text-amber-400"
            chipClassName="bg-amber-100 dark:bg-amber-950/40"
          />
          <ContentBlocksEditor
            blocks={finalSummary.blocks ?? []}
            onChange={(blocks) => setFinalSummary({ blocks })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <Label>Media Attachments</Label>
          <MediaAttachmentsEditor media={media} onChange={setMedia} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Paperclip className="h-4 w-4" />
            Resources (Slides, Worked Examples, Reference Cards)
          </div>
          <AttachmentsEditor topicId={topic.id} allowedKinds={["SLIDES", "WORKED_EXAMPLE", "REFERENCE_CARD"]} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Languages className="h-4 w-4" />
            Arabic Translation
          </div>
          <p className="text-xs text-muted-foreground">
            Available to Elite and Unlimited plan students. Leave blank to show English content only.
            Learning Objectives&apos; and Concept Explanation&apos;s Arabic fields live inside each
            item/section above.
          </p>
          <div className="space-y-1.5">
            <Label>Title (Arabic)</Label>
            <Input dir="rtl" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Description (Arabic)</Label>
            <Textarea dir="rtl" value={contentAr} onChange={(e) => setContentAr(e.target.value)} rows={3} />
          </div>
        </CardContent>
      </Card>

      <VersionHistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} topicId={topic.id} onRestored={load} />
    </div>
  );
}
