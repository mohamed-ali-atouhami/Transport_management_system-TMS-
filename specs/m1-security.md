# M1 — Security and data integrity

## Objective

Close High/Medium findings in audit section 8: fail-closed auth, passwords, deletion guards, provisioning, safe errors, server-side validation, Cloudinary.

## Prerequisites

M0, M0b. Decisions D1, D2, D3 (ordering), D11.

## PR sequence (one PR each → `tms_v2`)

| PR | Scope | Status |
|----|--------|--------|
| **PR1** | Fail-closed auth (`getActor`, policies, detail pages, shipments list, notifications, layout) | Merged on `tms_v2` |
| **PR2** | One-time passwords + admin reset | Merged on `tms_v2` (`34ed644`) |
| PR3 | `mustChangePassword` enforcement | Pending |
| PR4 | Application deletion guards | Pending |
| PR5 | Idempotent provisioning + webhook | Pending |
| PR6 | `safeAction` + sanitized errors | Pending |
| PR7 | Server-side Zod + throttles | Pending |
| PR8 | Cloudinary hardening | Pending |
| (after PR4) | Delete-rule DB migration on `tms_v2` only | Pending |

## PR1 acceptance

- [x] Merged; local smoke (invite client/driver + change-password gate) passed

## PR2 acceptance

- [x] `randpass` removed from product code
- [x] `generateOneTimePassword` uses `node:crypto`
- [x] Passwords not returned in action `message` strings (`oneTimePassword` + admin dialogs)
- [x] Admin reset on user row menu; cannot reset self
- [x] Email templates escape `name` for HTML
- [x] Tests in `bugfixes.test.ts` + `temporary-password.test.ts`

## Status

PR2 merged on `tms_v2`. Next: **PR3** `mustChangePassword` (branch from `tms_v2`).