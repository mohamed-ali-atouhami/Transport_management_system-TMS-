# M2 — Architecture improvements

## Objective

Remove duplication and dead weight without behaviour changes. Lifecycle and authorization tests stay green.

## Prerequisites

- [x] M1, M1b on `tms_v2`

## PR bundles (roadmap)

| PR | Scope | Status |
|----|--------|--------|
| (a) | Shared profile guards + dashboard/list pages use them | Merged (#30) |
| (b) | `transitionTrip` service | Merged (#31) |
| (c) | Shipment assignment + `notifyAdmins` | Merged (#32) |
| (d) | `lib/display/*`, `StatusBadge` | Merged (#33) |
| (e) | Prisma-derived entity types + `ActionResult` | Merged (#34) |
| (f) | Dead code + stale generated client + `lib/auth`, `lib/domain` | Merged (#35) |
| (g) | Dependency removals | Merged (#36) |
| (h) | Next.js patch | Ready for PR (`v2/m2-next-patch`) |

## PR (a) acceptance

- [x] `requireDriverProfileId` / `requireClientProfileId` in `auth/rbac.ts` (redirect to `/account-disabled` when role lacks profile id)
- [x] `dashboard-profiles.ts` — shared load for driver/client dashboards
- [x] Driver/client dashboards; trips & shipments lists use profile helpers (no inline “profile not found” blocks)
- [x] Admin/drivers/clients lists unchanged behaviour via `requirePageActor`
- [x] `test/Units/rbac-profile-ids.test.ts`; **97** tests green

## PR (b) acceptance

- [x] `src/lib/services/trip-transition.ts` — shared transaction + shipment workflow + role rules
- [x] `updateTripStatus` / `driverUpdateTripStatus` call service; keep distinct notification copy
- [x] Driver D3 cancel block and ownership enforced in service
- [x] `test/Units/trip-transition.test.ts`; full `npm test` green

## PR (c) acceptance

- [x] `assignPendingShipmentToTrip` in `src/lib/services/shipment-assignment.ts` (capacity, status, `syncTripTotalCost` in transaction)
- [x] `notifyAdmins` in `create-notification.ts`; used in trip status, issue report, shipment request
- [x] `assignShipmentToTrip` action delegates to service + client notification
- [x] `test/Units/notify-admins.test.ts`; full `npm test` green

## PR (d) acceptance

- [x] `src/lib/display/status.ts` — domains (trip, shipment, vehicle, driver, issue, priority, issue-severity); tailwind + shadcn mappings; `formatStatusLabel`, `shipmentStatusIcon`
- [x] `src/lib/display/format.ts` — `formatCurrency`, `formatDurationMinutes`
- [x] `src/components/StatusBadge.tsx` — `display: "tailwind" | "shadcn"`
- [x] Detail pages and client cards use shared helpers; admin list tables use `StatusBadge` (no local `getStatusBadgeVariant`)
- [x] `test/Units/status.test.ts`; full `npm test` green
- [x] `src/lib/display/` + `src/lib/cloudinary/` (move-only for Cloudinary modules; same logic)

## `src/lib` layout (planned)

Keep at **`lib/` root:** `prisma.ts`, `utils.ts` (Next/shadcn convention).

| When | Folder | Move from `lib/` root (move + update imports; no behaviour change) |
|------|--------|----------------------------------------------------------------------|
| **M2 (d)** — done on `v2/m2-status-format` | `display/` | `status.ts`, `format.ts` → `display/`; + `StatusBadge` in `components/` |
| **M2 (d)** — done | `cloudinary/` | `cloudinary.ts` → `signature.ts`; `cloudinary-upload.ts` → `upload-policy.ts`; `image-validation.ts` |
| **M2 (f)** — done on `v2/m2-dead-code-layout` | `auth/` | `rbac.ts`, `policies.ts`, `driver-policy.ts`, `temporary-password.ts` |
| **M2 (f)** — done | `domain/` | `trip-rules.ts`, `shipment-status.ts`, `issue-rules.ts`, `shipment-capacity.ts`, `vehicle-availability.ts`, `tracking-number.ts`, `trip-wizard-suggestions.ts`, `trip-client-notifications.ts` |
| **M2 (e)** (optional, with types/`ActionResult`) | `actions-core/` | `safe-action.ts`, `parse-action-input.ts`, `action-throttle.ts`, `FormValidationSchema.ts` |
| **M4** | `list/` | `list-query.ts`, `dashboard-profiles.ts`, `settings.ts`; consider `date-input.ts` → `display/` |
| **M5** | `notifications/` | `create-notification.ts`, `email.ts`, `escape-html.ts` |

Existing: `actions/`, `services/` — unchanged. Orchestration stays in `services/`; pure rules in `domain/` after (f).

## PR (e) acceptance

- [x] `src/types/entities.ts` — Prisma `include` constants + list row types (`TripListItem`, `ShipmentListItem`, driver/client/vehicle/issue)
- [x] `src/types/action-result.ts` — `FormActionState`, `FormActionResult`, `MessageActionResult`, helpers
- [x] Admin list pages + tables + `*Actions` use shared entity types (no hand-copied row types)
- [x] Form server actions use `FormActionState` instead of local `CurrentState`; several `any` update payloads typed with Prisma
- [x] `test/Units/action-result.test.ts`; full `npm test` green

## PR (f) acceptance

- [x] Delete stale `src/generated/prisma` (app uses `@prisma/client` from `prisma/schema.prisma` only); remove `eslintConfig.ignorePatterns` entry
- [x] `src/lib/auth/` — `rbac`, `policies`, `driver-policy`, `temporary-password` (imports `@/lib/auth/...`)
- [x] `src/lib/domain/` — trip/shipment/issue rules, capacity, availability, tracking, wizard suggestions, trip client notifications (imports `@/lib/domain/...`)
- [x] No duplicate modules at former `lib/` root paths; full `npm test` green

## PR (g) acceptance

- [x] Remove unused: `@tanstack/react-query`, devtools, `@tanstack/react-table`, `next-cloudinary`, `postgres`, `@neon/env`, `@neon/config`
- [x] `AppProviders` — `ThemeProvider` + `Toaster` only (no React Query)
- [x] `scripts/ensure-test-database.mjs` uses `pg` (already a dependency); remove root `neon.ts` tied to `@neon/config`
- [x] `npm test` and production `npm run build` green

## PR (h) acceptance

- [x] `next` and `eslint-config-next` **16.0.10 → 16.0.11** (latest `16.0.x` patch; stays within `@clerk/nextjs` peer range)
- [x] `npm test` (**109**) and `npm run build` green
- Note: **16.5.x** fails Turbopack build with current `@clerk/nextjs` (`Server Actions must be async` in Clerk’s bundle); revisit with a Clerk bump outside M2

## M2 complete (after PR h merges)

Roadmap bundles **(a)–(h)** done when **(h)** is on `tms_v2`. Next milestone: **M3** (Docker) per plan.