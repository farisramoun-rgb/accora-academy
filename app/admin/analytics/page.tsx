"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Users,
  Activity,
  TrendingUp,
  Target,
  Award,
  UserMinus,
  Download,
  MessageSquare,
  Flame,
  Clock,
  GraduationCap,
  HelpCircle,
  Layers,
  AlertTriangle,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from "recharts";
import { StatTile } from "@/components/admin/stat-tile";
import { useChartColors } from "@/hooks/use-chart-colors";
import { cn } from "@/lib/utils";

interface PlatformStats {
  totalUsers: number;
  activeUsers7d: number;
  activeUsers30d: number;
  avgStudyScore: number | null;
  avgExamScore: number | null;
  examPassRate: number | null;
  avgCompletionRate: number | null;
  cancellationRate: number | null;
  planDistribution: Record<string, number>;
  statusCounts: Record<string, number>;
}

interface CohortRow {
  label: string;
  userCount: number;
  avgCompletionPercent: number | null;
  avgScore: number | null;
  retainedPercent: number | null;
}

interface ContentRow {
  topicId: string;
  title: string;
  chapterTitle: string;
  certificationName: string;
  totalAttempts: number;
  completionRate: number | null;
  stallRate: number | null;
  avgScore: number | null;
}

interface TrendPoint {
  date: string;
  signups: number;
  learners: number;
}

interface EngagementStats {
  aiSessionsTotal: number;
  aiSessions7d: number;
  aiActiveUsers: number;
  questionsAnswered30d: number;
  examsCompleted30d: number;
  flashcardsTotal: number;
  notesTotal: number;
  avgStreak: number;
  usersWithStreak7: number;
  totalStudyHours: number;
  avgStudyHoursPerActiveUser: number;
}

interface TrackedUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  status: string;
  plan: string;
  streak: number;
  longestStreak: number;
  lastActiveAt: string | null;
  createdAt: string;
  studyTopics: number;
  completedTopics: number;
  studyMinutes: number;
  aiSessions: number;
  questionsAnswered: number;
}

