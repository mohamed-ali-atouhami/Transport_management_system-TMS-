# M5 — Missing business functionality

## Objective

Close gaps between documented requirements and the app. **One PR per mandatory item** where possible. UI can reuse M4 patterns; logic belongs in services/actions already started in M2.

## Prerequisites

- [x] M0b migrations
- [x] M2 services (`trip-transition`, `shipment-assignment`, policies)
- [x] M4 UI shell

## PR bundles (mandatory)

| PR | Scope | Status |
|----|--------|--------|
| (a) | **AuditEvent** — schema, `recordAuditEvent`, trip/shipment/user writes; shipment timeline from events; `/list/audit` | Merged (#47) |
| (b) | Maintenance CRUD + `/list/maintenance`; keep `lastServiceDate` current | Merged (#48) |
| (c) | Expense receipts — `ImageUpload` on expense form; show in table | Merged (#51) |
| (d) | Client self-service profile (address/contact whitelist) | Merged (#53) |
| (e) | Driver scoped issues list + issue detail + policy | Merged |
| (f) | Forgot-password on sign-in (email users) | Merged |
| (g) | Client email on shipment status change (with in-app notification) | In progress (`v2/m5-shipment-status-email`) |

**Optional (D17 — not started):** driver expense approval; client edit/cancel pending shipment; user detail page; vehicle expiry reminders; actual pickup/delivery timestamps; issue attachments.

## Database (mandatory additive)

- `AuditEvent`: actor `SetNull`, role, entity type/id, action, from/to, JSON detail, timestamp; index `(entityType, entityId, createdAt)`.

## Security

- Audit append-only; no secrets in `detail`.
- New routes in `routeAccessMap` + server guards.
- Client profile: own row, whitelisted fields only.
- Email: real addresses only; never `placeholder.local`.

## Acceptance (milestone)

- Each mandatory row works for intended role and is refused for others.
- Shipment timeline uses audit events when present (legacy fallback OK).
- `/list/maintenance` exists and matches route map.
- `npm test` green.

## Status

- [x] In progress — **(g)**
- [ ] Done (merged to `tms_v2`)