export interface UserProfile {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role: "ADMIN" | "USER";
  onboarding: boolean;
  streak: number;
  lastActiveAt?: Date | null;
}

export interface UserDashboard {
  user: UserProfile;
  stats: UserStats;
  recentActivity: RecentActivity[];
  achievements: Achievement[];
}

export interface UserStats {
  totalStudyTime: number;
  topicsCompleted: number;
  totalTopics: number;
  examsTaken: number;
  averageScore: number;
  currentStreak: number;
  longestStreak: number;
  flashcardsReviewed: number;
}

export interface RecentActivity {
  id: string;
  type: "lesson" | "exam" | "flashcard" | "note";
  title: string;
  topic?: string;
  score?: number;
  timestamp: Date;
}

export interface Achievement {
  id: string;
  type: string;
  title: string;
  description?: string;
  icon?: string;
  createdAt: Date;
}