const PLAN_TONE: Record<string, string> = {
  FREE: "bg-muted text-muted-foreground",
  STARTER: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  PRO: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  ELITE: "bg-amber-500/15 text-amber-600 dark:text-amber-500",
  UNLIMITED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

function timeAgo(iso: string | null): string {
  if (!iso) return "never";
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function rateColor(rate: number | null) {
  if (rate === null) return "bg-muted-foreground";
  if (rate < 50) return "bg-red-500";
  if (rate < 70) return "bg-orange-500";
  return "bg-emerald-500";
}

export default function AdminAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<PlatformStats | null>(null);
  const [signupCohorts, setSignupCohorts] = useState<CohortRow[]>([]);
  const [planCohorts, setPlanCohorts] = useState<CohortRow[]>([]);
  const [content, setContent] = useState<ContentRow[]>([]);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [engagement, setEngagement] = useState<EngagementStats | null>(null);
  const [topUsers, setTopUsers] = useState<TrackedUser[]>([]);
  const [atRiskUsers, setAtRiskUsers] = useState<TrackedUser[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/analytics/platform").then((r) => r.json()),
      fetch("/api/admin/analytics/cohorts").then((r) => r.json()),
      fetch("/api/admin/analytics/content-performance").then((r) => r.json()),
      fetch("/api/admin/analytics/activity").then((r) => r.json()),
    ])
      .then(([p, c, ct, a]) => {
        setPlatform(p);
        setSignupCohorts(c.signupCohorts ?? []);
        setPlanCohorts(c.planCohorts ?? []);
        setContent(ct.data ?? []);
        setTrend(a.trend ?? []);
        setEngagement(a.engagement ?? null);
        setTopUsers(a.topUsers ?? []);
        setAtRiskUsers(a.atRiskUsers ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  function exportReport(type: string) {
    window.location.href = `/api/admin/analytics/export?type=${type}`;
  }

  if (loading || !platform || !engagement) return <Loading size="lg" className="min-h-[50vh]" />;

  const signups7d = trend.slice(-7).reduce((s, d) => s + d.signups, 0);
  const planData = Object.entries(platform.planDistribution).map(([plan, count]) => ({ plan, count }));

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics & Reporting" description="Platform-wide performance, user activity, cohorts, and content health." />

      <Tabs defaultValue="overview">
        <TabsList variant="line">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="cohorts">Cohort Analysis</TabsTrigger>
          <TabsTrigger value="content">Content Performance</TabsTrigger>
        </TabsList>

        {/* ============================== OVERVIEW ============================== */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => exportReport("platform")}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Total Students" value={platform.totalUsers} icon={Users} />
            <StatTile label="New Signups (7 days)" value={signups7d} icon={TrendingUp} tone="good" />
            <StatTile label="Active (7 days)" value={platform.activeUsers7d} icon={Activity} tone="good" />
            <StatTile label="Active (30 days)" value={platform.activeUsers30d} icon={Activity} />
            <StatTile
              label="Avg Completion Rate"
              value={platform.avgCompletionRate !== null ? `${platform.avgCompletionRate}%` : "—"}
              icon={Target}
            />
            <StatTile
              label="Exam Pass Rate"
              value={platform.examPassRate !== null ? `${platform.examPassRate}%` : "—"}
              icon={Award}
            />
            <StatTile label="AI Tutor Sessions" value={engagement.aiSessionsTotal} icon={MessageSquare} />
            <StatTile
              label="Cancellation Rate"
              value={platform.cancellationRate !== null ? `${platform.cancellationRate}%` : "—"}
              icon={UserMinus}
              tone={platform.cancellationRate && platform.cancellationRate > 20 ? "critical" : "default"}
            />
          </div>

          {/* Growth & activity chart */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Daily Activity — Last 30 Days</CardTitle>
                <CardDescription>New signups (bars) vs. distinct active learners (area).</CardDescription>
              </CardHeader>
              <CardContent>
                {trend.some((d) => d.signups > 0 || d.learners > 0) ? (
                  <TrendChart data={trend} />
                ) : (
                  <p className="py-12 text-center text-sm text-muted-foreground">No activity recorded in the last 30 days.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Plan Distribution</CardTitle>
                <CardDescription>Current subscription mix.</CardDescription>
              </CardHeader>
              <CardContent>
                {planData.some((d) => d.count > 0) ? (
                  <PlanDonut data={planData} />
                ) : (
                  <p className="py-12 text-center text-sm text-muted-foreground">No subscriptions yet.</p>
                )}
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {planData
                    .filter((d) => d.count > 0)
                    .map((d) => (
                      <div key={d.plan} className="flex items-center justify-between">
                        <span className="text-muted-foreground">{d.plan}</span>
                        <span className="font-medium">{d.count}</span>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Engagement metrics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Engagement</CardTitle>
              <CardDescription>How students actually use the platform.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <EngagementCard icon={MessageSquare} label="AI Sessions (7d)" value={engagement.aiSessions7d} sub={`${engagement.aiActiveUsers} students used AI`} />
                <EngagementCard icon={HelpCircle} label="Questions (30d)" value={engagement.questionsAnswered30d} sub="practice questions answered" />
                <EngagementCard icon={GraduationCap} label="Exams (30d)" value={engagement.examsCompleted30d} sub="exam attempts completed" />
                <EngagementCard icon={Clock} label="Study Hours" value={engagement.totalStudyHours} sub={`${engagement.avgStudyHoursPerActiveUser}h avg / student`} />
                <EngagementCard icon={Flame} label="Avg Streak" value={engagement.avgStreak} sub={`${engagement.usersWithStreak7} students on 7d+`} />
                <EngagementCard icon={Layers} label="Flashcards" value={engagement.flashcardsTotal} sub={`${engagement.notesTotal} notes created`} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================== USERS ============================== */}
        <TabsContent value="users" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Most Active Students</CardTitle>
              <CardDescription>Ranked by last activity — progress, study time, and feature usage per student.</CardDescription>
            </CardHeader>
            <CardContent>
              <TrackedUsersTable rows={topUsers} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                At-Risk Students
              </CardTitle>
              <CardDescription>Active in the last 30 days but quiet for 8+ — good candidates for a re-engagement nudge.</CardDescription>
            </CardHeader>
            <CardContent>
              {atRiskUsers.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No drifting students right now. 🎉</p>
              ) : (
                <TrackedUsersTable rows={atRiskUsers} showQuietFor />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================== COHORTS ============================== */}
        <TabsContent value="cohorts" className="mt-4 space-y-6">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => exportReport("cohorts")}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">By Signup Month</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {signupCohorts.length > 0 && <CohortSizeChart rows={signupCohorts} />}
              <CohortTable rows={signupCohorts} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">By Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <CohortTable rows={planCohorts} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================== CONTENT ============================== */}
        <TabsContent value="content" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => exportReport("content")}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Topic Completion &amp; Drop-off</CardTitle>
              <p className="text-sm text-muted-foreground">Lowest completion rate first — these need attention.</p>
            </CardHeader>
            <CardContent>
              {content.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No study activity recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {content.map((row) => (
                    <div key={row.topicId} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate">
                          {row.title} <span className="text-xs text-muted-foreground">— {row.certificationName}</span>
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {row.completionRate ?? 0}% complete · {row.totalAttempts} attempts
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted">
                        <div
                          className={cn("h-1.5 rounded-full", rateColor(row.completionRate))}
                          style={{ width: `${row.completionRate ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ------------------------------- charts ---------------------------------- */

function TrendChart({ data }: { data: TrendPoint[] }) {
  const colors = useChartColors(3);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={4} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{ borderRadius: 8, fontSize: 12 }}
            labelStyle={{ fontWeight: 600 }}
            formatter={(value, name) => [Number(value), name === "signups" ? "New signups" : "Active learners"]}
          />
          <Legend
            formatter={(value: string) => (value === "signups" ? "New signups" : "Active learners")}
            wrapperStyle={{ fontSize: 12 }}
          />
          <Bar dataKey="signups" fill={colors[2]} radius={[3, 3, 0, 0]} maxBarSize={18} />
          <Area dataKey="learners" type="monotone" stroke={colors[0]} fill={colors[0]} fillOpacity={0.15} strokeWidth={2} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function PlanDonut({ data }: { data: { plan: string; count: number }[] }) {
  const colors = useChartColors(5);
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <div className="relative h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="count" nameKey="plan" innerRadius="62%" outerRadius="92%" paddingAngle={2} strokeWidth={0}>
            {data.map((_, i) => (
              <Cell key={i} fill={colors[i % colors.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ borderRadius: 8, fontSize: 12 }}
            formatter={(value, name) => [
              `${Number(value)} (${Math.round((Number(value) / total) * 100)}%)`,
              String(name),
            ]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold">{total}</span>
        <span className="text-xs text-muted-foreground">subscribers</span>
      </div>
    </div>
  );
}

function CohortSizeChart({ rows }: { rows: CohortRow[] }) {
  const colors = useChartColors(1);
  const data = [...rows].reverse();
  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Bar dataKey="userCount" name="Users" fill={colors[0]} radius={[3, 3, 0, 0]} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------ components -------------------------------- */

function EngagementCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <p className="truncate text-xs">{label}</p>
      </div>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function PlanBadge({ plan }: { plan: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", PLAN_TONE[plan] ?? PLAN_TONE.FREE)}>
      {plan}
    </span>
  );
}

function TrackedUsersTable({ rows, showQuietFor = false }: { rows: TrackedUser[]; showQuietFor?: boolean }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No users yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Student</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Study Time</TableHead>
            <TableHead>AI Sessions</TableHead>
            <TableHead>Questions</TableHead>
            <TableHead>Streak</TableHead>
            <TableHead>{showQuietFor ? "Quiet For" : "Last Active"}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((u) => (
            <TableRow key={u.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={u.image ?? undefined} alt="" />
                    <AvatarFallback className="text-xs">
                      {(u.name ?? u.email).slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.name ?? "—"}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <PlanBadge plan={u.plan} />
              </TableCell>
              <TableCell className="text-sm">
                {u.completedTopics}/{u.studyTopics} topics
              </TableCell>
              <TableCell className="text-sm">
                {u.studyMinutes >= 60 ? `${Math.floor(u.studyMinutes / 60)}h ${u.studyMinutes % 60}m` : `${u.studyMinutes}m`}
              </TableCell>
              <TableCell className="text-sm">{u.aiSessions}</TableCell>
              <TableCell className="text-sm">{u.questionsAnswered}</TableCell>
              <TableCell className="text-sm">
                <span className="inline-flex items-center gap-1">
                  <Flame className={cn("h-3.5 w-3.5", u.streak > 0 ? "text-orange-500" : "text-muted-foreground/40")} />
                  {u.streak}
                </span>
              </TableCell>
              <TableCell className={cn("text-sm", showQuietFor && "text-amber-600 dark:text-amber-400")}>
                {timeAgo(u.lastActiveAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function CohortTable({ rows }: { rows: CohortRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No data yet.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cohort</TableHead>
          <TableHead>Users</TableHead>
          <TableHead>Avg Completion</TableHead>
          <TableHead>Avg Score</TableHead>
          <TableHead>Retained (30d)</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.label}>
            <TableCell className="font-medium">{r.label}</TableCell>
            <TableCell>{r.userCount}</TableCell>
            <TableCell>{r.avgCompletionPercent ?? "—"}%</TableCell>
            <TableCell>{r.avgScore ?? "—"}{r.avgScore !== null ? "%" : ""}</TableCell>
            <TableCell>{r.retainedPercent ?? "—"}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
