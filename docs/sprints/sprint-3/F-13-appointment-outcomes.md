# Contract: F-13 Appointment Outcomes

Version 0.1 — 2026-12-03. Written by ไอโว before any F-13 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-16, BR-14, BR-05, BR-06, NFR-02.
**Depends on:** F-02, F-05, F-11. **Sprint:** 3. **Implementation order:** first in Sprint 3.
**Issue:** #86.

## Behaviour and workflow

1. On **My schedule**, a slot that has started and holds an `ACTIVE` booking shows **Completed** and **No-show**.
2. The specialist chooses one and confirms. The server derives the specialist from the session. Only the specialist assigned to the booking's schedule can record it (BR-05).
3. An outcome can be recorded only on an `ACTIVE` booking whose slot has started, measured by server time (BR-14). There is no upper time limit: an outcome may be recorded days later.
4. A successful request changes the same booking row to `COMPLETED` or `NO_SHOW` and records when. The booking is not deleted.
5. An outcome is final in this release. A second outcome on the same booking returns 409. Correcting an outcome is out of scope (decision D-08).
6. The row on My schedule then shows *Completed* or *No-show* without action buttons. The customer sees the same status in My bookings and the booking detail.
7. `COMPLETED` and `NO_SHOW` are not active, so they do not count as booked in F-16 and do not block a slot. This has no effect on booking, because the slot has already started (BR-02).

## Concurrency

The write is one conditional update on the row that was read:

```
UPDATE "Booking" SET status = :outcome, "outcomeAt" = now()
WHERE id = :bookingId AND status = 'ACTIVE' AND "slotId" = :slotIdRead
```

- 0 rows: another outcome request or a cancellation won; return 409 `BOOKING_NOT_ACTIVE` and change nothing.
- A customer cancel or move needs at least 24 hours before the start (BR-09), and a specialist cancel needs the slot not to have started (F-11). An outcome needs the slot to have started. So the only real race is two outcome requests, for example a double click or two open tabs.

## API

`POST /api/schedules/:id/bookings/:bookingId/outcome`, staff session required. Body `{ "outcome": "COMPLETED" | "NO_SHOW" }`.

Success: 200 `{ "booking": { id, status, slotId, outcomeAt } }`.

| Status and code | When |
|---|---|
| 401 `UNAUTHENTICATED` | No session |
| 403 `FORBIDDEN` | Customer session, or a schedule assigned to another specialist |
| 404 `NOT_FOUND` | Schedule or booking missing, non-numeric IDs, or the booking's slot is not on this schedule |
| 409 `BOOKING_NOT_ACTIVE` | Booking cancelled, already has an outcome, or a competing request won |
| 422 `BOOKING_NOT_STARTED` | The slot has not started yet |
| 400 `VALIDATION_ERROR` | `outcome` missing or not one of the two values (`fields.outcome`) |

Order: 401/403 → 404 → 409 → 422 → 400. No error changes the booking.

Additive changes to existing responses:
- `BookingView` (customer list, detail, cancel and move responses) may now carry `status` `COMPLETED` or `NO_SHOW`, and adds `outcomeAt: string | null`.
- Specialist schedule (`GET /api/schedules/:id/slots`): `booking` now also includes bookings with an outcome, and adds `status`. Cancelled bookings are still left out, so a cancelled slot still shows as Available.

## UI

| Screen | Contract |
|---|---|
| My schedule | On a started slot with an `ACTIVE` booking: **Completed** and **No-show**. Each asks for confirmation (*Record No-show for {customer} at {time}?*). On success the row shows a badge *Completed* or *No-show* and the notice *Outcome recorded.* On 409 the list reloads and shows the message. Future rows have no outcome buttons. |
| My bookings and booking detail (customer) | Badge *Completed* or *No-show*. No Change time or Cancel actions. |

## Data

Migration:

1. `ALTER TYPE "BookingStatus" ADD VALUE 'COMPLETED'; ALTER TYPE "BookingStatus" ADD VALUE 'NO_SHOW';`
2. `ALTER TABLE "Booking" ADD COLUMN "outcomeAt" TIMESTAMP(3);`

