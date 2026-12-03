# Contract: F-15 Appointment Summary

Version 0.1 — 2026-12-03. Written by ไอโว before any F-15 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-17, BR-15, BR-05, NFR-02.
**Depends on:** F-13 (outcome statuses), F-12 (date parameters). **Sprint:** 3.
**Issue:** #86.

## Behaviour and workflow

1. On **My schedule**, a *Summary* panel shows figures for the selected schedule and an optional date range (same From and To rules as F-12: inclusive Bangkok days).
2. Only the specialist assigned to the schedule can read it (BR-15). There is no cross-schedule or clinic-wide total in this release.
3. Every booking is counted once, by its **current** status and its **current** slot. A moved booking counts on its new slot only.

## Definitions

For slots whose `startAt` is in the range:

| Figure | Definition |
|---|---|
| `slots` | Live slots (`removedAt` is null) |
| `booked` | Bookings with status `ACTIVE` |
| `cancelled` | Bookings with status `CANCELLED`, by customer or clinic, including those on removed slots |
| `completed` | Bookings with status `COMPLETED` |
| `noShow` | Bookings with status `NO_SHOW` |
| `utilisation` | (`booked` + `completed` + `noShow`) ÷ `slots`, as a fraction rounded to 3 decimal places; `null` when `slots` is 0 |

## API

`GET /api/schedules/:id/summary?from=&to=`, staff session required.

200 `{ "summary": { scheduleId, from, to, slots, booked, cancelled, completed, noShow, utilisation } }`, with `from` and `to` echoed or null.

Errors: 401 without a session; 403 for a customer or another specialist's schedule (BR-15); 404 for a missing or non-numeric schedule ID; 400 `VALIDATION_ERROR` for invalid dates as in F-12.

## UI

| Screen | Contract |
|---|---|
| My schedule, Summary panel | Five figures and utilisation as a percentage (one decimal), or *No slots in this period* when `utilisation` is null. Loading and error states. Refreshes after an outcome, a cancellation or a slot change on the page. |

## Data

No schema change. Counts come from grouped queries on `Booking` joined to `Slot`.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-89 | For a schedule with known slots and bookings of every status, each figure matches its definition, with and without a date range. |
| AC-90 | A moved booking counts once, on its current slot; a cancelled booking on a removed slot counts as cancelled; a removed slot does not count in `slots`. |
| AC-91 | Zero live slots gives `utilisation` null and the panel shows *No slots in this period*. |
| AC-92 | Another specialist gets 403 and a customer 403; anonymous 401; no figure from another schedule is included (BR-15). |
| AC-93 | The panel shows the figures and utilisation percentage and updates after an outcome is recorded. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-110 | API + PostgreSQL | S1's schedule: 6 live slots and 1 removed; bookings ACTIVE 2, CANCELLED 2 (one on the removed slot), COMPLETED 1, NO_SHOW 1; S2's schedule with bookings. No range, then a range covering half. | Exact figures for both; utilisation 4/6 = 0.667 for no range; S2's data never counted. |
| T-111 | API + PostgreSQL | C1 moves a booking from S1's schedule to another S1 slot outside the range. | Counted only on the new slot. |
| T-112 | API + PostgreSQL | A range with no slots. | All counts 0, `utilisation` null. |
| T-113 | API + PostgreSQL | S2, C1, anonymous, schedule `abc`, `from` after `to`. | 403, 403, 401, 404, 400. |
| T-114 | Component | Panel with mocked summary, null utilisation, error; an outcome recorded on the page. | Figures and percentage; *No slots in this period*; error state; summary reloaded after the outcome. |

Regression: F-12, F-13 tests.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. RED and GREEN logs in `docs/sprints/sprint-3/evidence/`.
- T-110 to T-114 and all regressions pass; both builds pass.
- Traceability: FR-17 → AC-89 to AC-91, AC-93 / T-110 to T-112, T-114; BR-15 → AC-92 / T-110, T-113.
- A teammate reviews the implementation PR; CI passes.
