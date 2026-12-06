-- AlterTable
ALTER TABLE "Certification" ADD COLUMN     "difficulty" TEXT,
ADD COLUMN     "eligibility" TEXT,
ADD COLUMN     "examSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "passRate" INTEGER,
ADD COLUMN     "studyHours" INTEGER;

