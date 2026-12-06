export interface StudyProgress {
  id: string;
  topicId: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "MASTERED";
  score?: number;
  timeSpent: number;
  lastStudied?: Date;
}

export interface Certification {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  color?: string;
  books?: Book[];
  chapters: Chapter[];
}

export interface Book {
  id: string;
  title: string;
  slug: string;
  description?: string;
  order: number;
  isPublished: boolean;
  chapters: Chapter[];
}

export interface Chapter {
  id: string;
  title: string;
  slug: string;
  description?: string;
  order: number;
  isPublished: boolean;
  topics: Topic[];
}

export interface Topic {
  id: string;
  title: string;
  slug: string;
  content?: string;
  order: number;
  isPublished: boolean;
  lessons: Lesson[];
  progress?: StudyProgress;
}

export interface Lesson {
  id: string;
  title: string;
  content: string;
  type: "TEXT" | "VIDEO" | "PDF" | "INTERACTIVE";
  order: number;
  duration?: number;
}

export interface StudyStats {
  totalTime: number;
  topicsCompleted: number;
  totalTopics: number;
  completionPercentage: number;
  weeklyProgress: { day: string; minutes: number }[];
}

export interface Bookmark {
  id: string;
  topicId: string;
  topic: Topic;
  createdAt: Date;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  topicId?: string;
  createdAt: Date;
  updatedAt: Date;
}
