/**
 * Read-only Clerk ↔ Postgres user reconciliation (M1 PR5).
 * Does not modify Clerk or the database.
 *
 * Usage:
 *   npx tsx scripts/reconcile-users.ts
 *   node scripts/db-guard.mjs deploy tms-v2 -- npx tsx scripts/reconcile-users.ts
 */

import { createClerkClient } from "@clerk/backend";
import type { UserRole } from "@prisma/client";
import { roleFromClerkMetadata } from "../src/lib/services/user-provisioning";
import { prisma } from "./script-prisma";

if (!process.env.CLERK_SECRET_KEY) {
  console.error("CLERK_SECRET_KEY is required");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

const PLACEHOLDER_SUFFIX = "@placeholder.local";

function clerkRole(clerkUser: { publicMetadata?: Record<string, unknown> }): UserRole {
  return roleFromClerkMetadata(clerkUser.publicMetadata);
}

async function main() {
  console.log("Clerk ↔ Postgres reconciliation (read-only)\n");

  const clerkUsers: Awaited<ReturnType<typeof clerk.users.getUserList>>["data"] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const response = await clerk.users.getUserList({ limit, offset });
    if (!response.data?.length) break;
    clerkUsers.push(...response.data);
    if (response.data.length < limit) break;
    offset += limit;
  }

  const dbUsers = await prisma.user.findMany({
    select: { id: true, role: true, email: true, isActive: true, name: true },
  });

  const clerkById = new Map(clerkUsers.map((u) => [u.id, u]));
  const dbById = new Map(dbUsers.map((u) => [u.id, u]));

  const onlyInClerk: { id: string; label: string }[] = [];
  const onlyInPostgres: { id: string; label: string }[] = [];
  const roleMismatch: { id: string; clerk: UserRole; postgres: UserRole }[] = [];
  const placeholderEmails: { id: string; email: string }[] = [];

  for (const cu of clerkUsers) {
    const row = dbById.get(cu.id);
    const label =
      [cu.firstName, cu.lastName].filter(Boolean).join(" ") ||
      cu.username ||
      cu.id;
    if (!row) {
      onlyInClerk.push({ id: cu.id, label });
      continue;
    }
    const expected = clerkRole(cu);
    if (row.role !== expected) {
      roleMismatch.push({ id: cu.id, clerk: expected, postgres: row.role });
    }
  }

  for (const row of dbUsers) {
    if (!clerkById.has(row.id)) {
      onlyInPostgres.push({ id: row.id, label: row.name });
    }
    if (row.email?.endsWith(PLACEHOLDER_SUFFIX)) {
      placeholderEmails.push({ id: row.id, email: row.email });
    }
  }

  const inactiveInDbButInClerk = dbUsers.filter(
    (row) => !row.isActive && clerkById.has(row.id),
  );

  console.log(`Clerk users:    ${clerkUsers.length}`);
  console.log(`Postgres users: ${dbUsers.length}\n`);

  if (onlyInClerk.length === 0 && onlyInPostgres.length === 0 && roleMismatch.length === 0) {
    console.log("OK — no missing rows or role mismatches.");
  } else {
    if (onlyInClerk.length > 0) {
      console.log(`Only in Clerk (${onlyInClerk.length}):`);
      for (const entry of onlyInClerk) {
        console.log(`  - ${entry.id}  ${entry.label}`);
      }
      console.log("");
    }
    if (onlyInPostgres.length > 0) {
      console.log(`Only in Postgres (${onlyInPostgres.length}):`);
      for (const entry of onlyInPostgres) {
        console.log(`  - ${entry.id}  ${entry.label}`);
      }
      console.log("");
    }
    if (roleMismatch.length > 0) {
      console.log(`Role mismatch (${roleMismatch.length}):`);
      for (const entry of roleMismatch) {
        console.log(
          `  - ${entry.id}  Clerk=${entry.clerk}  Postgres=${entry.postgres}`,
        );
      }
      console.log("");
    }
  }

  if (placeholderEmails.length > 0) {
    console.log(
      `Placeholder emails in Postgres (${placeholderEmails.length}) — run backfill after PR5 or set email to null manually:`,
    );
    for (const entry of placeholderEmails.slice(0, 20)) {
      console.log(`  - ${entry.id}  ${entry.email}`);
    }
    if (placeholderEmails.length > 20) {
      console.log(`  … and ${placeholderEmails.length - 20} more`);
    }
    console.log("");
  }

  if (inactiveInDbButInClerk.length > 0) {
    console.log(
      `Inactive in Postgres but still in Clerk (${inactiveInDbButInClerk.length}) — expected after user.deleted webhook:`,
    );
    for (const row of inactiveInDbButInClerk.slice(0, 10)) {
      console.log(`  - ${row.id}  ${row.name}`);
    }
    if (inactiveInDbButInClerk.length > 10) {
      console.log(`  … and ${inactiveInDbButInClerk.length - 10} more`);
    }
    console.log("");
  }

  const issues =
    onlyInClerk.length + onlyInPostgres.length + roleMismatch.length;
  process.exit(issues > 0 ? 1 : 0);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());