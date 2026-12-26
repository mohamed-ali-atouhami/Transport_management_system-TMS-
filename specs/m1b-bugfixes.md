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
| (a) | B1, B5, B6, cleanup (dead query, chart tokens, sign-in class) | Merged |
| (b) | B2 client shipment notifications | Merged |
| (c) | B3 wizard suggestions refresh | Merged |
| (d) | B4 notifications paging | Ready for PR (`v2/m1b-notifications-paging`) |
| (e) | Workflow rules (inactive driver, D20 capacity/transitions, tracking retry, etc.) | Pending |
| (f) | D3/D4 policy (driver cancel, price/contact visibility) | Pending |

## PR (a) acceptance

- [x] B1: list edit keeps vehicle `image`; server skips image column when unchanged
- [x] B5: “Available Now” excludes active vehicles on a planned/ongoing trip covering now
- [x] B6: client request toast/helper text matches immediate tracking number
- [x] Cleanup: remove unused `allTrips` query; drop unused `closedCount` fetch; `--chart-1..5`; sign-in background class defined
- [x] Regression tests for B1 and B5; `npm test` green (73 passed)

## PR (b) acceptance

- [x] Shared helper `notifyClientsOnTripShipmentMove` (one notice per client, only their tracking numbers)
- [x] `updateTripStatus` (admin) and `driverUpdateTripStatus` notify on in transit / delivered / trip cancel
- [x] Type `SHIPMENT`; link to shipment detail (or list if several)
- [x] Tests: unit copy + integration B2; `npm test` green (77 passed)

## PR (c) acceptance

- [x] Driver/vehicle suggestions refetch when `dateStart` / `dateEnd` key changes
- [x] Changing dates on step 1 clears prior driver/vehicle picks before step 2
- [x] Unit test for `suggestionDateKey`; `npm test` green (79 passed)

## PR (d) acceptance

- [x] Notifications use shared `Pagination` with `?page=` URL (same as list pages) + `pageSize={NOTIFICATIONS_PER_PAGE}`
- [x] Past-end `?page=` clamped via `hrefIfPagePastEnd` (parity with list `redirectIfPagePastEnd`)
- [x] Page size `NOTIFICATIONS_PER_PAGE` (20), aligned with server schema
- [x] Trip type filter schema uses `TRIP_UPDATE` (matches Prisma + UI)
- [x] Integration test for paging; `npm test` green

## Status

**M1b PR (a)–(c)** merged. **PR (d)** on branch `v2/m1b-notifications-paging`.