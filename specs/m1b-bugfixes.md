# M1b — Existing bugs and workflow corrections

## Objective

Fix verified bugs (B1–B6), workflow gaps, and small cleanup from the TMS v2 audit. Behaviour matches documented use cases; no new security milestone scope.

## Prerequisites

- [x] M0, M0b
- [x] M1 PR1–PR8 + delete-rule on Neon `tms-v2`

Decisions: D3, D4, D16 (part), D20 — plan defaults apply unless noted.

## PR bundles (roadmap)

| PR | Scope | Status |
|----|--------|--------|
| (a) | B1, B5, B6, cleanup | Merged |
| (b) | B2 client shipment notifications | Merged |
| (c) | B3 wizard suggestions refresh | Merged |
| (d) | B4 notifications paging | Merged |
| (e) | Workflow rules (inactive driver, D20, issues, capacity, tracking) | Merged (#27) |
| (f) | D3/D4 policy (driver cancel, price/contact visibility) | Merged |

## PR (e) acceptance

- [x] `createTrip`: rejects driver whose **user** is inactive
- [x] `updateTrip`: **COMPLETED/CANCELLED** trips — notes only (server + TripForm UI lock)
- [x] `issue-rules.ts` + server/UI issue status transitions; issue must exist
- [x] `assignShipmentToTrip`: capacity check when vehicle caps are known (D20)
- [x] `updateShipment`: client change only while **PENDING**
- [x] `allocateUniqueTrackingNumber` helper (client request path)
- [x] Unit + integration tests; `npm test` green (89 passed)

## PR (f) acceptance (D3, D4)

- [x] **D3:** Drivers cannot set trip `CANCELLED` (`driverUpdateTripStatus` + UI: no cancel buttons; prompt to report issue)
- [x] **D4:** Drivers do not see shipment **price** (list + detail) or trip **financials** (total cost, expenses)
- [x] **D4:** Drivers keep client **phone** on shipment detail and trip shipment cards; client **email** hidden
- [x] Admin cancel path unchanged (`updateTripStatus`); lifecycle test updated
- [x] `driver-policy.ts` + policy helpers; unit + integration tests

## Status

**M1b complete** on `tms_v2`: PRs **(a)–(f)** merged. Optional follow-ups: `/list/maintenance` route vs page → **M5**; hands-on `BROWSER_TEST_STEPS.md` step 14 before cutover.

## Deferred (later milestones, not blockers)

| Item | Where it lands |
|------|----------------|
| `/list/maintenance` in `routeAccessMap` with no page yet | **M5** — build maintenance CRUD **or** remove map entry |
| Broader dead code / deps sweep | **M2** |
| Production `Shipment.client` RESTRICT on **main** | **delete-rule release v2.0.1** (plan todo `delete-rule-release`, after cutover window) |
| Per-role E2E + runbooks + cutover rehearsal | **M10** |
| Optional milestone git tags (`m0`, `m1`, `m1b`, …) | Anytime; convention in plan §17, not required for code |