# Contract: F-14 Booking History

Version 0.1 — 2026-12-03. Written by ไอโว before any F-14 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-18, BR-05, BR-06, NFR-02.
**Depends on:** F-04, F-06, F-07, F-11, F-13. **Sprint:** 3.
**Issue:** #86.

## Behaviour and workflow

1. Every change to a booking's status or slot writes one history event in the **same transaction** as the change. If the event cannot be written, the change is rolled back.
2. Events: `CREATED` (customer books), `RESCHEDULED` (customer moves; old and new slot times), `CANCELLED` (customer or clinic; the clinic's reason), `COMPLETED`, `NO_SHOW` (specialist).
3. The customer opens a booking's detail and sees **History**, oldest first.
4. The specialist opens a booking from the F-12 Bookings section and sees the same history.
5. History is read-only. No endpoint edits or deletes events.

## Data

Migration:

```sql
CREATE TYPE "BookingEventType" AS ENUM ('CREATED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');
CREATE TABLE "BookingEvent" (
  "id" SERIAL PRIMARY KEY,
  "bookingId" INTEGER NOT NULL REFERENCES "Booking"("id") ON DELETE RESTRICT,
  "type" "BookingEventType" NOT NULL,
  "actor" "CancelActor",              -- CUSTOMER or STAFF; NULL only for backfilled events with no known actor
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fromStartAt" TIMESTAMP(3), "fromEndAt" TIMESTAMP(3),
  "toStartAt" TIMESTAMP(3), "toEndAt" TIMESTAMP(3),
  "reason" TEXT
);
CREATE INDEX "BookingEvent_bookingId_idx" ON "BookingEvent"("bookingId");
```

Slot times are copied into the event, so the history stays correct after F-09 removes a slot.

**Backfill** in the same migration, for existing bookings:
- `CREATED`, actor `CUSTOMER`, at `createdAt`, `to` times = the booking's current slot.
- If `CANCELLED`: `CANCELLED` at `cancelledAt` (or `createdAt` if null), actor `cancelledBy` (may be null), reason `cancelReason`.
- Reschedules made before F-14 were not recorded and cannot be rebuilt. For a moved booking, the backfilled `CREATED` shows its current slot. This limitation is disclosed in the release notes.

## API

| Endpoint | Who | Response |
|---|---|---|
| `GET /api/bookings/:id/history` | Customer who owns the booking | 200 `{ "events": [{ type, actor, at, from: { startAt, endAt } \| null, to: { startAt, endAt } \| null, reason }] }` ordered by `at`, then `id` |
| `GET /api/schedules/:id/bookings/:bookingId/history` | Specialist assigned to the schedule that holds the booking's current slot | Same shape |

Errors: 401 without a session; 403 for the wrong role or another specialist's schedule; 404 for a missing booking, another customer's booking (BR-06), a booking not on this schedule, or a non-numeric ID. Events never include customer or specialist names or IDs.

## UI

| Screen | Contract |
|---|---|
| Booking detail (customer) | **History** list under the details. Each line: Bangkok date and time of the event and a sentence: *Booked for {time}*, *Moved from {old} to {new}*, *Cancelled by you*, *Cancelled by the clinic: {reason}*, *Cancelled*, *Marked completed*, *Marked no-show*. Loading, empty and error states. |
| My schedule, Bookings section (specialist) | *History* button per row opens the same list inline. |

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-83 | Booking, moving, customer cancellation, clinic cancellation and both outcomes each add exactly one event with the correct type, actor, times and reason. |
| AC-84 | A failed or rejected change (409, 422, 400) adds no event; a change and its event commit together. |
| AC-85 | The owner customer and the assigned specialist read the events in order; another customer gets 404; another specialist gets 403; anonymous gets 401; events contain no names or user IDs. |
| AC-86 | The migration backfills `CREATED` for every existing booking and `CANCELLED` for every cancelled one; it applies to a database with existing data. |
| AC-87 | History stays readable with the original times after the slot is removed (F-09). |
| AC-88 | Customer detail and specialist Bookings section show the history sentences and their loading, empty and error states. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-102 | API + PostgreSQL | C1 books, moves, and cancels booking A; C1 books B, S1 cancels B with a reason; C1's started C gets Completed. | A: CREATED, RESCHEDULED (old/new times), CANCELLED by CUSTOMER. B: CREATED, CANCELLED by STAFF with reason. C: CREATED, COMPLETED. |
| T-103 | API + PostgreSQL | Rejected changes: cancel inside 24 hours, move to a taken slot, outcome on a future booking, reason too short. | Event counts unchanged. |
| T-104 | API + PostgreSQL | Force the event insert to fail (test-only hook or a mocked transaction client) during a cancellation. | 500; booking still `ACTIVE`; no event. |
| T-105 | API + PostgreSQL | Read history as C1 (owner), C2, S1, S2, anonymous; IDs `abc`. | 200, 404, 200, 403, 401, 404; no names or user IDs in events. |
| T-106 | API + PostgreSQL | Database at the F-13 migration with an active, a customer-cancelled, a clinic-cancelled and a legacy cancelled booking (null actor); apply the F-14 migration. | One CREATED per booking; one CANCELLED per cancelled booking with the stored actor or null and reason. |
| T-107 | API + PostgreSQL | S1 cancels B, then removes B's slot (F-09); C1 reads history. | 200 with the original times. |
| T-108 | Component | Detail page and Bookings section with mocked events of every type, empty and error. | The sentences above; loading, empty and error states. |
| T-109 | End-to-end | C1 books and moves a booking; S1 cancels it with a reason; C1 opens its detail. | History shows Booked, Moved and Cancelled by the clinic with the reason. |

Regression: all F-04, F-06, F-07, F-11, F-13 tests, because their writes gain an event insert.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. RED and GREEN logs in `docs/sprints/sprint-3/evidence/`.
- T-102 to T-109 and all regressions pass; both builds pass; the migration and backfill apply to a database with existing data (T-106).
- Traceability: FR-18 → AC-83 to AC-88 / T-102 to T-109.
- A teammate reviews the implementation PR; CI passes.
