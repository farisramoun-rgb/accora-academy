import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const EXPECTED_HEADERS = [
  "topicSlug",
  "difficulty",
  "question",
  "option1",
  "option2",
  "option3",
  "option4",
  "correctAnswer",
  "explanation",
];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && next === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { csv } = (await request.json()) as { csv: string };
  if (!csv || !csv.trim()) {
    return NextResponse.json({ error: "CSV content is required" }, { status: 400 });
  }

  const rows = parseCsv(csv.trim());
  if (rows.length < 2) {
    return NextResponse.json({ error: "CSV must have a header row and at least one data row" }, { status: 400 });
  }

  const header = rows[0].map((h) => h.trim());
  const colIndex = (name: string) => header.indexOf(name);
  const missingHeaders = EXPECTED_HEADERS.filter((h) => colIndex(h) === -1 && h !== "explanation" && h !== "topicSlug" && h !== "difficulty");
  if (missingHeaders.length > 0) {
    return NextResponse.json(
      { error: `Missing required columns: ${missingHeaders.join(", ")}. Expected headers: ${EXPECTED_HEADERS.join(", ")}` },
      { status: 400 }
    );
  }

  const topics = await prisma.topic.findMany({ select: { id: true, slug: true } });
  const topicBySlug = new Map(topics.map((t) => [t.slug, t.id]));

  const errors: { row: number; message: string }[] = [];
  const toCreate: {
    topicId: string | null;
    difficulty: string;
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string | null;
    createdBy?: string;
  }[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const get = (name: string) => (colIndex(name) >= 0 ? (cols[colIndex(name)] ?? "").trim() : "");

    const question = get("question");
    const options = [get("option1"), get("option2"), get("option3"), get("option4")].filter(Boolean);
    const correctAnswer = get("correctAnswer");
    const topicSlug = get("topicSlug");
    const difficulty = get("difficulty").toUpperCase() || "MEDIUM";

    if (!question) {
      errors.push({ row: i + 1, message: "Missing question text" });
      continue;
    }
    if (options.length < 2) {
      errors.push({ row: i + 1, message: "Needs at least 2 options" });
      continue;
    }
    if (!correctAnswer || !options.includes(correctAnswer)) {
      errors.push({ row: i + 1, message: "correctAnswer must exactly match one of the options" });
      continue;
    }
    if (topicSlug && !topicBySlug.has(topicSlug)) {
      errors.push({ row: i + 1, message: `Unknown topicSlug "${topicSlug}"` });
      continue;
    }
    if (!["EASY", "MEDIUM", "HARD"].includes(difficulty)) {
      errors.push({ row: i + 1, message: `Invalid difficulty "${difficulty}" (use EASY, MEDIUM, or HARD)` });
      continue;
    }

    toCreate.push({
      topicId: topicSlug ? topicBySlug.get(topicSlug)! : null,
      difficulty,
      question,
      options,
      correctAnswer,
      explanation: get("explanation") || null,
      createdBy: session.user.name ?? session.user.email ?? undefined,
    });
  }

  if (toCreate.length > 0) {
    await prisma.question.createMany({
      data: toCreate.map((q) => ({
        topicId: q.topicId,
        type: "MCQ",
        difficulty: q.difficulty,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        isPublished: false,
        createdBy: q.createdBy,
      })),
    });
  }

  return NextResponse.json({
    created: toCreate.length,
    failed: errors.length,
    errors: errors.slice(0, 50),
  });
}
