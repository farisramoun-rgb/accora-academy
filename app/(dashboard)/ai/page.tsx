"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAI } from "@/hooks/use-ai";
import { useAuth } from "@/hooks/use-auth";
import { ChatPanel } from "@/components/ai/chat-panel";
import { AgentPicker } from "@/components/ai/agent-picker";
import { ExplainPanel } from "@/components/ai/explain-panel";
import { PracticePanel } from "@/components/ai/practice-panel";
import { StudyPlanPanel } from "@/components/ai/study-plan-panel";
import { ReviewPanel } from "@/components/ai/review-panel";
import { QuickActions } from "@/components/ai/quick-actions";
import { RecentChats } from "@/components/ai/recent-chats";
import { StudyInsights } from "@/components/ai/study-insights";
import type { ChatSessionSummary, ChatMode } from "@/types/chat";

const TAB_MODE: Record<string, ChatMode> = {
  chat: "CHAT",
  explain: "EXPLAIN",
  solve: "SOLVE",
  practice: "PRACTICE",
  "study-plan": "STUDY_PLAN",
  review: "REVIEW",
  research: "RESEARCH",
};

export default function AIPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("chat");
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [insights, setInsights] = useState({ topicsDiscussed: 0, questionsAsked: 0, practiceAccuracy: null as number | null });

  const chatAI = useAI();
  const solveAI = useAI();
  const practiceAI = useAI();
  const studyPlanAI = useAI();
  const reviewAI = useAI();
  const researchAI = useAI();
  // The certification sub-agent shared by every tab — the tutor's grounding, whatever the skill.
  const [agentId, setAgentId] = useState<string | null>(null);

  const hooksByMode: Partial<Record<ChatMode, ReturnType<typeof useAI>>> = {
    CHAT: chatAI,
    SOLVE: solveAI,
    PRACTICE: practiceAI,
    STUDY_PLAN: studyPlanAI,
    REVIEW: reviewAI,
    RESEARCH: researchAI,
  };

  const fetchSessions = useCallback(() => {
    fetch("/api/ai/sessions")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setSessions(data.data ?? []))
      .catch(() => {});
  }, []);

  const fetchInsights = useCallback(() => {
    fetch("/api/ai/insights")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setInsights(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchSessions();
    fetchInsights();
  }, [fetchSessions, fetchInsights, chatAI.messages.length, solveAI.messages.length, practiceAI.messages.length, studyPlanAI.messages.length, reviewAI.messages.length, researchAI.messages.length]);

  const refreshUsage = chatAI.refreshUsage;
  useEffect(() => {
    refreshUsage();
  }, [refreshUsage]);

  // Restore the most recent chat after a refresh: sessions persist server-side, but the
  // in-memory hook state does not. Auto-load once, only while the chat tab is untouched.
  const autoLoadedRef = useRef(false);
  useEffect(() => {
    if (autoLoadedRef.current || sessions.length === 0) return;
    if (chatAI.sessionId || chatAI.messages.length > 0) {
      autoLoadedRef.current = true;
      return;
    }
    const latest = sessions.find((s) => s.mode === "CHAT") ?? sessions[0];
    if (!latest) return;
    autoLoadedRef.current = true;
    void handleSelectRecentChat(latest.id);
  }, [sessions, chatAI.sessionId, chatAI.messages.length]);

  async function handleSelectRecentChat(id: string) {
    const found = sessions.find((s) => s.id === id);
    const mode = found?.mode ?? "CHAT";
    const tabKey = Object.entries(TAB_MODE).find(([, m]) => m === mode)?.[0] ?? "chat";
    setActiveTab(tabKey);
    await hooksByMode[mode]?.loadSession(id);
  }

  function handleQuickAction(prompt: string) {
    setActiveTab("chat");
    chatAI.sendMessage(prompt, { mode: "CHAT", certificationId: agentId ?? undefined });
  }

  const sessionIdByTab: Partial<Record<string, string | undefined>> = {
    chat: chatAI.sessionId,
    solve: solveAI.sessionId,
    practice: practiceAI.sessionId,
    "study-plan": studyPlanAI.sessionId,
    review: reviewAI.sessionId,
    research: researchAI.sessionId,
  };
  const activeSessionId = sessionIdByTab[activeTab];

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col gap-6 lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <PageHeader
          title="AI Tutor"
          description="Your personal AI tutor for accounting excellence"
        />

        <Tabs value={activeTab} onValueChange={(v) => v && setActiveTab(v)} className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
          <TabsList variant="line">
            <TabsTrigger value="chat">Chat</TabsTrigger>
            <TabsTrigger value="explain">Explain</TabsTrigger>
            <TabsTrigger value="solve">Solve</TabsTrigger>
            <TabsTrigger value="practice">Practice</TabsTrigger>
            <TabsTrigger value="study-plan">Study Plan</TabsTrigger>
            <TabsTrigger value="review">Review</TabsTrigger>
            <TabsTrigger value="research">Research</TabsTrigger>
          </TabsList>

          <div className="border-b px-4 py-2">
            <AgentPicker value={agentId} onChange={setAgentId} disabled={activeSessionId !== undefined} />
          </div>

          <div className="mt-4 min-h-[45dvh] flex-1 overflow-hidden rounded-xl border bg-card">
            <TabsContent value="chat" className="h-full">
              <ChatPanel
                messages={chatAI.messages}
                isLoading={chatAI.isLoading}
                error={chatAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                usage={chatAI.usageInfo}
                canRetry={chatAI.canRetry}
                onRetry={chatAI.retry}
                onSend={(message, imageDataUrl) =>
                  chatAI.sendMessage(message, { mode: "CHAT", certificationId: agentId ?? undefined, imageDataUrl })
                }
                onStop={chatAI.stop}
              />
            </TabsContent>

            <TabsContent value="explain" className="h-full">
              <ExplainPanel />
            </TabsContent>

            <TabsContent value="solve" className="h-full">
              <ChatPanel
                messages={solveAI.messages}
                isLoading={solveAI.isLoading}
                error={solveAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                onSend={(message, imageDataUrl) =>
                  solveAI.sendMessage(message, { mode: "SOLVE", skill: "deep_solve", certificationId: agentId ?? undefined, imageDataUrl })
                }
                onStop={solveAI.stop}
              />
            </TabsContent>

            <TabsContent value="practice" className="h-full">
              <PracticePanel
                messages={practiceAI.messages}
                isLoading={practiceAI.isLoading}
                error={practiceAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                onSend={(message) => practiceAI.sendMessage(message, { mode: "PRACTICE", skill: "practice", certificationId: agentId ?? undefined })}
                onStop={practiceAI.stop}
              />
            </TabsContent>

            <TabsContent value="study-plan" className="h-full">
              <StudyPlanPanel
                messages={studyPlanAI.messages}
                isLoading={studyPlanAI.isLoading}
                error={studyPlanAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                onGenerate={(prompt) => studyPlanAI.sendMessage(prompt, { mode: "STUDY_PLAN", skill: "study_plan", certificationId: agentId ?? undefined })}
              />
            </TabsContent>

            <TabsContent value="review" className="h-full">
              <ReviewPanel
                messages={reviewAI.messages}
                isLoading={reviewAI.isLoading}
                error={reviewAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                onDiscuss={(prompt) => reviewAI.sendMessage(prompt, { mode: "REVIEW", skill: "review", certificationId: agentId ?? undefined })}
              />
            </TabsContent>

            <TabsContent value="research" className="h-full">
              <ChatPanel
                messages={researchAI.messages}
                isLoading={researchAI.isLoading}
                error={researchAI.error}
                userName={user?.name ?? undefined}
                userImage={user?.image ?? undefined}
                onSend={(message, imageDataUrl) =>
                  researchAI.sendMessage(message, { mode: "RESEARCH", skill: "deep_research", certificationId: agentId ?? undefined, imageDataUrl })
                }
                onStop={researchAI.stop}
              />
            </TabsContent>
          </div>
        </Tabs>
      </div>

      <div className="min-h-0 w-full space-y-6 overflow-y-auto lg:min-h-0 lg:w-80 lg:self-stretch lg:rounded-xl lg:border lg:bg-card lg:p-4 lg:pb-6">
        <QuickActions onSelect={handleQuickAction} />
        <RecentChats sessions={sessions} activeSessionId={activeSessionId} onSelect={handleSelectRecentChat} />
        <StudyInsights {...insights} />
      </div>
    </div>
  );
}
