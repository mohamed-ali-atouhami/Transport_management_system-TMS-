# M4 — Frontend modernization

## Objective

Professional, consistent TMS UI on shadcn/ui: responsive shell, tokens, route states, tables/forms, accessibility. **No business-logic changes.** URL-driven lists unchanged in behaviour.

**Visual polish (former PR (i)) is deferred** — see **`m7b-visual-polish.md`**. Finish M4 after **(h)**; run the final design pass once charts (M6) and maps (M7) exist.

## Prerequisites

- [x] M2 (display/, `StatusBadge`, entity types)
- [x] M3 (optional for local dev)

## PR bundles

| PR | Scope | Status |
|----|--------|--------|
| (a) | shadcn primitives (sidebar, sheet, skeleton, tooltip, breadcrumb, pagination, alert, checkbox, radio-group, popover) + sidebar CSS vars; layout/stats/header token pass start | Merged (#39) |
| (b) | Dashboard shell: shadcn sidebar + mobile sheet, header breadcrumbs | Merged (#40) |
| (c) | `loading.tsx`, `error.tsx`, `not-found.tsx`, skeletons | Merged (#41) |
| (d) | Tables: windowed pagination (page size 10), `TableSearch`, row-actions shell | Merged (#42) |
| (e) | Forms: invite, assign role, change password, account/onboarding — RHF + Zod | Merged (#43) |
| (f) | Trip creation wizard: radio semantics, dialog a11y, validated submit | Merged (#44) |
| (g) | Accessibility + consistency: stats card, notifications dates, driver/client components | Merged (#45) |
| (h) | Optional tech polish: dark mode, `next/image` (Cloudinary), stricter 404 for unknown non-dashboard URLs via sign-in catch-all | In progress (`v2/m4-h`) |
| ~~(i)~~ | ~~TMS visual polish — full design pass~~ | **Cancelled / deferred → M7(b)** |

**Merge order (M4):** (a) → … → (g) → **(h)** — then **M4 is complete**.

## Decision log

| ID | Decision |
|----|----------|
| D19 (original) | Default light theme; Clerk sign-in catch-all; no header search |
| **D-M4-1** (Mohamed, 2026-12-31) | **Skip M4 (i)** until pre-M8; add **M7(b)** for final UI after M6 charts + M7 maps |
| **D-M4-2** | **Do M4 (h)** before closing M4; treat (h) as approved despite D19 “skip optional” |

## Lib layout (M4)

Move to `src/lib/list/` (imports only): `list-query.ts`, `dashboard-profiles.ts`, `settings.ts`. Optional: `date-input.ts` → `display/`. *(May slip to M7(b) if not needed for core.)*

## Acceptance (milestone — without deferred polish)

- Usable at 375px width; mobile nav via sheet
- No raw `<input>` / `<button>` outside `components/ui` and Clerk sign-in
- Icon-only controls have accessible names
- Trip wizard keyboard-completable
- Dashboard routes have loading + error UI
- Remaining `gray-*` / ad-hoc white on **new/changed** M4 files addressed; full-page token sweep is **M7(b)**
- `npm test` green; smoke labels preserved
- **(h)** items implemented as scoped in that PR (dark mode toggle, images, 404 behaviour)

## Status

- [x] In progress — **(h) remaining**
- [ ] Done (merged to `tms_v2`) — after **(h)**