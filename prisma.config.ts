import { config as loadEnv } from "dotenv";

loadEnv();

import { defineConfig } from "prisma/config";

/** CLI/migrations: prefer direct URL (Neon); runtime client still uses DATABASE_URL. */
function migrationDatabaseUrl(): string {
  const direct = process.env.DATABASE_URL_UNPOOLED?.trim();
  const pooled = process.env.DATABASE_URL?.trim();
  if (direct) return direct;
  if (pooled) return pooled;
  throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL for Prisma CLI");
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