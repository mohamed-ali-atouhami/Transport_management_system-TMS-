# M3 — Docker environment

## Objective

Reproducible local Postgres (with pgvector) and an optional container image for the app. Vercel production deploys are unchanged.

## Prerequisites

- [x] M0 (tests, DB guard)
- Docker Desktop (or Docker Engine + Compose v2)

## Deliverables

| Item | Purpose |
|------|---------|
| `compose.yaml` | Postgres 16 + pgvector, named volume, health check, localhost-only port |
| `docker/initdb/01-test-db.sql` | Creates `tms_db_test` on first volume init |
| `src/app/api/health/route.ts` | `{ status, database }` — static app OK + Prisma ping |
| `Dockerfile` + `.dockerignore` | Optional image; `DOCKER_BUILD=1` enables Next standalone |
| `prisma/schema.prisma` | `binaryTargets` includes `debian-openssl-3.0.x` for Linux images |

## Local workflow (database only)

```bash
docker compose up -d
# Set in .env (defaults match compose):
# DATABASE_URL=postgresql://tms:tms@localhost:5432/tms_db?schema=public
# TEST_DATABASE_URL=postgresql://tms:tms@localhost:5432/tms_db_test?schema=public
npm run prisma:migrate
npm run dev
```

If port **5432** is already taken, stop the other Postgres or change the host port in `compose.yaml`.

## Optional app image

```bash
docker build -t tms-app .
docker run --rm -p 3000:3000 --env-file .env.local tms-app
curl http://localhost:3000/api/health
```

Build uses a throwaway `DATABASE_URL`; runtime must supply real Clerk/DB secrets via env file or orchestrator.

## Acceptance

- [x] Fresh clone: `docker compose up -d` → migrate → `npm run dev`
- [x] `GET /api/health` returns 200 when DB is reachable
- [x] `npm run build` **without** `DOCKER_BUILD` (Vercel-style) succeeds
- [x] `npm test` green (111 tests, including health route unit tests)
- [x] No secrets in `Dockerfile` layers (only build placeholder URL)

## Status

- [ ] In progress (`v2/m3-docker`)
- [ ] Done (merged to `tms_v2`)