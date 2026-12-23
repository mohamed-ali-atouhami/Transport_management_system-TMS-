/**
 * Backfill User.mustChangePassword from Clerk publicMetadata.requiresPasswordChange.
 *
 * Usage:
 *   npx tsx scripts/backfill-password-flag.ts
 *   npx tsx scripts/backfill-password-flag.ts --dry-run
 */

import { createClerkClient } from "@clerk/backend";
import { prisma } from "./script-prisma";

if (!process.env.CLERK_SECRET_KEY) {
  console.error("CLERK_SECRET_KEY is required");
  process.exit(1);
}

const dryRun = process.argv.includes("--dry-run");
const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

async function main() {
  console.log(dryRun ? "Dry run — no writes\n" : "Backfilling mustChangePassword from Clerk\n");

  let offset = 0;
  const limit = 100;
  let updated = 0;
  let cleared = 0;
  let skipped = 0;

  while (true) {
    const response = await clerk.users.getUserList({ limit, offset });
    const batch = response.data ?? [];
    if (batch.length === 0) {
      break;
    }

    for (const clerkUser of batch) {
      const requires =
        clerkUser.publicMetadata?.requiresPasswordChange === true;
      const row = await prisma.user.findUnique({
        where: { id: clerkUser.id },
        select: { mustChangePassword: true },
      });

      if (!row) {
        skipped++;
        continue;
      }

      if (row.mustChangePassword === requires) {
        continue;
      }

      if (dryRun) {
        console.log(
          `Would set ${clerkUser.id} mustChangePassword=${requires}`,
        );
      } else {
        await prisma.user.update({
          where: { id: clerkUser.id },
          data: { mustChangePassword: requires },
        });
      }

      if (requires) {
        updated++;
      } else {
        cleared++;
      }
    }

    if (batch.length < limit) {
      break;
    }
    offset += limit;
  }

  console.log(
    `\nDone. Set true: ${updated}, set false: ${cleared}, skipped (no Postgres row): ${skipped}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });