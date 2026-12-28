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
| (c) | Shipment assignment + `notifyAdmins` | Ready for PR (`v2/m2-assignment-notify`) |
| (d) | `status.ts`, `format.ts`, `StatusBadge` | Pending |
| (e) | Prisma-derived entity types + `ActionResult` | Pending |
| (f) | Dead code + stale generated client | Pending |
| (g) | Dependency removals | Pending |
| (h) | Next.js patch | Pending |

## PR (a) acceptance

- [x] `requireDriverProfileId` / `requireClientProfileId` in `rbac.ts` (redirect to `/account-disabled` when role lacks profile id)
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