/**
 * One-off helper: apply the AI tutor migration to the isolated test schema.
 * The test database was created with `db push`, so it has no migration baseline and
 * `prisma migrate deploy` refuses to run (P3005). This uses the app's own Prisma/Neon
 * adapter, which honors `?schema=landing_test` from `.env.test`.
 */
import { config } from "dotenv";
config({ path: ".env.test", override: true });

async function main() {
  const { prisma } = await import("../lib/prisma.ts");

  const statements = [
  `CREATE TABLE IF NOT EXISTS "AiUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'experiential-labs',
    "model" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "providerRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "AiUsage_userId_day_idx" ON "AiUsage"("userId", "day")`,
  `CREATE INDEX IF NOT EXISTS "AiUsage_day_idx" ON "AiUsage"("day")`,
  `CREATE INDEX IF NOT EXISTS "AiUsage_status_createdAt_idx" ON "AiUsage"("status", "createdAt")`,
  `DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE c.conname = 'AiUsage_userId_fkey'
        AND t.relname = 'AiUsage'
        AND n.nspname = current_schema()
    ) THEN
      ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
  END $$`,
  `CREATE TABLE IF NOT EXISTS "AiSetting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "tutorEnabled" BOOLEAN NOT NULL DEFAULT true,
    "model" TEXT NOT NULL DEFAULT 'deepseek-v4.1-flash',
    "fallbackEnabled" BOOLEAN NOT NULL DEFAULT false,
    "fallbackModel" TEXT NOT NULL DEFAULT 'gpt-6-luna',
    "perStudentDailyRequests" INTEGER NOT NULL DEFAULT 30,
    "perStudentDailyTokens" INTEGER NOT NULL DEFAULT 100000,
    "maxInputTokens" INTEGER NOT NULL DEFAULT 4000,
    "maxOutputTokens" INTEGER NOT NULL DEFAULT 1000,
    "globalDailyRequests" INTEGER NOT NULL DEFAULT 500,
    "globalDailyTokens" INTEGER NOT NULL DEFAULT 900000,
    "maxConcurrent" INTEGER NOT NULL DEFAULT 5,
    "requestTimeoutMs" INTEGER NOT NULL DEFAULT 45000,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiSetting_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "AiConcurrencyLease" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiConcurrencyLease_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AiConcurrencyLease_token_key" ON "AiConcurrencyLease"("token")`,
  `CREATE INDEX IF NOT EXISTS "AiConcurrencyLease_expiresAt_idx" ON "AiConcurrencyLease"("expiresAt")`,
];

for (const statement of statements) {
  await prisma.$executeRawUnsafe(statement);
}

console.log("AI tutor tables applied to the test schema.");
await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
