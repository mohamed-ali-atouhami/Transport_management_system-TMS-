/**
 * Read-only Clerk ↔ Postgres reconciliation (M1 PR1 operator check).
 * Does not modify Clerk or the database.
 *
 * Usage (integration / preview):
 *   node scripts/db-guard.mjs deploy tms-v2 -- node scripts/reconcile-users-readonly.mjs
 * Or local dev DB:
 *   node scripts/db-guard.mjs dev -- node scripts/reconcile-users-readonly.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createClerkClient } from "@clerk/backend";
import { PrismaClient } from "@prisma/client";

function loadDotEnv(root) {
  for (const file of [".env", ".env.local"]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const i = trimmed.indexOf("=");
      if (i === -1) continue;
      const key = trimmed.slice(0, i).trim();
      if (process.env[key] !== undefined) continue;
      let value = trimmed.slice(i + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

function normalizeRole(value) {
  if (typeof value !== "string") return undefined;
  const r = value.toLowerCase();
  if (r === "admin" || r === "driver" || r === "client") return r;
  return undefined;
}

const root = process.cwd();
loadDotEnv(root);

const secret = process.env.CLERK_SECRET_KEY?.trim();
if (!secret) {
  console.error("CLERK_SECRET_KEY is required");
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
const clerk = createClerkClient({ secretKey: secret });

try {
  const dbUsers = await prisma.user.findMany({
    select: { id: true, role: true, isActive: true, email: true, name: true },
  });
  const dbById = new Map(dbUsers.map((u) => [u.id, u]));

  const clerkUsers = [];
  let offset = 0;
  const limit = 100;
  for (;;) {
    const page = await clerk.users.getUserList({ limit, offset });
    clerkUsers.push(...page.data);
    if (page.data.length < limit) break;
    offset += limit;
  }

  const clerkById = new Map(clerkUsers.map((u) => [u.id, u]));

  const clerkWithoutRow = [];
  const rowWithoutClerk = [];
  const roleMismatches = [];

  for (const cu of clerkUsers) {
    const row = dbById.get(cu.id);
    const claim = normalizeRole(cu.publicMetadata?.role);
    if (!row) {
      clerkWithoutRow.push({
        id: cu.id,
        email: cu.emailAddresses[0]?.emailAddress ?? null,
        claim,
      });
      continue;
    }
    const rowRole = normalizeRole(row.role);
    if (claim && rowRole && claim !== rowRole) {
      roleMismatches.push({
        id: cu.id,
        email: row.email,
        claim,
        rowRole,
        isActive: row.isActive,
      });
    }
  }

  for (const row of dbUsers) {
    if (!clerkById.has(row.id)) {
      rowWithoutClerk.push({
        id: row.id,
        email: row.email,
        role: normalizeRole(row.role),
        isActive: row.isActive,
      });
    }
  }

  const host = (() => {
    try {
      return new URL(databaseUrl).hostname;
    } catch {
      return "(invalid url)";
    }
  })();

  console.log("=== User reconciliation (read-only) ===");
  console.log(`Database host: ${host}`);
  console.log(`Clerk users: ${clerkUsers.length}`);
  console.log(`Postgres User rows: ${dbUsers.length}`);
  console.log("");

  const issues =
    clerkWithoutRow.length + rowWithoutClerk.length + roleMismatches.length;

  if (clerkWithoutRow.length) {
    console.log("Clerk user has NO Postgres row (would hit /account-disabled after PR1):");
    for (const x of clerkWithoutRow) {
      console.log(`  - ${x.id}  claim=${x.claim ?? "?"}  email=${x.email ?? "—"}`);
    }
    console.log("");
  }

  if (rowWithoutClerk.length) {
    console.log("Postgres row has NO Clerk user (orphan row):");
    for (const x of rowWithoutClerk) {
      console.log(`  - ${x.id}  role=${x.role}  active=${x.isActive}  email=${x.email ?? "—"}`);
    }
    console.log("");
  }

  if (roleMismatches.length) {
    console.log("Role mismatch (Clerk publicMetadata.role vs Postgres User.role):");
    for (const x of roleMismatches) {
      console.log(`  - ${x.id}  claim=${x.claim}  db=${x.rowRole}  email=${x.email ?? "—"}`);
    }
    console.log("");
  }

  if (issues === 0) {
    console.log("OK: No reconciliation issues found.");
    process.exit(0);
  }

  console.log(
    `Found ${issues} issue(s). Fix before real users rely on preview, or merge PR1 anyway and fix data before they sign in.`,
  );
  process.exit(2);
} finally {
  await prisma.$disconnect();
}