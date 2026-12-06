/** Certification agent builder.
 *
 *  The sub-agent layer of the AI tutor: one agent per certification (CPA, CMA, ACCA, …).
 *  An agent loads that certification's curriculum — a compact outline of its books/chapters/
 *  topics plus the topic excerpts most relevant to the student's question — so the tutor answers
 *  grounded in the student's own course content rather than generic model knowledge.
 *
 *  A skill (`lib/ai/skills.ts`) is layered on top: the agent decides WHAT the tutor knows, the
 *  skill decides HOW it answers. */
import { prisma } from "@/lib/prisma";
import { hasBraveSearch } from "@/lib/brave";

export interface AgentKnowledge {
  systemPrompt: string;
  certificationId?: string;
  certificationName?: string;
}

/** Outline size bounds so a 70+ topic certification stays a prompt, not a novel. */
const MAX_OUTLINE_CHAPTERS = 40;
const MAX_OUTLINE_TOPICS_PER_CHAPTER = 24;
const RETRIEVED_TOPICS = 6;
const EXCERPT_CHARS = 1200;

const TITLE_EDITION = /\s*[:–—(].*$/;

const STOPWORDS = new Set([
  "the", "and", "for", "what", "when", "how", "why", "does", "do", "is", "are", "was", "were",
  "this", "that", "with", "from", "about", "into", "than", "then", "there", "their", "they",
  "have", "has", "had", "will", "would", "should", "could", "can", "been", "being", "its",
  "you", "your", "give", "tell", "show", "explain", "difference", "between", "question",
  "exam", "topic", "please", "help", "need", "want", "study", "understand", "ccan",
]);

/** Words worth matching against topic titles/content. */
function keywordClauses(message: string): string[] {
  const words = message
    .toLowerCase()
    .replace(/[^a-z0-9\s&-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word));
  return [...new Set(words)].slice(0, 12);
}

/** A compact, human-readable outline of the certification's books → chapters → topics. */
async function curriculumOutline(certificationId: string): Promise<string> {
  const certification = await prisma.certification.findUnique({
    where: { id: certificationId },
    select: {
      name: true,
      description: true,
      examSections: true,
      books: {
        select: {
          title: true,
          chapters: {
            where: { isPublished: true },
            orderBy: { order: "asc" },
            take: MAX_OUTLINE_CHAPTERS,
            select: {
              title: true,
              topics: {
                where: { isPublished: true },
                orderBy: { order: "asc" },
                take: MAX_OUTLINE_TOPICS_PER_CHAPTER,
                select: { title: true },
              },
            },
          },
        },
      },
    },
  });
  if (!certification) return "";

  const lines: string[] = [
    `Certification: ${certification.name}.`,
    certification.description ? `Description: ${certification.description}` : "",
    certification.examSections.length > 0
      ? `Exam sections / weights: ${certification.examSections.join(" | ")}`
      : "",
  ];

  for (const book of certification.books) {
    lines.push("");
    lines.push(`Book: ${book.title}`);
    for (const chapter of book.chapters) {
      const topics = chapter.topics.map((topic) => topic.title.replace(TITLE_EDITION, "").trim());
      lines.push(`  Chapter: ${chapter.title}`);
      if (topics.length > 0) lines.push(`    Topics: ${topics.join("; ")}`);
    }
  }

  return lines.filter(Boolean).join("\n");
}

/** Keyword retrieval: the topic excerpts the agent should ground in for THIS message. */
async function retrievedExcerpts(certificationId: string, message: string): Promise<string[]> {
  const clauses = keywordClauses(message);
  if (clauses.length === 0) return [];

  const topics = await prisma.topic.findMany({
    where: {
      chapter: { certificationId },
      isPublished: true,
      OR: clauses.flatMap((clause) => [
        { title: { contains: clause, mode: "insensitive" as const } },
        { content: { contains: clause, mode: "insensitive" as const } },
      ]),
    },
    select: {
      title: true,
      content: true,
      chapter: { select: { title: true, book: { select: { title: true } } } },
    },
    take: 40,
  });

  if (topics.length === 0) return [];

  // Rank by how many distinct keywords a topic matches, keep the top few.
  const lowerMessage = clauses;
  const scored = topics
    .map((topic) => {
      const haystack = `${topic.title} ${topic.content ?? ""}`.toLowerCase();
      const hits = lowerMessage.filter((word) => haystack.includes(word)).length;
      return { topic, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, RETRIEVED_TOPICS);

  const excerpts: string[] = [];
  for (const { topic } of scored) {
    const content = topic.content ?? "";
    const index = content
      .toLowerCase()
      .indexOf(lowerMessage.find((word) => content.toLowerCase().includes(word)) ?? "");
    let excerpt = "";
    if (content) {
      const start = index > 300 ? index - 200 : 0;
      excerpt = (start > 0 ? "… " : "") + content.slice(start, start + EXCERPT_CHARS) + "…";
    } else {
      excerpt = "(prose body not set for this topic — rely on its title and your tutoring knowledge)";
    }
    excerpts.push(
      `### ${topic.title} (${topic.chapter.book.title} → ${topic.chapter.title})\n${excerpt}`,
    );
  }
  return excerpts;
}

/** Subject-matter context for the topic the student currently has open (if any). */
async function currentTopicContext(topicId: string): Promise<{ prompt: string; certificationId?: string } | null> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: {
      title: true,
      content: true,
      richContent: true,
      chapter: {
        select: {
          certificationId: true,
          title: true,
          certification: { select: { name: true } },
        },
      },
    },
  });
  if (!topic) return null;

  // richContent is a large JSON blob; pull a bounded flat digest of what it contains.
  const rich = topic.richContent as Record<string, unknown> | null;
  const digest: string[] = [];
  if (Array.isArray(rich?.objectives)) {
    const texts = (rich!.objectives as { text?: string }[]).map((objective) => objective.text).filter(Boolean);
    if (texts.length > 0) digest.push(`Learning objectives: ${texts.slice(0, 6).join("; ")}`);
  }
  if (Array.isArray(rich?.conceptSections)) {
    for (const section of (rich!.conceptSections as { title?: string; definition?: string; body?: string }[]).slice(0, 4)) {
      digest.push(`${section.title}: ${section.definition ?? section.body ?? ""}`.replace(/\s+/g, " ").slice(0, 600));
    }
  }
  const framework = rich?.framework as { mnemonic?: string; mnemonicMeaning?: string } | null;
  if (typeof framework?.mnemonic === "string") {
    digest.push(`Framework mnemonic: ${framework.mnemonic}${framework.mnemonicMeaning ? ` (${framework.mnemonicMeaning})` : ""}`);
  }

  const lines = [
    `The student is currently studying the topic "${topic.title}" (chapter: ${topic.chapter.title}${topic.chapter.certification ? `, ${topic.chapter.certification.name}` : ""}).`,
    topic.content ? `Topic introduction: ${topic.content.replace(/\s+/g, " ").slice(0, 1800)}` : "",
    ...digest,
    "Tailor your answers to this topic when relevant.",
  ];
  return {
    prompt: lines.filter(Boolean).join("\n"),
    certificationId: topic.chapter.certificationId,
  };
}

