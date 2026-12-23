/**
 * Backfill: upsert all Clerk users into Postgres (idempotent).
 *
 * Usage:
 *   npx tsx scripts/backfill-clerk-users.ts
 *   npm run backfill:users
 */

import { createClerkClient } from "@clerk/backend";
import {
  provisionInputFromClerkApiUser,
  upsertProvisionedUser,
} from "../src/lib/services/user-provisioning";
import { prisma } from "./script-prisma";

if (!process.env.CLERK_SECRET_KEY) {
  console.error("CLERK_SECRET_KEY is required");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const clerk = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

async function main() {
  console.log("Starting Clerk → Postgres backfill (upsert)…\n");

  const allUsers: Awaited<ReturnType<typeof clerk.users.getUserList>>["data"] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const response = await clerk.users.getUserList({ limit, offset });
    if (!response.data?.length) break;
    allUsers.push(...response.data);
    if (response.data.length < limit) break;
    offset += limit;
  }

  console.log(`Clerk users: ${allUsers.length}\n`);

  let created = 0;
  let updated = 0;
  let errors = 0;

  for (const clerkUser of allUsers) {
    try {
      const input = provisionInputFromClerkApiUser(clerkUser);
      const { created: wasCreate } = await upsertProvisionedUser(input);
      if (wasCreate) {
        console.log(`Created: ${input.name} (${input.email ?? "no email"}) — ${input.role}`);
        created++;
      } else {
        console.log(`Updated: ${input.name} (${input.id})`);
        updated++;
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Error for ${clerkUser.id}: ${message}`);
      errors++;
    }
  }

  console.log("\n" + "=".repeat(50));
  console.log("Backfill summary");
  console.log(`  Created: ${created}`);
  console.log(`  Updated: ${updated}`);
  console.log(`  Errors:  ${errors}`);
  console.log(`  Total:   ${allUsers.length}`);
  console.log("=".repeat(50));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());