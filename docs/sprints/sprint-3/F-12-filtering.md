# Contract: F-12 Filtering

Version 0.1 — 2026-12-03. Written by ไอโว before any F-12 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-14, FR-15, NFR-10, BR-05, BR-06, NFR-02.
**Depends on:** F-04, F-05, F-13 (status values). **Sprint:** 3.
**Issue:** #86.

## Behaviour and workflow

1. **Customer, Find a time:** a filter bar above the service list with *Specialist* (All or one name), *From* and *To* dates. Applying it reloads the list from the server. The service, day and time steps then work as before on the filtered slots.
2. **Specialist, My schedule:** a new *Bookings* section lists every booking on the selected schedule, of any status, with *Status* (All, Active, Cancelled, Completed, No-show), *From* and *To* filters.
3. Dates are Asia/Bangkok calendar days and inclusive: `from` means slot start at or after 00:00 that day; `to` means slot start before 00:00 the next day. Either may be left out.
4. Filters only narrow what each role can already see. The customer filter still returns only future, unbooked, live slots (BR-02, BR-06); the specialist list still needs the assigned specialist (BR-05).

## API

### Customer: `GET /api/slots/available?specialistId=&from=&to=` (customer session)

Existing endpoint with optional query parameters. With none, the response is unchanged. `SlotView` adds `specialistId` (additive).

### Customer: `GET /api/specialists` (customer session)

200 `{ "specialists": [{ "id", "name" }] }`: staff users assigned to at least one schedule, ordered by name. No email or other fields.

### Specialist: `GET /api/schedules/:id/bookings?status=&from=&to=` (staff session)

200 `{ "bookings": [{ id, status, topic, customer: { id, name }, slot: { id, startAt, endAt }, cancelledBy, cancelReason, outcomeAt }] }` ordered by slot start. Includes bookings on removed slots, because a cancelled booking stays part of the schedule's record.

### Validation (both filtered endpoints)

| Status and code | When |
|---|---|
| 400 `VALIDATION_ERROR` | `from` or `to` not a real `YYYY-MM-DD` date; `from` after `to`; range over 366 days; `specialistId` not a positive integer; `status` not one of `ACTIVE`, `CANCELLED`, `COMPLETED`, `NO_SHOW`. The field name is the key in `fields`. |
| 401 / 403 | As for the existing endpoints. Another specialist's schedule returns 403. |
| 404 `NOT_FOUND` | Non-numeric or missing schedule ID |

An unknown but valid `specialistId` returns 200 with an empty list.

## UI

| Screen | Contract |
|---|---|
| Find a time (customer) | Filter bar: Specialist select, From, To, *Apply* and *Clear*. Loading, empty (*No times match these filters.*) and error states. A 400 shows under its field. |
| My schedule, Bookings section (specialist) | Status select, From, To, *Apply*. Each row: date and time, customer name, topic, status badge, and the reason for clinic cancellations. Loading, empty (*No bookings match these filters.*) and error states. |

## Data

No schema change. The query on `Slot.startAt` uses the existing `@@index([startAt])`. NFR-10 is measured with this index; if it fails, an index change is a contract revision.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-77 | A customer filters available slots by specialist, by date range, and by both; only matching future unbooked live slots are returned, and without parameters the result equals the Sprint 2 response plus `specialistId`. |
| AC-78 | Date bounds are inclusive Bangkok days: a slot at 00:00 on `from` and at 23:59 on `to` are included; 00:00 the day after `to` is not. |
| AC-79 | A specialist lists their schedule's bookings filtered by each status and by date range; bookings of other schedules never appear. |
| AC-80 | Invalid filter values return 400 with the field name and change nothing; another specialist's schedule returns 403; anonymous returns 401; `GET /api/specialists` exposes only `id` and `name`. |
| AC-81 | Both screens apply and clear filters and show loading, empty and error states. |
| AC-82 | NFR-10: with 1,000 future slots seeded, `GET /api/slots/available` answers within 500 ms at the 95th percentile over 100 requests after 10 warm-up requests, measured locally against PostgreSQL. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-94 | API + PostgreSQL | Slots for S1 and S2 on several days, one booked, one removed, one past. Filters: none, S1, date range, S1 + range. | Only matching future unbooked live slots; no booking data; no-filter result has the same IDs as before. |
| T-95 | API + PostgreSQL | Slots at 00:00 on `from`, 23:59 on `to`, 00:00 the day after `to` (Bangkok). | First two included, third excluded. |
| T-96 | API + PostgreSQL | S1's schedule with ACTIVE, CANCELLED (customer and clinic), COMPLETED and NO_SHOW bookings, one on a removed slot; S2's schedule with bookings. Filter each status, a date range, none. | Exact matching sets from S1's schedule only; cancelled booking on a removed slot is listed. |
| T-97 | API + PostgreSQL | `from=2026-02-30`, `from` after `to`, a 367-day range, `specialistId=abc`, `status=DONE`; S2 on S1's schedule; anonymous; `GET /api/specialists` as C1. | 400 with each field; 403; 401; specialists have only `id` and `name`. |
| T-98 | Component | Find a time with mocked filtered responses (results, empty, 400, network error). | Request carries the query parameters; empty, field error and error states shown; *Clear* reloads without parameters. |
| T-99 | Component | Bookings section with mocked responses for each status, empty and error. | Badges and clinic reason shown; empty and error states. |
| T-100 | End-to-end | C1 filters to S1 and a date with a known slot, then books it; S1 filters bookings by Active and that date. | C1 sees only S1's times on that day; S1 sees the new booking. |
| T-101 | Scripted measurement | `npm run measure:available` seeds 1,000 future slots in the test database and times 100 requests after 10 warm-ups. | Prints p50 and p95; p95 ≤ 500 ms. Output saved as evidence with the machine described. |

Regression: Sprint 1 T-14, T-27 (available slots), F-04 booking tests, F-05 view tests, F-16 T-33–T-38.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. RED and GREEN logs in `docs/sprints/sprint-3/evidence/`.
- T-94 to T-101 and all regressions pass; both builds pass. T-101 output is kept even if it fails, with the result stated.
- Traceability: FR-14 → AC-77, AC-78 / T-94, T-95, T-98, T-100; FR-15 → AC-79 / T-96, T-99, T-100; NFR-10 → AC-82 / T-101.
- A teammate reviews the implementation PR; CI passes.
