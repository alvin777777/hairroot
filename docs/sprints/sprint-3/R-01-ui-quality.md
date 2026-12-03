# Contract: R-01 UI Quality (Sprint 3 completion)

Version 0.1 — 2026-12-03. Written by ไอโว before any Sprint 3 R-01 test commit. Teammate review is required before the RED tests are committed.

**Linked requirements:** NFR-08, NFR-09.
**Depends on:** all UI features, including F-12 to F-15. **Sprint:** 3 (Sprint 1 and 2 parts are already verified by T-26 and T-36).
**Issue:** #86.

## Behaviour

1. Every data screen added in Sprint 2 and 3 shows distinct loading, empty and error states (NFR-08). The Sprint 3 screens are covered in their own contracts (T-98, T-99, T-108, T-114); this contract checks the Sprint 2 screens that were not yet covered.
2. At a 375 × 812 px viewport, the core journeys have no horizontal page scrolling (NFR-09): `document.documentElement.scrollWidth <= window.innerWidth` on every page visited.

No API or data change. UI changes are limited to layout fixes found by the tests (for example wrapping rows of buttons or filter bars).

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-94 | Booking detail (change time picker), My schedule (edit form, series form, cancel form) show loading, empty and error states where they load data. |
| AC-95 | At 375 px, these pages have no horizontal page scroll: Login, Home, Find a time (with filters), booking form, My bookings, booking detail with history, My schedule with Bookings and Summary. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-115 | Component | The Sprint 2 data views named in AC-94 with mocked pending, empty and failing requests. | Distinct loading, empty and error text for each. |
| T-116 | End-to-end | Playwright project at 375 × 812; C1 and S1 walk the AC-95 pages using seeded data. | On every page `scrollWidth <= innerWidth`; screenshots saved as evidence. |

## Definition of Done

- RED and GREEN logs in `docs/sprints/sprint-3/evidence/`; T-115 and T-116 pass in CI.
- Traceability: NFR-08 → AC-94 / T-115 (plus the per-feature tests); NFR-09 → AC-95 / T-116.
