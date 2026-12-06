"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { ExamHeader } from "@/components/exams/exam-header";
import { QuestionCard } from "@/components/exams/question-card";
import { AnswerOption } from "@/components/exams/answer-option";
import { Navigation } from "@/components/exams/navigation";
import { SubmitDialog } from "@/components/exams/submit-dialog";
import { Timer } from "@/components/exams/timer";
import { Loading } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface TutorFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  explanation?: string | null;
  distractorRationale?: string[] | null;
}

export default function ExamPage() {
  const params = useParams();
  const router = useRouter();
  const examId = params.examId as string;
  const [exam, setExam] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Record<string, TutorFeedback>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const questionStartRef = useRef<number>(Date.now());

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch(`/api/exams/${examId}`);
        const data = await res.json();
        // Revisiting a completed exam (e.g. the browser Back button after finishing) must not
        // re-show the answer form — that's what let a finished exam get submitted a second
        // time. Send them to their existing result instead.
        if (data.data?.isCompleted) {
          const latestAttemptId = data.data.attempts?.[0]?.id;
          router.replace(
            latestAttemptId ? `/exams/${examId}/results?attemptId=${latestAttemptId}` : `/exams/${examId}/results`
          );
          return;
        }
        setExam(data.data);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [examId, router]);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;
  if (!exam) return <div>Exam not found</div>;

  const questions = exam.questions || [];
  const question = questions[currentQuestion];
  const options = question?.options ? (typeof question.options === 'string' ? JSON.parse(question.options) : question.options) : [];
  const questionId = question?.id;
  const isTbs = Array.isArray(question?.tbsTasks) && question.tbsTasks.length > 0;
  const hasTbs = questions.some((q: any) => Array.isArray(q.tbsTasks) && q.tbsTasks.length > 0);
  const tbsAnswers: Record<string, string> = (() => {
    try { return JSON.parse(answers[questionId] ?? "{}"); } catch { return {}; }
  })();
  const setTbsAnswer = (taskIndex: number, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: JSON.stringify({ ...tbsAnswers, [taskIndex]: value }) }));
  };

  const recordElapsed = (): Record<string, number> => {
    if (!questionId) return timeSpent;
    const elapsedSeconds = Math.round((Date.now() - questionStartRef.current) / 1000);
    const updated = { ...timeSpent, [questionId]: (timeSpent[questionId] ?? 0) + elapsedSeconds };
    setTimeSpent(updated);
    questionStartRef.current = Date.now();
    return updated;
  };

  const goToQuestion = (index: number) => {
    recordElapsed();
    setCurrentQuestion(index);
  };

  const handleSelect = async (option: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));

    if (exam.tutorMode && !feedback[questionId]) {
      const res = await fetch(`/api/exams/${examId}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, answer: option }),
      });
      if (res.ok) {
        const data = await res.json();
        setFeedback((prev) => ({ ...prev, [questionId]: data.data }));
      }
    }
  };

  const handleSubmit = async () => {
    // Guards against a fast double-click on Submit firing two concurrent requests before the
    // first one resolves — the server itself is also idempotent (see submitExam), this just
    // avoids sending the second request at all.
    if (isSubmitting) return;
    const finalTimeSpent = recordElapsed();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/exams/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examId, answers, timeSpent: finalTimeSpent }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to submit exam.");
        setIsSubmitting(false);
        return;
      }
      router.push(`/exams/${examId}/results?attemptId=${data.data.attemptId}`);
    } catch {
      toast.error("Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleTimeUp = () => {
    if (isSubmitting) return;
    toast.info("Time's up! Submitting your exam...");
    setShowSubmitDialog(false);
    handleSubmit();
  };

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Exams", href: "/exams" },
          { label: exam.title },
        ]}
      />

      <ExamHeader
        title={exam.title}
        questionCount={questions.length}
        currentQuestion={currentQuestion + 1}
        timer={
          exam.timeLimit ? (
            <Timer duration={exam.timeLimit * 60} onTimeUp={handleTimeUp} isRunning={!isSubmitting} />
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {hasTbs && question && (
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {isTbs ? "Section 2 · Case Studies" : "Section 1 · Multiple Choice"}
            </p>
          )}
          {question && (
            <QuestionCard
              question={question.question}
              questionNumber={currentQuestion + 1}
              totalQuestions={questions.length}
            >
              {isTbs ? (
                <div className="space-y-4">
                  {question.tbsScenario && (
                    <div className="rounded-lg border bg-muted/30 p-3 text-sm whitespace-pre-line">
                      {question.tbsScenario}
                    </div>
                  )}
                  {question.tbsTasks.map((task: any, taskIndex: number) => (
                    <div key={taskIndex} className="space-y-1.5">
                      <p className="text-sm font-medium">
                        Task {taskIndex + 1}. {task.prompt}
                      </p>
                      <textarea
                        value={tbsAnswers[String(taskIndex)] ?? ""}
                        onChange={(e) => setTbsAnswer(taskIndex, e.target.value)}
                        rows={4}
                        placeholder="Type your answer…"
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                options.map((option: string, index: number) => (
                  <AnswerOption
                    key={index}
                    option={option}
                    label={String.fromCharCode(65 + index)}
                    isSelected={answers[questionId] === option}
                    isRevealed={!!feedback[questionId]}
                    isCorrect={option === feedback[questionId]?.correctAnswer}
                    onSelect={() => handleSelect(option)}
                  />
                ))
              )}
              {feedback[questionId] && (
                <div
                  className={`rounded-lg border p-3 text-sm ${
                    feedback[questionId].isCorrect
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-400"
                      : "border-destructive/30 bg-destructive/5 text-destructive"
                  }`}
                >
                  <p className="font-medium">{feedback[questionId].isCorrect ? "Correct!" : "Not quite."}</p>
                  {feedback[questionId].explanation && (
                    <p className="mt-1 text-muted-foreground">{feedback[questionId].explanation}</p>
                  )}
                </div>
              )}
            </QuestionCard>
          )}

          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => goToQuestion(Math.max(0, currentQuestion - 1))}
              disabled={currentQuestion === 0}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Previous
            </Button>

            {currentQuestion === questions.length - 1 ? (
              <Button
                onClick={() => {
                  recordElapsed();
                  setShowSubmitDialog(true);
                }}
                disabled={isSubmitting}
              >
                Submit Exam
              </Button>
            ) : (
              <Button onClick={() => goToQuestion(currentQuestion + 1)}>
                Next
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <div className="hidden lg:block">
          <Navigation
            questionIds={questions.map((q: { id: string }) => q.id)}
            currentQuestion={currentQuestion}
            answers={answers}
            onSelect={goToQuestion}
          />
        </div>
      </div>

      <SubmitDialog
        open={showSubmitDialog}
        onOpenChange={setShowSubmitDialog}
        onSubmit={handleSubmit}
        answeredCount={Object.keys(answers).length}
        totalCount={questions.length}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
