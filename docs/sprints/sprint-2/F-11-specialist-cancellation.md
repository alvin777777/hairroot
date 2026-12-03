# Contract: F-11 Specialist Cancellation

Version 0.1 — 2026-11-28. Written by ไอโว before any F-11 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-13, BR-13, BR-05, BR-06, BR-12, NFR-02.
**Depends on:** F-02, F-05, F-06, F-09. **Sprint:** 2.
**Issue:** #79.

## Behaviour and workflow

1. On **My schedule**, a booked slot that has not started shows **Cancel booking**.
2. The specialist enters a reason and confirms. The reason is 3 to 200 characters after trimming (BR-13) and follows the same text rule as booking topics, including the emoji rule (BR-08 amendment).
3. The server derives the specialist from the session. Only the specialist assigned to the booking's schedule can cancel it (BR-05).
4. Cancellation is allowed while the booking is `ACTIVE` and its slot has not started. The 24-hour customer cutoff (BR-09) does **not** apply to the specialist.
5. A successful cancellation changes the same booking row to `CANCELLED` and records who cancelled, when, and the reason. The booking is not deleted. The slot becomes available again, like after F-06. The specialist can then remove it with F-09 if the time is no longer offered.
6. The customer still sees the booking in **My bookings** and its detail, with *Cancelled by the clinic* and the reason.
7. Customer cancellations (F-06) also record who cancelled and when, without a reason. Bookings cancelled before this change have no recorded actor and are shown as *Cancelled*.

## Concurrency

The write is one conditional update on the row that was read:

```
UPDATE "Booking" SET status = 'CANCELLED', "cancelledBy" = 'STAFF', "cancelledAt" = now(), "cancelReason" = :reason
WHERE id = :bookingId AND status = 'ACTIVE' AND "slotId" = :slotIdRead
```

- 0 rows: the customer cancelled or moved the booking first; return 409 `BOOKING_NOT_ACTIVE` and change nothing.
- Matching on `slotId` means a booking the customer has just moved to another specialist's slot cannot be cancelled through the old schedule.
- If the customer's move commits before the specialist's request reads the booking, the booking is no longer on this schedule, so the specialist gets 404 `NOT_FOUND` (the normal ownership check), not 409. Either way the specialist's write does not apply.
- The F-06 customer path and the F-07 move already use the same `status` + `slotId` guard, so exactly one of the competing writes applies.

## API

`POST /api/schedules/:id/bookings/:bookingId/cancel`, staff session required. Body `{ "reason": string }`.

Success: 200 `{ "booking": { id, status: "CANCELLED", slotId, cancelledBy: "STAFF", cancelledAt, cancelReason } }`.

| Status and code | When |
|---|---|
| 401 `UNAUTHENTICATED` | No session |
| 403 `FORBIDDEN` | Customer session, or a schedule assigned to another specialist |
| 404 `NOT_FOUND` | Schedule or booking missing, non-numeric IDs, or the booking's slot is not on this schedule |
| 400 `VALIDATION_ERROR` | Reason missing, under 3 or over 200 characters after trimming, or containing emoji (`fields.reason`) |
| 409 `BOOKING_NOT_ACTIVE` | Booking already cancelled, or a competing customer cancel or move won |
| 422 `BOOKING_STARTED` | The slot has already started |

Order: 401/403 → 404 → 409 `BOOKING_NOT_ACTIVE` → 422 `BOOKING_STARTED` → 400. No error changes the booking.

Additive changes to existing responses:
- Customer `BookingView` (`GET /api/bookings/mine`, `GET /api/bookings/:id`, cancel and move responses) adds `cancelledBy: "CUSTOMER" | "STAFF" | null` and `cancelReason: string | null`. Existing fields are unchanged.
- The specialist schedule (`GET /api/schedules/:id/slots`) is unchanged: it shows only active bookings, so the cancelled slot shows as Available.

## UI

| Screen | Contract |
|---|---|
| My schedule | **Cancel booking** on booked rows whose slot has not started. It opens a reason field (3–200) with *Confirm cancellation* and *Keep booking*. On success the row shows Available and *Booking cancelled. The customer can see your reason.* On 409 the list reloads and shows the message. Validation errors stay under the field. |
| Booking detail (customer) | Status *Cancelled by the clinic* and *Reason: {reason}* for staff cancellations; *Cancelled* for the customer's own. No Change time or Cancel actions. |
| My bookings (customer) | The badge reads *Cancelled by the clinic* for staff cancellations. |

## Data

Additive migration:

