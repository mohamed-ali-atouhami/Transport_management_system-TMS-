# M7(b) — Final TMS visual design

## Objective

One cohesive **professional TMS** look across admin, driver, and client experiences **after** the product surface is complete enough to design against: list/table UX (M4), **analytics charts (M6)**, and **maps (M7)**.

This replaces the cancelled **M4 (i)** “visual polish” bundle.

## Prerequisites

- [ ] M4 complete (including **M4 (h)**)
- [ ] M5 mandatory scope (or agreed subset) — so detail pages and timelines reflect real features
- [ ] M6 analytics page and charts in place
- [ ] M7 map panels on trip/shipment detail

## Planned scope (draft)

- Token sweep: remove remaining `gray-*` / hard-coded colours on dashboards, lists, and detail pages
- Typography, spacing, and card/table density aligned with shadcn shell
- Charts and map panels integrated into layout (legends, empty states, mobile)
- Role dashboards feel like one product, not three themes
- Preview-driven review at desktop + 375px

## Out of scope

- Business logic, auth, or API changes
- Dark mode implementation *(unless already shipped in M4 (h))* — only polish light/dark tokens if both exist

## Status

- [ ] Not started — **target: after M7, before M8 checkpoint**