import type { Achievement, UserStats } from "@/types/user";

export interface DashboardWeekDay {
  label: string;
  date: string;
  active: boolean;
  isToday: boolean;
}

export interface DashboardSummaryData {
  streak: number;
  weekActivity: DashboardWeekDay[];
  todayGoal: { done: number; goal: number; percent: number };
  nextExam: { certName: string | null; targetExamDate: string; daysLeft: number } | null;
}

export interface DashboardClientData {
  stats: UserStats;
  achievements: Achievement[];
  weekActivity: DashboardWeekDay[];
  summary: DashboardSummaryData;
}

/**
 * Tiny client-side cache with in-flight de-duplication.
 *
 * The home page and the sidebar widgets mount together on `/home`, and both used to fetch the
 * dashboard independently (two HTTP requests, each re-running auth and the database work). This
 * module makes them share a single request and a short-lived result, so navigating between
 * dashboard pages does not re-fetch what was just loaded.
 */
const TTL_MS = 20_000;

let cached: { data: DashboardClientData; at: number } | null = null;
let inflight: Promise<DashboardClientData | null> | null = null;

export function getDashboardData(): Promise<DashboardClientData | null> {
  if (cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.data);
  if (inflight) return inflight;

  inflight = fetch("/api/dashboard")
    .then((res) => (res.ok ? (res.json() as Promise<DashboardClientData>) : null))
    .then((json) => {
      if (json) cached = { data: json, at: Date.now() };
      return json;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Drop the cached payload after a write (check-in, quiz completion) so the next mount refetches. */
export function invalidateDashboardData(): void {
  cached = null;
}
