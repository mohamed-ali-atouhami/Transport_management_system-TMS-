# M4 — Frontend modernization

## Objective

Professional, consistent TMS UI on shadcn/ui: responsive shell, tokens, route states, tables/forms, role dashboards and detail pages polished. **No business-logic changes.** URL-driven lists unchanged in behaviour.

## Prerequisites

- [x] M2 (display/, `StatusBadge`, entity types)
- [x] M3 (optional for local dev)
- D19 defaults: light theme; keep sign-in catch-all; no header search

## PR bundles

| PR | Scope | Status |
|----|--------|--------|
| (a) | shadcn primitives (sidebar, sheet, skeleton, tooltip, breadcrumb, pagination, alert, checkbox, radio-group, popover) + sidebar CSS vars; layout/stats/header token pass start | Merged (#39) |
| (b) | Dashboard shell: shadcn sidebar + mobile sheet, header breadcrumbs | Merged (#40) |
| (c) | `loading.tsx`, `error.tsx`, `not-found.tsx`, skeletons | Merged (#41) |
| (d) | Tables: windowed pagination (page size 10), `TableSearch`, row-actions shell | Merged (#42) |
| (e) | Forms: invite, assign role, change password, account/onboarding — RHF + Zod | Merged (#43) |
| (f) | Trip creation wizard: radio semantics, dialog a11y, validated submit | Merged (#44) |
| (g) | Accessibility + consistency: stats card, notifications dates, driver/client components | In progress (`v2/m4-a11y-consistency`) |
| (i) | **TMS visual polish** — admin/driver/client dashboards + all detail/list pages (final design pass) | |
| (h) | Optional: dark mode, `next/image`, catch-all 404 — only if approved | |

**Merge order:** (a) → (b) → (c) → (d) → (e) → (f) → (g) → (i); (h) folded into (i) if requested.

## Lib layout (M4)

Move to `src/lib/list/` (imports only): `list-query.ts`, `dashboard-profiles.ts`, `settings.ts`. Optional: `date-input.ts` → `display/`.

## Acceptance (milestone)

- Usable at 375px width; mobile nav via sheet
- No raw `<input>` / `<button>` outside `components/ui` and Clerk sign-in
- Icon-only controls have accessible names
- Trip wizard keyboard-completable
- Dashboard routes have loading + error UI
- Pages use design tokens, not ad-hoc `gray-*` / `bg-white`
- `npm test` green; smoke labels preserved

## Status

- [ ] In progress
- [ ] Done (merged to `tms_v2`)