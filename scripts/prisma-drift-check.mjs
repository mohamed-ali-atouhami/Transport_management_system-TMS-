/**
 * Read-only drift check: live database vs prisma/schema.prisma (M0b).
 * Exit 0 = no drift; non-zero = drift or error.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const schemaPath = path.join(root, "prisma", "schema.prisma");

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }
  for (const file of [".env", ".env.local"]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("DATABASE_URL=")) continue;
      let value = trimmed.slice("DATABASE_URL=".length).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value;
    }
  }
  throw new Error("DATABASE_URL is not set");
}

const label = process.argv[2] ?? "local";
const databaseUrl = loadDatabaseUrl();

const result = spawnSync(
  "npx",
  [
    "prisma",
    "migrate",
    "diff",
    "--from-config-datasource",
    "--to-schema-datamodel",
    schemaPath,
    "--exit-code",
  ],
  {
    stdio: "inherit",
    shell: process.platform === "win32",
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl, DATABASE_URL_UNPOOLED: databaseUrl },
  },
);

if (result.status === 0) {
  console.log(`Drift check (${label}): no difference between database and schema.`);
} else if (result.status === 2) {
  console.error(`Drift check (${label}): schema drift detected.`);
} else {
  console.error(`Drift check (${label}) failed (exit ${result.status ?? "unknown"}).`);
}

process.exit(result.status ?? 1);