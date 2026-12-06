-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "targetExamDate" TIMESTAMP(3),
ADD COLUMN     "weeklyGoal" INTEGER NOT NULL DEFAULT 5;
