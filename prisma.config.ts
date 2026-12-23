import { config as loadEnv } from "dotenv";

loadEnv();

import { defineConfig } from "prisma/config";

/**
 * CLI/migrations: prefer direct URL (Neon). Runtime client still uses DATABASE_URL from the schema.
 * `prisma generate` does not connect; Vercel/npm postinstall often runs before env vars exist.
 */
function migrationDatabaseUrl(): string {
  const direct = process.env.DATABASE_URL_UNPOOLED?.trim();
  const pooled = process.env.DATABASE_URL?.trim();
  if (direct) return direct;
  if (pooled) return pooled;
  return "postgresql://build:build@127.0.0.1:5432/build?schema=public";
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationDatabaseUrl(),
  },
});