/**
 * Creates the local test database if missing. Uses DATABASE_URL from .env for credentials,
 * connecting to the "postgres" maintenance database.
 */
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const TEST_DB = "tms_db_test";

function readDatabaseUrlFromEnvFile() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env not found");
  }
  const line = fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .find((l) => l.trimStart().startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL not found in .env");
  let value = line.slice(line.indexOf("=") + 1).trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return value;
}

function maintenanceUrl(devUrl) {
  const url = new URL(devUrl);
  url.pathname = "/postgres";
  // Prisma uses ?schema=public; postgres.js treats unknown query params as GUCs.
  url.search = "";
  return url.toString();
}

const devUrl = readDatabaseUrlFromEnvFile();
const sql = postgres(maintenanceUrl(devUrl), { max: 1 });

try {
  const existing = await sql`
    SELECT 1 FROM pg_database WHERE datname = ${TEST_DB}
  `;
  if (existing.length === 0) {
    await sql.unsafe(`CREATE DATABASE ${TEST_DB}`);
    console.log(`Created database ${TEST_DB}`);
  } else {
    console.log(`Database ${TEST_DB} already exists`);
  }
} finally {
  await sql.end();
}