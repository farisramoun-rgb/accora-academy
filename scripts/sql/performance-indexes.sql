-- Performance indexes for the hot read paths (see docs/PERFORMANCE.md).
-- Idempotent: safe to re-run. Indexes are mirrored as @@index in prisma/schema.prisma;
-- this file exists because production schema changes go through raw SQL here, never
-- `prisma migrate dev` / `db push`. CONCURRENTLY avoids write locks on live tables.

CREATE INDEX CONCURRENTLY IF NOT EXISTS "StudyProgress_userId_lastStudied_idx" ON "StudyProgress" ("userId", "lastStudied");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "StudyProgress_userId_score_idx" ON "StudyProgress" ("userId", "score");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "QuestionAttempt_userId_answeredAt_idx" ON "QuestionAttempt" ("userId", "answeredAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "ExamAttempt_userId_completedAt_idx" ON "ExamAttempt" ("userId", "completedAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Notification_userId_createdAt_idx" ON "Notification" ("userId", "createdAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Flashcard_userId_idx" ON "Flashcard" ("userId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Exam_userId_examType_idx" ON "Exam" ("userId", "examType");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Chapter_bookId_order_idx" ON "Chapter" ("bookId", "order");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Topic_chapterId_order_idx" ON "Topic" ("chapterId", "order");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Lesson_topicId_idx" ON "Lesson" ("topicId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Subscription_userId_idx" ON "Subscription" ("userId");
