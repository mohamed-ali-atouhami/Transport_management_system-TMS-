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
| **PR5** | Idempotent provisioning + webhook + reconcile script | Merged on `tms_v2` (#16, docs #17) |
| **PR6** | `safeAction` + sanitized errors | Merged on `tms_v2` (#18) |
| **PR7** | Server-side Zod + throttles | Merged on `tms_v2` (#19) |
| **PR8** | Cloudinary hardening | Merged on `tms_v2` (#20) |
| **Delete-rule** | `Shipment.client` ON DELETE RESTRICT migration | Merged on `tms_v2` + Neon `tms-v2` |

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

## PR5 acceptance

- [x] `src/lib/services/user-provisioning.ts` — upsert, Clerk payload helpers, deactivate, Clerk delete tolerance
- [x] `inviteUser` / `assignUserRole` use provisioning; invite compensates Clerk on Postgres failure
- [x] `deleteUser` deletes Clerk first; tolerates already-removed Clerk user
- [x] Webhook `user.*` handlers use provisioning; DB failure returns **500** (Clerk retry)
- [x] `scripts/backfill-clerk-users.ts` upserts with **null** email when Clerk has none (no placeholder)
- [x] `scripts/reconcile-users.ts` read-only; exits non-zero on missing rows or role mismatch
- [x] Tests: `test/Units/user-provisioning.test.ts`, `bugfixes.test.ts` (delete order, invite email null)
- [x] Operator: `npm run reconcile:users` on Neon `tms-v2` after merge (2026-12-23: 6/6 aligned; backfill cleared placeholder emails)

## Preview / Neon operator notes (PR3)

- Test v2 on **Vercel Preview** for branch `tms_v2`, not the GitHub About URL (may be production).
- Empty Neon `tms-v2` → `/account-disabled` until users exist: `backfill-clerk-users.ts` and/or invite on preview.
- No-email users backfilled from Clerk may show `user_<clerkId>@placeholder.local` in the users list; **invite without email** stores `null` (PR5 will align backfill/webhook).

## PR6 acceptance

- [x] `src/lib/safe-action.ts` — `DomainError`, `clientErrorMessage`, `authErrorClientMessage`, optional `safeAction` helper
- [x] All nine files in `src/lib/actions` use sanitized catches (no raw `error.message` to client)
- [x] `change-password` and upload signature route sanitized
- [x] `requireRole` / `requireAnyRole` FORBIDDEN messages do not leak roles
- [x] Workflow `console.log` lines removed from `trip-management.ts`
- [x] Tests in `test/Units/safe-action.test.ts`; invite auth test updated

## PR7 acceptance

- [x] `parse-action-input.ts` + extended `FormValidationSchema` (ids, status updates, filters, invite/assign, change password)
- [x] All nine action modules parse inputs with Zod before business logic
- [x] `change-password` uses `changePasswordInputSchema`
- [x] Notification/issue/expense list queries reject `limit` above 100
- [x] `requestShipment` + `reportTripIssue` per-user throttles (`action-throttle.ts`)
- [x] Tests: `parse-action-input.test.ts`, `action-throttle.test.ts`

## PR8 acceptance

- [x] Upload signature: admin-only + allowlisted folders (`transport-management/users|vehicles`)
- [x] Signed params include `allowed_formats`; preset returned by API (not hard-coded in client)
- [x] `image-upload.tsx` uses server `upload_preset` / `cloud_name`; generic upload error toast
- [x] User/vehicle `image` URLs validated against account Cloudinary host in `FormValidationSchema`
- [x] Tests in `test/Units/cloudinary-upload.test.ts`

## Delete-rule migration acceptance

- [x] `prisma/schema.prisma`: `Shipment.client` uses `onDelete: Restrict`
- [x] Migration `20251224110000_shipment_client_restrict` (CASCADE → RESTRICT on `Shipment_clientId_fkey`)
- [x] Integration test: direct `clientProfile.delete` with shipments fails with `P2003`
- [x] Operator: Neon `tms-v2` after merge (`MIGRATE_DEPLOY_ACK=tms-v2` + `npm run prisma:migrate:deploy:integration`) — 2026-12-24: applied `20251224110000_shipment_client_restrict`; migrate status up to date
- [ ] Production **main** stays CASCADE until approved **v2.0.1** cutover step

## Status

**M1 complete** on `tms_v2`: PR1–PR8 + delete-rule migration on integration DB. Production **main** DB still CASCADE until approved **v2.0.1** (`delete-rule-release` in roadmap).