Existing rows are not changed. The partial unique index `booking_one_active_per_slot` and the F-08 overlap check still consider `ACTIVE` only.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-71 | The assigned specialist records Completed, and on another booking No-show, on an active booking whose slot has started; the same row changes status and `outcomeAt` is set. |
| AC-72 | An active booking whose slot has not started returns 422 `BOOKING_NOT_STARTED`; a booking starting now (start equal to server time) is accepted; nothing changes on rejection (BR-14). |
| AC-73 | A cancelled booking, or one that already has an outcome, returns 409 and keeps its status. |
| AC-74 | Anonymous, customer, and another specialist cannot record an outcome (401, 403, 403); a booking on another schedule or a non-numeric ID returns 404; an invalid `outcome` returns 400. Nothing changes. |
| AC-75 | Two outcome requests for the same booking at the same time: exactly one returns 200, the other 409, and the stored status is the winner's. |
| AC-76 | The customer sees *Completed* or *No-show* in My bookings and detail; the specialist's row shows the badge without buttons; F-16 does not count the booking. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-86 | API + PostgreSQL | Two active bookings on S1's slots that started 1 hour ago (Prisma insert). S1 records `COMPLETED` on one and `NO_SHOW` on the other. C1 then reads detail and list; S1 reads schedule slots. | 200 ×2; rows have the new status and `outcomeAt`; C1 and S1 see the status. |
| T-87 | API + PostgreSQL | Active bookings starting in 1 hour and exactly at a fixed `now` (service called with an injected `now`). | 422 `BOOKING_NOT_STARTED` for the future one, row `ACTIVE`; 200 for the one starting at `now`. |
| T-88 | API + PostgreSQL | Cancelled booking on a started slot; booking already `COMPLETED`. Record `NO_SHOW` on each. | 409 `BOOKING_NOT_ACTIVE` ×2; statuses unchanged. |
| T-89 | API + PostgreSQL | As anonymous, C1, S2 on S1's schedule, S1 through a schedule the booking is not on, ID `abc`; S1 with `outcome` missing, `"DONE"`, `"completed"`. | 401, 403, 403, 404, 404; 400 ×3 with `fields.outcome`. Row unchanged. |
| T-90 | API + PostgreSQL | 10 rounds on fresh data: S1 sends `COMPLETED` and `NO_SHOW` for the same started booking at the same time. | Each round exactly one 200 and one 409; stored status matches the 200 response. |
| T-91 | API + PostgreSQL | After T-86's outcomes, a visitor reads `GET /api/public/popularity`; the specialist reads the F-09 edit of that started slot. | The bookings are not counted; F-09 still returns 422 `SLOT_STARTED`. |
| T-92 | Component | Schedule page with a started active booking, a future active booking, and a completed booking; mocked 200 and 409. Customer detail with `NO_SHOW`. | Buttons only on the started active row; confirmation; success shows the badge and notice; 409 reloads and shows the message. Detail shows *No-show*, no actions. |
| T-93 | End-to-end | Seeded started booking for C1 on S1 (seed or test fixture). S1 records Completed in the UI; C1 opens My bookings. | S1 sees *Completed* after reload; C1 sees *Completed*. |

Regression: F-06 T-40–T-45, F-07 T-46–T-53, F-09 T-62–T-69, F-11 T-78–T-85, F-16 T-33–T-38, Sprint 1 booking and access tests.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. The PR records the order: contract, RED, GREEN.
- RED: T-86 to T-93 fail on the pre-change `sprint-2-staging` commit for the missing behaviour. Logs in `docs/sprints/sprint-3/evidence/`.
- GREEN: T-86 to T-93 and all regressions pass against PostgreSQL; both builds pass; the migration applies to a database with existing bookings.
- Traceability: FR-16 → AC-71, AC-76 / T-86, T-92, T-93; BR-14 → AC-72, AC-73 / T-87, T-88.
- A teammate reviews the implementation PR; CI passes on the PR into the Sprint 3 integration branch.
