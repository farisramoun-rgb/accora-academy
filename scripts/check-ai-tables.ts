/**
 * Read-only check: does the database behind an env file have the AI tutor tables?
 *
 *   pnpm exec tsx scripts/check-ai-tables.ts .env.production
 *
 * Prints the schema and whether AiUsage / AiSetting / AiConcurrencyLease exist.
 * Never writes and never prints the connection string.
 */
import { config } from "dotenv";

async function main() {
  const envFile = process.argv[2] ?? ".env.local";
  config({ path: envFile, override: true });

  const { prisma } = await import("../lib/prisma.ts");

  const rows = await prisma.$queryRaw<
    Array<{ table_schema: string; table_name: string }>
  >`
    SELECT table_schema::text AS table_schema, table_name::text AS table_name
    FROM information_schema.tables
    WHERE table_name IN ('AiUsage', 'AiSetting', 'AiConcurrencyLease')
    ORDER BY table_schema, table_name
  `;

  const schema = await prisma.$queryRaw<Array<{ current_schema: string }>>`
    SELECT current_schema()::text AS current_schema
  `;

  console.log(`Env file: ${envFile}`);
  console.log(`Current schema: ${schema[0]?.current_schema ?? "unknown"}`);
  for (const table of ["AiUsage", "AiSetting", "AiConcurrencyLease"]) {
    const present = rows.filter((row) => row.table_name === table);
    console.log(
      `  ${table}: ${present.length > 0 ? present.map((row) => row.table_schema).join(", ") : "MISSING"}`,
    );
  }

  const foreignKeys = await prisma.$queryRaw<Array<{ schema: string; name: string }>>`
    SELECT n.nspname::text AS schema, c.conname::text AS name
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE c.conname = 'AiUsage_userId_fkey'
    ORDER BY n.nspname
  `;
  console.log(
    `  AiUsage FK: ${foreignKeys.length > 0 ? foreignKeys.map((row) => row.schema).join(", ") : "MISSING"}`,
  );

  const testUsers = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count FROM "User" WHERE email = 'ai-limits-test@accora.test'
  `;
  const usageRows = await prisma.$queryRaw<Array<{ count: bigint; pending: bigint }>>`
    SELECT COUNT(*)::bigint AS count,
           COUNT(*) FILTER (WHERE status = 'PENDING')::bigint AS pending
    FROM "AiUsage"
  `;
  console.log(`  leftover test user: ${testUsers[0]?.count ?? 0}`);
  console.log(
    `  AiUsage rows: ${usageRows[0]?.count ?? 0} (PENDING: ${usageRows[0]?.pending ?? 0})`,
  );

  const sample = await prisma.$queryRaw<
    Array<{
      id: string;
      userId: string;
      day: string;
      status: string;
      totalTokens: number;
      createdAt: Date;
      hasUser: boolean;
    }>
  >`
    SELECT u."id", u."userId", u."day", u."status", u."totalTokens", u."createdAt",
           (usr."id" IS NOT NULL) AS "hasUser"
    FROM "AiUsage" u
    LEFT JOIN "User" usr ON usr."id" = u."userId"
    ORDER BY u."createdAt" DESC
    LIMIT 20
  `;
  for (const row of sample) {
    console.log(
      `    ${row.createdAt.toISOString()} user=${row.hasUser ? row.userId : "ORPHAN"} day=${row.day} status=${row.status} tokens=${row.totalTokens}`,
    );
  }

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
