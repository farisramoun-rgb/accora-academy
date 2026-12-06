-- AlterTable
ALTER TABLE "Chapter" ADD COLUMN     "prerequisiteChapterId" TEXT,
ADD COLUMN     "unlockThreshold" INTEGER;

-- AddForeignKey
ALTER TABLE "Chapter" ADD CONSTRAINT "Chapter_prerequisiteChapterId_fkey" FOREIGN KEY ("prerequisiteChapterId") REFERENCES "Chapter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
