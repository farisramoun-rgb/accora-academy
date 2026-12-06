-- CreateEnum
CREATE TYPE "ProblemType" AS ENUM ('CONCEPTUAL', 'CALCULATION');

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "weeklyProblemGoal" INTEGER NOT NULL DEFAULT 150;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "problemType" "ProblemType";

-- AlterTable
ALTER TABLE "QuestionAttempt" ADD COLUMN     "timeSpentSeconds" INTEGER;

