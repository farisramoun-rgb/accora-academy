-- AlterEnum: Plan FREE/PRO/ENTERPRISE -> STARTER/PRO/ELITE/UNLIMITED
-- Existing rows are remapped: FREE -> STARTER, ENTERPRISE -> UNLIMITED, PRO unchanged.
BEGIN;
CREATE TYPE "Plan_new" AS ENUM ('STARTER', 'PRO', 'ELITE', 'UNLIMITED');

ALTER TABLE "Subscription" ALTER COLUMN "plan" DROP DEFAULT;

ALTER TABLE "Subscription" ALTER COLUMN "plan" TYPE "Plan_new" USING (
  CASE "plan"::text
    WHEN 'FREE' THEN 'STARTER'
    WHEN 'ENTERPRISE' THEN 'UNLIMITED'
    ELSE "plan"::text
  END
)::"Plan_new";

ALTER TABLE "PricingPlan" ALTER COLUMN "planKey" TYPE "Plan_new" USING (
  CASE "planKey"::text
    WHEN 'FREE' THEN 'STARTER'
    WHEN 'ENTERPRISE' THEN 'UNLIMITED'
    ELSE "planKey"::text
  END
)::"Plan_new";

ALTER TYPE "Plan" RENAME TO "Plan_old";
ALTER TYPE "Plan_new" RENAME TO "Plan";
DROP TYPE "Plan_old";

ALTER TABLE "Subscription" ALTER COLUMN "plan" SET DEFAULT 'STARTER';
COMMIT;

-- AlterTable
ALTER TABLE "Topic" ADD COLUMN     "contentAr" TEXT,
ADD COLUMN     "richContentAr" JSONB,
ADD COLUMN     "titleAr" TEXT;

-- CreateTable
CREATE TABLE "UserCertificationAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "certificationId" TEXT NOT NULL,
    "bookId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserCertificationAccess_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserCertificationAccess_userId_certificationId_key" ON "UserCertificationAccess"("userId", "certificationId");

-- AddForeignKey
ALTER TABLE "UserCertificationAccess" ADD CONSTRAINT "UserCertificationAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCertificationAccess" ADD CONSTRAINT "UserCertificationAccess_certificationId_fkey" FOREIGN KEY ("certificationId") REFERENCES "Certification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCertificationAccess" ADD CONSTRAINT "UserCertificationAccess_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
