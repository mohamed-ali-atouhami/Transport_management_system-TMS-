# M4 — Frontend modernization

## Objective

Professional, consistent TMS UI on shadcn/ui: responsive shell, tokens, route states, tables/forms, accessibility. **No business-logic changes.** URL-driven lists unchanged in behaviour.

**Visual polish (former PR (i)) is deferred** — see **`m7b-visual-polish.md`**.

## Prerequisites

- [x] M2 (display/, `StatusBadge`, entity types)
- [x] M3 (optional for local dev)

## PR bundles

| PR | Scope | Status |
|----|--------|--------|
| (a) | shadcn primitives + sidebar CSS vars; token pass start | Merged (#39) |
| (b) | Dashboard shell: shadcn sidebar + mobile sheet, breadcrumbs | Merged (#40) |
| (c) | `loading.tsx`, `error.tsx`, `not-found.tsx`, skeletons | Merged (#41) |
| (d) | Tables: windowed pagination, `TableSearch`, row-actions shell | Merged (#42) |
| (e) | Forms: invite, assign role, change password, onboarding — RHF + Zod | Merged (#43) |
| (f) | Trip creation wizard | Merged (#44) |
| (g) | Stats card merge, notification date groups, driver/client a11y | Merged (#45) |
| (h) | Dark mode, Cloudinary `next/image`, sign-in catch-all 404 | Merged (#46) |
| ~~(i)~~ | Full TMS visual polish | **Deferred → M7(b)** |

## Decision log

| ID | Decision |
|----|----------|
| D19 (original) | Default light theme; Clerk sign-in catch-all; no header search |
| **D-M4-1** | Skip M4 (i) until pre-M8; **M7(b)** after M6 + M7 |
| **D-M4-2** | Ship M4 (h) before closing M4 |

## Lib layout (M4)

Optional `src/lib/list/` import moves — slipped; not required to close M4.

## Status

- [x] Done (merged to `tms_v2` through **#46**)