1. `CREATE TYPE "CancelActor" AS ENUM ('CUSTOMER', 'STAFF');`
2. `ALTER TABLE "Booking" ADD COLUMN "cancelledBy" "CancelActor", ADD COLUMN "cancelledAt" TIMESTAMP(3), ADD COLUMN "cancelReason" TEXT;`

All three are nullable; existing rows are not changed. F-06's cancel write sets `cancelledBy = 'CUSTOMER'` and `cancelledAt`.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-65 | The assigned specialist cancels an active, not-started booking with a valid reason; the same row becomes `CANCELLED` with actor `STAFF`, time, and trimmed reason; the slot is available again. |
| AC-66 | Reasons of 2 and 201 characters after trimming, empty, and with emoji are rejected with 400; 3 and 200 are accepted. |
| AC-67 | A booking whose slot has started returns 422; a cancelled booking returns 409; the 24-hour customer cutoff does not apply (a booking 1 hour away can be cancelled). |
| AC-68 | Anonymous, customer, and another specialist cannot cancel (401, 403, 403); a booking on another schedule returns 404. Nothing changes. |
| AC-69 | When a specialist cancel races a customer cancel or move, exactly one applies and the row is consistent. The losing request gets 409, except that a specialist whose read happens after the customer's move gets 404. |
| AC-70 | The customer sees *Cancelled by the clinic* and the reason in detail and list; the specialist sees the slot Available after cancelling. Customer cancellations now record actor `CUSTOMER`. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-78 | API + PostgreSQL | C1 booked S1's slot 3 days away. S1 cancels with `"  Doctor unavailable  "`. Then C1 reads detail and list; C2 lists available slots. | 200; same row `CANCELLED`, `cancelledBy` `STAFF`, `cancelReason` `Doctor unavailable`; C1 sees both fields; slot is available to C2. |
| T-79 | API + PostgreSQL | Reasons: missing, `""`, `"ab"`, 3 chars, 200 chars, 201 chars, `"ok 🙂"`. | 400, 400, 400, 200, 200, 400, 400 (fresh booking per accepted case); rejected ones leave the row `ACTIVE`. |
| T-80 | API + PostgreSQL | Booking 1 hour away; booking whose slot started (Prisma insert); already cancelled booking. | 200; 422 `BOOKING_STARTED`; 409 `BOOKING_NOT_ACTIVE`. |
| T-81 | API + PostgreSQL | Cancel as anonymous, C1, S2 (on S1's schedule), S1 through a schedule the booking is not on; IDs `abc`. | 401, 403, 403, 404, 404. Row unchanged. |
| T-82 | API + PostgreSQL | Run each 10 times on fresh data: (a) S1 cancels while C1 cancels; (b) S1 cancels while C1 moves the booking to S2's slot. | Every run has exactly one 200. (a) The other call gets 409; row `CANCELLED` with the winner's actor. (b) Either S1 gets 200 and C1's move gets 409, with the row `CANCELLED` by `STAFF` on the old slot; or C1's move gets 200 and S1 gets 409 or 404, with the row `ACTIVE` on S2's slot and `cancelledBy`, `cancelledAt` and `cancelReason` all null. Record how many runs gave 404 vs 409; both are valid. |
| T-83 | API + PostgreSQL | C1 cancels their own booking (F-06). | `cancelledBy` `CUSTOMER`, `cancelledAt` set, `cancelReason` null; existing F-06 assertions unchanged. |
| T-84 | Component | Schedule page with a booked future slot and a booked started slot; reason form; mocked 200, 400, 409. Booking detail with a staff-cancelled booking. | Button only on the future booked row; 400 under the field; 409 reloads and shows the message; success shows Available. Detail shows *Cancelled by the clinic* and the reason, no actions. |
| T-85 | End-to-end | C1 books S1's slot; S1 cancels with a reason in the UI; C1 opens My bookings. | S1 sees Available; C1 sees *Cancelled by the clinic* and the reason after reload. |

Regression: F-06 T-40–T-45 (with T-83), F-07 T-46–T-53, F-08 T-54–T-61, F-09 T-62–T-69, Sprint 1 booking and access tests, F-16 T-33–T-38.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. The PR records the order: contract, RED, GREEN.
- RED: T-78 to T-85 fail on the pre-change `sprint-2-staging` commit for the missing behaviour. Logs in `docs/sprints/sprint-2/evidence/`.
- GREEN: T-78 to T-85 and all regressions pass against PostgreSQL; both builds pass; the migration applies to a database with existing bookings.
- Traceability: FR-13 → AC-65, AC-70 / T-78, T-84, T-85; BR-13 → AC-66 / T-79.
- A teammate reviews the implementation PR; CI passes on the PR into `sprint-2-staging`.
