/**
 * Server-renders CPA topic sections straight from the database and asserts the HTML is clean:
 * no "[object Object]", no "[TABLE:" placeholders, no doubled bullets, tables present where
 * the stored content has table blocks.
 *
 *   pnpm exec tsx scripts/ssr-check-cpa.mts
 */
import { config } from "dotenv";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const { ConceptExplanationSection } = await import("../components/study/concept-explanation-section.tsx");
  const { FrameworkSection } = await import("../components/study/framework-section.tsx");
  const { FinalSummarySection } = await import("../components/study/final-summary-section.tsx");
  const { MostStudentsFailSection } = await import("../components/study/most-students-fail-section.tsx");
  const { WorkedExampleSection } = await import("../components/study/worked-example-section.tsx");
  const { ExamStrategySection } = await import("../components/study/exam-strategy-section.tsx");
  const { CommonMistakesSection } = await import("../components/study/common-mistakes-section.tsx");

  const topics = await prisma.topic.findMany({
    where: { chapter: { certification: { slug: "cpa" } } },
    select: {
      title: true,
      richContent: true,
      chapter: { select: { order: true, book: { select: { title: true, order: true } } } },
    },
    orderBy: [{ chapter: { book: { order: "asc" } } }, { chapter: { order: "asc" } }],
  });

  const tableCount = (rich: any) => {
    let n = 0;
    for (const cs of rich?.conceptSections ?? []) {
      for (const p of cs.parts ?? []) for (const b of p.blocks ?? []) if (b.kind === "table") n++;
    }
    for (const b of rich?.framework?.blocks ?? []) if (b.kind === "table") n++;
    for (const b of rich?.finalSummary?.blocks ?? []) if (b.kind === "table") n++;
    return n;
  };

  // Two samples per book: the first imported topic and the table-heaviest one.
  const byBook = new Map<string, typeof topics>();
  for (const t of topics) {
    const list = byBook.get(t.chapter.book.title) ?? [];
    list.push(t);
    byBook.set(t.chapter.book.title, list);
  }

  const problems: string[] = [];
  let rendered = 0;

  for (const [book, list] of byBook) {
    const heaviest = [...list].sort((a, b) => tableCount(b.richContent) - tableCount(a.richContent))[0];
    const samples = [list[0], heaviest].filter((v, i, arr) => v && arr.findIndex((x) => x.title === v.title) === i);

    for (const t of samples) {
      const rich: any = (t.richContent as any) ?? {};
      const label = `${book} ${t.chapter.order} "${t.title}"`;
      const parts: React.ReactElement[] = [];

      if (rich.conceptSections?.length) {
        parts.push(
          React.createElement(ConceptExplanationSection, {
            sections: rich.conceptSections,
            isArabic: false,
            fallbackTitle: t.title,
            number: 1,
          }),
        );
      }
      if (rich.framework?.blocks?.length) parts.push(React.createElement(FrameworkSection, { framework: rich.framework, number: 2 }));
      if (rich.workedExample) parts.push(React.createElement(WorkedExampleSection, { example: rich.workedExample, number: 3 }));
      if (rich.commonMistakes?.length) parts.push(React.createElement(CommonMistakesSection, { mistakes: rich.commonMistakes, number: 4 }));
      if (rich.examStrategy) parts.push(React.createElement(ExamStrategySection, { strategy: rich.examStrategy, number: 5 }));
      if (rich.mostStudentsFail?.length) parts.push(React.createElement(MostStudentsFailSection, { points: rich.mostStudentsFail, number: 6 }));
      if (rich.finalSummary?.blocks?.length) parts.push(React.createElement(FinalSummarySection, { summary: rich.finalSummary, number: 7 }));

      let html = "";
      try {
        html = renderToStaticMarkup(React.createElement("div", null, ...parts));
      } catch (e: any) {
        problems.push(`${label}: render threw ${e?.message ?? e}`);
        continue;
      }
      rendered++;

      if (/\[object Object\]/.test(html)) problems.push(`${label}: [object Object]`);
      if (/\[TABLE:/.test(html)) problems.push(`${label}: [TABLE: placeholder`);
      if (/•\s*•/.test(html)) problems.push(`${label}: doubled bullet`);
      if (html.length < 500) problems.push(`${label}: suspiciously short HTML (${html.length})`);

      const stored = tableCount(rich);
      const htmlTables = (html.match(/<table/g) ?? []).length;
      if (stored > 0 && htmlTables === 0) problems.push(`${label}: ${stored} stored table block(s) but no <table> in HTML`);
      if (htmlTables > 0 && !/<th\b/.test(html)) problems.push(`${label}: table without header cells`);

      console.log(
        `${label}: html=${html.length}B tables=${htmlTables}/${stored} cards=${(html.match(/Concept/g) ?? []).length} fail=${rich.mostStudentsFail?.length ?? 0}`,
      );
    }
  }

  console.log(`\nrendered=${rendered} problems=${problems.length}`);
  for (const p of problems) console.log(`  ${p}`);
  await prisma.$disconnect();
  if (problems.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
