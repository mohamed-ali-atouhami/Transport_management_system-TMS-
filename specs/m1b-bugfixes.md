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
| (a) | B1, B5, B6, cleanup (dead query, chart tokens, sign-in class) | Ready for PR |
| (b) | B2 client shipment notifications | Pending |
| (c) | B3 wizard suggestions refresh | Pending |
| (d) | B4 notifications paging | Pending |
| (e) | Workflow rules (inactive driver, D20 capacity/transitions, tracking retry, etc.) | Pending |
| (f) | D3/D4 policy (driver cancel, price/contact visibility) | Pending |

## PR (a) acceptance

- [x] B1: list edit keeps vehicle `image`; server skips image column when unchanged
- [x] B5: “Available Now” excludes active vehicles on a planned/ongoing trip covering now
- [x] B6: client request toast/helper text matches immediate tracking number
- [x] Cleanup: remove unused `allTrips` query; drop unused `closedCount` fetch; `--chart-1..5`; sign-in background class defined
- [x] Regression tests for B1 and B5; `npm test` green (73 passed)

## Status

**M1b** started 2026-12-24 on branch `v2/m1b-quick-fixes` (PR a).