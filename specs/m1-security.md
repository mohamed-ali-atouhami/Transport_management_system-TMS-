# M1 — Security and data integrity

## Objective

Close High/Medium findings in audit section 8: fail-closed auth, passwords, deletion guards, provisioning, safe errors, server-side validation, Cloudinary.

## Prerequisites

M0, M0b. Decisions D1, D2, D3 (ordering), D11.

## PR sequence (one PR each → `tms_v2`)

| PR | Scope | Status |
|----|--------|--------|
| **PR1** | Fail-closed auth (`getActor`, policies, detail pages, shipments list, notifications, layout) | In progress — `v2/m1-fail-closed-auth` |
| PR2 | One-time passwords + admin reset | Pending |
| PR3 | `mustChangePassword` enforcement | Pending |
| PR4 | Application deletion guards | Pending |
| PR5 | Idempotent provisioning + webhook | Pending |
| PR6 | `safeAction` + sanitized errors | Pending |
| PR7 | Server-side Zod + throttles | Pending |
| PR8 | Cloudinary hardening | Pending |
| (after PR4) | Delete-rule DB migration on `tms_v2` only | Pending |

## PR1 acceptance

- [ ] `getActor` / `requirePageActor` deny missing row, deactivated, role mismatch
- [ ] Four detail pages use policies → `notFound()` when denied
- [ ] `/list/shipments` uses guarded actor
- [ ] Notification actions + driver actions + change-password + upload signature use `getActor`
- [ ] Policy unit tests + authz integration tests green
- [ ] M0 `it.fails` authz tests removed or passing

## Status

PR1 on branch `v2/m1-fail-closed-auth`.