-- AlterTable
ALTER TABLE "User" ADD COLUMN     "longestStreak" INTEGER NOT NULL DEFAULT 0;

-- Backfill: existing live streaks shouldn't start below their current value
UPDATE "User" SET "longestStreak" = "streak" WHERE "streak" > "longestStreak";
