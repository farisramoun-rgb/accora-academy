-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AchievementType" ADD VALUE 'TOPICS_50';
ALTER TYPE "AchievementType" ADD VALUE 'PROBLEMS_1000';
ALTER TYPE "AchievementType" ADD VALUE 'TOPIC_MASTERED';
ALTER TYPE "AchievementType" ADD VALUE 'FIRST_MOCK_EXAM';
ALTER TYPE "AchievementType" ADD VALUE 'MOCK_PASS';
ALTER TYPE "AchievementType" ADD VALUE 'MOCK_SPEED';
ALTER TYPE "AchievementType" ADD VALUE 'HALFWAY_TOPICS';

