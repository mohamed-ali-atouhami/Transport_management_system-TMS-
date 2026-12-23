# M0b — Database migration baseline

## Objective

Replace `prisma db push` with versioned migrations **without changing any table**. Local test, CI, and Neon `tms-v2` use `migrate deploy`. **Production is not touched** until cutover.

## Prerequisites

- [x] M0 + G1
- [x] Prisma 7: CLI URLs in `prisma.config.ts` (`DATABASE_URL_UNPOOLED` for migrate); schema `datasource` is provider-only; runtime uses `@prisma/adapter-pg` + `DATABASE_URL`
- [x] Production drift recorded on a **temporary Neon branch** (2026-12-21)

## Deliverables

| Item | Location |
|------|-----------|
| Baseline migration | `prisma/migrations/0_init/migration.sql` |
| Lock file | `prisma/migrations/migration_lock.toml` |
| Drift check | `npm run prisma:drift:check` |
| Dev resolve (existing DB) | `npm run prisma:migrate:resolve-init` |
| Test deploy | `npm run prisma:migrate:deploy:test` |
| Integration deploy | `MIGRATE_DEPLOY_ACK=tms-v2 npm run prisma:migrate:deploy:integration` |
| CI | `migrate deploy` + `migrate status` (no `db push`) |

Removed: `npm run prisma:push`. Added: `postinstall` → `prisma generate`.

## Local workflow

1. **Drift** (read-only): `npm run prisma:drift:check` — expect exit 0 on `tms_db` that was maintained with `db push`.
2. **Baseline bookkeeping** (no DDL): `npm run prisma:migrate:resolve-init` on existing local `tms_db`.
3. **Test DB**: `npm run db:ensure-test-db` then `npm run prisma:migrate:deploy:test`.
   - If the test DB already had schema from `db push` (Prisma `P3005`), baseline it once:  
     `node scripts/db-guard.mjs test -- npx prisma migrate resolve --applied 0_init`  
     then re-run `npm run prisma:migrate:deploy:test`.
4. **Status**: `node scripts/db-guard.mjs dev -- npx prisma migrate status` (and `test` for test DB).

## Production drift (read-only, not production itself)

1. In Neon: create a **short-lived branch** from `production` (schema-only or full copy per your P0 practice).
2. On that branch URL only: `DATABASE_URL=... npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code`
3. Record result here:
   - [x] Drift check date: **2026-12-21**
   - [x] Exit code: **0**
   - [x] Notes: Schema-only child of Neon `production` (`m0b-prod-drift-20251221`, project `purple-sound-88566315`); `prisma migrate diff --from-url … --to-schema-datamodel prisma/schema.prisma --exit-code` → no difference; branch deleted same day (expires 2026-12-22).
4. Delete the temporary branch. **Do not** attach it to a Vercel preview.

## Neon `tms-v2` integration database

From empty (or after reset): use branch-scoped `DATABASE_URL` / `DATABASE_URL_UNPOOLED` from Vercel `tms_v2` preview (never production).

If the branch already has schema from `db push` (Prisma `P3005`), baseline once with guarded resolve, then deploy:

```powershell
$env:MIGRATE_DEPLOY_ACK="tms-v2"
# DATABASE_URL (pooled) + DATABASE_URL_UNPOOLED (direct) → Neon branch tms-v2 only
node scripts/db-guard.mjs deploy tms-v2 -- npx prisma migrate resolve --applied 0_init
npm run prisma:migrate:deploy:integration
node scripts/db-guard.mjs deploy tms-v2 -- npx prisma migrate status
```

Greenfield deploy (no existing tables):

```powershell
$env:MIGRATE_DEPLOY_ACK="tms-v2"
# DATABASE_URL + DATABASE_URL_UNPOOLED → tms-v2 branch only
npm run prisma:migrate:deploy:integration
npx prisma migrate status
```

## Equivalence check (migrate vs historical db push)

On a **new** local database: `migrate deploy` produces the same schema as `db push` would:

```powershell
# After deploy to tms_db_test:
node scripts/db-guard.mjs test -- npx prisma migrate diff --from-url $env:TEST_DATABASE_URL --to-schema-datamodel prisma/schema.prisma --exit-code
```

Exit 0 = equivalent to schema file.

## Cutover runbook (production) — do **not** run until section 16 approval

1. Backup / snapshot production (Neon + rollback SHA).
2. On production: `npx prisma migrate resolve --applied 0_init` (bookkeeping only if expanding from existing v1 schema).
3. `npx prisma migrate deploy` for **expand-only** migrations merged after M0b.
4. Verify row counts and app health; keep rollback path.

This milestone does **not** execute steps 1–4.

## Acceptance

- [x] Local `migrate status` clean after `resolve-init` (`tms_db`, 2025-12-21)
- [x] Test DB on `migrate deploy` path (`tms_ci_test` baselined + deploy; schema diff exit 0)
- [x] Local `npm test` — 35 passed, 2 expected fail
- [x] CI workflow uses `migrate deploy` + `migrate status`
- [x] `prisma:push` removed from `package.json`
- [x] Production drift recorded from temp Neon branch (exit 0, 2026-12-21)
- [x] `tms-v2` integration DB on migrate path (2026-12-21: `resolve 0_init` + deploy + status up to date on Neon `tms-v2`)

## Status

**Merged** to `tms_v2` (PR #3, `78730a5`). **CI** [run #13](https://github.com/mohamed-ali-atouhami/Transport_management_system-TMS-/actions/runs/50844952121) **success**; Vercel deployment success on same SHA. **Tag** `v2-m0b` on merge commit. Local sanity re-run 2025-12-21: drift 0, migrate status up to date, `npm test` 35 passed.

**M0b acceptance complete** (2026-12-21): merged PR #3, tag `v2-m0b`, CI green, local sanity, production drift exit 0, Neon `tms-v2` migration history baselined.