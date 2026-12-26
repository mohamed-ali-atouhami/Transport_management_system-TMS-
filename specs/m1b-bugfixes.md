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
| (e) | Workflow rules (inactive driver, D20, issues, capacity, tracking) | Ready for PR (`v2/m1b-workflow-rules`) |
| (f) | D3/D4 policy (driver cancel, price/contact visibility) | Pending |

## PR (e) acceptance

- [x] `createTrip`: rejects driver whose **user** is inactive
- [x] `updateTrip`: **COMPLETED/CANCELLED** trips — notes only (server + TripForm UI lock)
- [x] `issue-rules.ts` + server/UI issue status transitions; issue must exist
- [x] `assignShipmentToTrip`: capacity check when vehicle caps are known (D20)
- [x] `updateShipment`: client change only while **PENDING**
- [x] `allocateUniqueTrackingNumber` helper (client request path)
- [x] Unit + integration tests; `npm test` green (89 passed)

## Status

**M1b PR (a)–(d)** merged. **PR (e)** on branch `v2/m1b-workflow-rules`.