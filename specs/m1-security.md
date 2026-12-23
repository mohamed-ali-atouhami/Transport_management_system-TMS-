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
| **PR3** | `mustChangePassword` enforcement | Merged on `tms_v2` (`135f549`) |
| **PR4** | Application deletion guards | Merged on `tms_v2` (`61e86e8`) |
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

## PR3 acceptance

- [x] `User.mustChangePassword` migration merged; applied on local, test, and Neon `tms-v2` (operator)
- [x] Set on invite and admin reset; cleared in `changePassword` (Clerk + Postgres)
- [x] `getActor` / actions reject flagged users; change-password route exempt
- [x] `scripts/backfill-password-flag.ts` from Clerk metadata
- [x] Tests in `authz.test.ts` and `bugfixes.test.ts`
- [x] Smoke: local + Vercel preview `tms_v2` (invite, reset, OTP dialog, forced change-password)

## PR4 acceptance

- [x] `deleteUser` refuses clients with shipments; message directs admin to deactivate
- [x] `deleteTrip` refuses trips with reported issues (existing shipment/expense guards unchanged)
- [x] Delete confirmation copy on users (FormModal) and trip detail
- [x] Tests in `bugfixes.test.ts` (M1 PR4 deletion guards)
- [x] No schema migration in PR4; delete-rule DB migration remains a separate follow-up

## Preview / Neon operator notes (PR3)

- Test v2 on **Vercel Preview** for branch `tms_v2`, not the GitHub About URL (may be production).
- Empty Neon `tms-v2` → `/account-disabled` until users exist: `backfill-clerk-users.ts` and/or invite on preview.
- No-email users backfilled from Clerk may show `user_<clerkId>@placeholder.local` in the users list; **invite without email** stores `null` (PR5 will align backfill/webhook).

## Status

PR4 merged on `tms_v2`. Next: **PR5** idempotent provisioning + webhook + `scripts/reconcile-users.ts` (branch from `tms_v2`).