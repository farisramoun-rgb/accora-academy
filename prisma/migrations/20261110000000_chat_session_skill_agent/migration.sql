-- Adds the AI tutor's skill + certification-agent columns to ChatSession.
-- Idempotent: safe to run multiple times (guardrails against DB drift; do NOT replace with prisma db push).
ALTER TABLE "ChatSession" ADD COLUMN IF NOT EXISTS "skill" TEXT NOT NULL DEFAULT 'tutor';
ALTER TABLE "ChatSession" ADD COLUMN IF NOT EXISTS "certificationId" TEXT;