/** Build the agent's full system prompt for one message. */
export async function buildAgentKnowledge(options: {
  message: string;
  certificationId?: string;
  topicId?: string;
}): Promise<AgentKnowledge> {
  const { message } = options;
  const blocks: string[] = [];

  // Topic context rides on top of the certification agent, and implies the agent when none chosen.
  const topicContext = options.topicId ? await currentTopicContext(options.topicId) : null;
  const certificationId = options.certificationId ?? topicContext?.certificationId;

  let certificationName: string | undefined;
  if (certificationId) {
    const certification = await prisma.certification.findUnique({
      where: { id: certificationId },
      select: { name: true },
    });
    certificationName = certification?.name;
    const [outline, excerpts] = await Promise.all([
      curriculumOutline(certificationId),
      retrievedExcerpts(certificationId, message),
    ]);

    blocks.push(
      `You are the ${certificationName} tutor agent for the Accounting Certifications Academy — the dedicated sub-agent students get for this certification. You were loaded with the academy's own ${certificationName} curriculum.\n\n## Curriculum outline (books → chapters → topics)\n${outline}`,
    );
    if (excerpts.length > 0) {
      blocks.push(
        `## Topic excerpts most relevant to the student's question\nGround your answer in these first — they are the student's actual course content.\n\n${excerpts.join("\n\n")}`,
      );
    } else {
      blocks.push(
        "No topic in the outline above appears to match the student's question closely. If you answer anyway, stay consistent with the certification's syllabus scope and terminology, and prefer the web_search fallback when something falls outside it.",
      );
    }
  } else {
    blocks.push(
      "You are the general tutoring agent for the Accounting Certifications Academy. No specific certification or topic was selected; answer generally and, when it matters, ask which certification the student is preparing for.",
    );
  }

  if (topicContext?.prompt) blocks.push(`## Current topic\n${topicContext.prompt}`);

  // Curator-approved mnemonics/analogies stay authoritative when present.
  const approvedSuggestions = await prisma.contentSuggestion.findMany({
    where: {
      isApproved: true,
      OR: [
        ...(options.topicId ? [{ topicId: options.topicId }] : []),
        ...(certificationId ? [{ certificationId, topicId: null }] : []),
      ],
    },
    select: { type: true, content: true },
    take: 10,
  });
  if (approvedSuggestions.length > 0) {
    blocks.push(
      `## Curator-approved mnemonics/analogies\nWhen relevant, prefer these over inventing your own:\n${approvedSuggestions
        .map((suggestion) => `- (${suggestion.type}) ${suggestion.content}`)
        .join("\n")}`,
    );
  }

  // Terminology guardrails keep the agent's vocabulary exam-consistent.
  if (certificationId) {
    const guardrail = await prisma.aiGuardrail.findUnique({ where: { certificationId } });
    if (guardrail) {
      const terminology = (guardrail.approvedTerminology as string[] | null) ?? [];
      const lines: string[] = [];
      if (terminology.length > 0) lines.push(`Use this approved terminology consistently: ${terminology.join(", ")}.`);
      if (guardrail.instructions) lines.push(`Additional guidelines for this subject: ${guardrail.instructions}`);
      if (lines.length > 0) blocks.push(`## Subject guidelines\n${lines.join("\n")}`);
    }
  }

  if (!hasBraveSearch()) {
    blocks.push(
      "Note: web search is currently unavailable. When a question falls outside the course content, say so plainly instead of using web_search, and answer from your tutoring knowledge with the caveat that it goes beyond the student's curriculum.",
    );
  }

  return { systemPrompt: blocks.join("\n\n"), certificationId, certificationName };
}
