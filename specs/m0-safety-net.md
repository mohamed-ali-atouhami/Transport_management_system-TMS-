# M0 — Project safety and testing foundation

## Objective

Make it impossible for tests to touch a non-test database; add CI; record proxy/auth characterization. No intentional production behaviour changes.

## Guard rules (G1)

- `TEST_DATABASE_URL` is required for `npm test`, Vitest, and Playwright.
- Test URL must be local (`localhost`, `127.0.0.1`, `::1`).
- Database name must end with `_test` and must not be `tms_db`.
- Neon-shaped hosts (`*.neon.tech`) are refused.
- `DATABASE_URL` / `DATABASE_URL_UNPOOLED` are overwritten from `TEST_DATABASE_URL` in test setup (exported production URLs in the shell cannot win).
- Development commands (`prisma:migrate`, drift check, `resolve-init`) use `scripts/db-guard.mjs dev` (`.env` `DATABASE_URL` wins over inherited shell) and refuse non-local hosts.
- Test schema apply (M0b+): `npm run prisma:migrate:deploy:test` — see `specs/m0b-migration-baseline.md`.

## G1 evidence

| Check | Result |
|--------|--------|
| `test/Units/db-guard.test.ts` | **10 passed** |
| `node scripts/db-guard.mjs test` with unset `TEST_DATABASE_URL` (no `.env`) | exit **1** |
| `npm run test:unit` | **28 passed** |
| `npm run typecheck` | pass |

## Phase B baseline (local, 2026-12-21)

| Step | Result |
|------|--------|
| `npm run db:ensure-test-db` | created `tms_db_test` |
| `npm run prisma:migrate:deploy:test` | migrations applied to test DB |
| `npm test` | **8 files**, **34 passed**, **2 expected fail** (authz characterization) |
| `npm run test:e2e` | **3 passed**, **1 skipped** (D12 signed-in block) |

Environment: local Postgres `tms_user@localhost:5432`, `TEST_DATABASE_URL` → `tms_db_test`.

## CI (`.github/workflows/ci.yml`)

- Triggers: `push`/`PR` to `tms_v2`, `v2/**`, PRs to `main`.
- Postgres 16 service, database `tms_ci_test`, guard → typecheck → tests → Playwright.
- **Lint omitted:** full-repo `eslint` has pre-existing errors; not part of M0 gate.
- **Playwright on CI:** runs only when GitHub repo secrets `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` + `CLERK_SECRET_KEY` (Clerk **test** keys) are set; otherwise skipped (fake keys make Clerk throw “Publishable key not valid”). Local `npm run test:e2e` uses `.env`. Signed-in block still skipped per D12.

Verify on GitHub after push to `tms_v2`.

## Deliverables

- [x] Phase A — guard + unit tests
- [x] Phase B — local baseline recorded
- [x] Phase C — fixtures, proxy tests, authz characterization, CI, `.env.example`, `svix`, README testing notes

## Status

**M0 complete locally.** Branch `v2/m0-safety-net` (commit `2a8ee83`) — merge PR into `tms_v2` (direct push blocked by ruleset), then confirm GitHub Actions green.