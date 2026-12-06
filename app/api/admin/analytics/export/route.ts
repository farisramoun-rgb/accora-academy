import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getPlatformStats, getCohortAnalysis, getContentPerformance } from "@/services/analytics.service";

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(","));
  }
  return lines.join("\n");
}

export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "platform";

  let rows: Record<string, unknown>[] = [];
  let filename = "report.csv";

  if (type === "platform") {
    const stats = await getPlatformStats();
    rows = [
      { metric: "Total Students", value: stats.totalUsers },
      { metric: "Active (7d)", value: stats.activeUsers7d },
      { metric: "Active (30d)", value: stats.activeUsers30d },
      { metric: "Avg Study Score", value: stats.avgStudyScore },
      { metric: "Avg Exam Score", value: stats.avgExamScore },
      { metric: "Exam Pass Rate %", value: stats.examPassRate },
      { metric: "Avg Completion Rate %", value: stats.avgCompletionRate },
      { metric: "Cancellation Rate %", value: stats.cancellationRate },
      { metric: "Free Plan Users", value: stats.planDistribution.FREE },
      { metric: "Starter Plan Users", value: stats.planDistribution.STARTER },
      { metric: "Pro Plan Users", value: stats.planDistribution.PRO },
      { metric: "Elite Plan Users", value: stats.planDistribution.ELITE },
      { metric: "Unlimited Plan Users", value: stats.planDistribution.UNLIMITED },
    ];
    filename = "platform-report.csv";
  } else if (type === "cohorts") {
    const { signupCohorts, planCohorts } = await getCohortAnalysis();
    const toRow = (cohortType: string) => (c: Awaited<ReturnType<typeof getCohortAnalysis>>["signupCohorts"][number]) => ({
      cohortType,
      cohort: c.label,
      userCount: c.userCount,
      avgCompletionPercent: c.avgCompletionPercent,
      avgScore: c.avgScore,
      retainedPercent: c.retainedPercent,
    });
    rows = [...signupCohorts.map(toRow("Signup Month")), ...planCohorts.map(toRow("Plan"))];
    filename = "cohort-report.csv";
  } else if (type === "content") {
    const certificationId = searchParams.get("certificationId") ?? undefined;
    const data = await getContentPerformance(certificationId);
    rows = data;
    filename = "content-performance-report.csv";
  } else {
    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  }

  const csv = toCsv(rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
