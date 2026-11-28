# Contract: F-09 Slot Maintenance

Version 0.1 — 2026-11-28. Written by ไอโว before any F-09 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-11, BR-12, BR-03, BR-04, BR-05, NFR-02.
**Depends on:** F-03, F-04, F-06, F-07, F-08. **Sprint:** 2.
**Issue:** #74.

## Behaviour and workflow

1. On **My schedule**, each future slot without an active booking shows **Edit** and **Remove**.
2. **Edit** changes the slot's date, start time and duration. **Remove** takes the slot off the schedule after a confirmation.
3. The server derives the specialist from the session. Only the specialist assigned to the schedule can change its slots (BR-05).
4. A change is allowed only when all of these hold:
   - the slot belongs to that schedule and has not been removed;
   - the slot has not started (`startAt > now`);
   - the slot has no `ACTIVE` booking (BR-12). The specialist must cancel that booking first (F-11).
5. **Edit** also requires the slot to have no `CANCELLED` booking. A cancelled booking still shows its slot's time to the customer; editing would rewrite that record. The specialist removes the slot and adds a new time instead.
6. The new times of an edit follow the creation rules: start in the future, 30 to 120 minutes (BR-03), no overlap with other slots on the same schedule, adjacent allowed (BR-04). The slot's own old times do not count as an overlap. A legacy 15-minute slot can be removed; if edited, its new times must follow the current rule.
7. **Remove** is a soft delete: the slot row stays with `removedAt` set. A removed slot is not listed to anyone, cannot be booked or used as a reschedule target, and does not block a new slot at the same time. Cancelled bookings on it stay readable by their customer with the original time.

## Concurrency

A specialist editing or removing a slot can race a customer booking it or moving into it. Both sides lock the slot row:

- **Edit and remove:** one transaction; `SELECT id FROM "Slot" WHERE id = :slotId FOR UPDATE` first, then the checks in step 4–6, then the update.
- **Booking and rescheduling (F-04, F-07):** inside the existing F-08 transaction, after the customer lock, read the target slot with `FOR SHARE` and reject it with 404 if `removedAt` is set. The start-time and F-08 overlap checks use the times read under this lock.

Lock order is always customer row, then slot row; the specialist path takes only the slot row. So:
- If the booking commits first, the edit or removal waits, then sees the `ACTIVE` booking and returns 409 `SLOT_BOOKED`.
- If the edit or removal commits first, the booking waits, then sees the removed slot (404) or the new times.

The exclusion constraint `slot_no_overlap` stays the final guard for two specialists' writes on one schedule.

## API

| Method and path | Body | Success |
|---|---|---|
| `PATCH /api/schedules/:id/slots/:slotId` | `{ "startAt": ISO, "endAt": ISO }` | 200 `{ "slot": { id, scheduleId, startAt, endAt } }` |
| `DELETE /api/schedules/:id/slots/:slotId` | none | 204 |

Staff session required for both.

| Status and code | When |
|---|---|
| 401 `UNAUTHENTICATED` | No session |
| 403 `FORBIDDEN` | Customer session, or a schedule assigned to another specialist (as in F-03) |
| 404 `NOT_FOUND` | Schedule or slot missing, slot on another schedule, slot already removed, or a non-numeric ID |
| 400 `VALIDATION_ERROR` | Edit: missing or invalid `startAt`/`endAt`, or duration outside 30–120 (`fields.endAt`) |
| 422 `SLOT_IN_PAST` | Edit: new start is not in the future |
| 422 `SLOT_STARTED` | The slot being changed has already started |
| 409 `SLOT_BOOKED` | The slot has an `ACTIVE` booking (BR-12): *This time is booked. Cancel the booking first.* |
| 409 `SLOT_HAS_HISTORY` | Edit only: the slot has a cancelled booking: *Remove this time and add a new one instead.* |
| 409 `SLOT_OVERLAP` | Edit: new times overlap another slot on the schedule |

Order: auth (401/403) → 404 → 422 `SLOT_STARTED` → 409 `SLOT_BOOKED` → 409 `SLOT_HAS_HISTORY` → input (400, 422 `SLOT_IN_PAST`) → 409 `SLOT_OVERLAP`. No error changes the slot.

Effects on existing endpoints (shapes unchanged):
- `GET /api/schedules/:id/slots`, `GET /api/slots/available`, and the F-03 overlap check exclude removed slots.
- `POST /api/bookings` and `POST /api/bookings/:id/reschedule` return 404 `NOT_FOUND` for a removed slot.
- `GET /api/bookings/mine` and `GET /api/bookings/:id` still return cancelled bookings on removed slots.

## UI

| State | Contract |
|---|---|
| Row actions | **Edit** and **Remove** on future slots with no active booking. Booked rows show no actions. Past rows show no actions. |
| Edit | Inline form prefilled with the slot's date, time and duration; same duration list as Add (30–120). Save and Cancel. On success the list reloads and shows *Time updated.* |
| Remove | Confirm *Remove {time}?* Dismiss sends no request. On success the row disappears and *Time removed.* is shown. |
| Errors | Show the API message next to the slot; keep the form open on edit errors. On `SLOT_BOOKED` reload the list, because a customer booked it meanwhile. |

## Data

Additive migration:

1. `ALTER TABLE "Slot" ADD COLUMN "removedAt" TIMESTAMP(3);`
2. Replace `slot_no_overlap` with the same exclusion constraint limited to live slots: `EXCLUDE USING gist ("scheduleId" WITH =, tsrange("startAt", "endAt") WITH &&) WHERE ("removedAt" IS NULL)`.

No existing row is changed. `onDelete` rules are unchanged; slots are never hard-deleted by this feature.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-52 | The assigned specialist edits a future unbooked slot with no history to valid new times; the same slot ID has the new times and customers see the new times. |
| AC-53 | Invalid new times (past start, under 30 or over 120 minutes, overlapping another slot) are rejected with their codes; adjacent times and the slot's own old range are accepted. |
| AC-54 | The assigned specialist removes a future slot without an active booking; it disappears from the schedule and the available list, cannot be booked or targeted by a move, and a new slot can be created at the same time. |
| AC-55 | A slot with an active booking cannot be edited or removed (409 `SLOT_BOOKED`); a slot with only cancelled bookings can be removed but not edited (409 `SLOT_HAS_HISTORY`); a started slot cannot be changed (422). The customer's cancelled booking stays readable after removal. |
| AC-56 | A customer, another specialist, and anonymous requests cannot change a slot (403, 403, 401); wrong schedule/slot pairs and removed slots return 404. Nothing changes. |
| AC-57 | When a booking or move races an edit or removal of the same slot, the result is consistent: either the booking exists and the slot is unchanged, or the slot changed and the booking was rejected or made against the new times. |
| AC-58 | The schedule screen shows Edit/Remove only where allowed, confirms removal, reports success, and shows errors without claiming success. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-62 | API + PostgreSQL | S1 edits a future free slot to another valid time, then C1 lists available slots. | 200, same ID, new times; available list shows the new time only. |
| T-63 | API + PostgreSQL | Edit to: past start; 29 and 121 minutes; overlap with a neighbour; adjacent to a neighbour; overlapping only its own old range. | 422 `SLOT_IN_PAST`; 400; 400; 409 `SLOT_OVERLAP`; 200; 200. Rejected edits leave the slot unchanged. |
| T-64 | API + PostgreSQL | S1 removes a free slot; C1 lists, books it, and moves another booking to it; S1 creates a new slot with the same times. | 204; not in either list; book 404; move 404; create 201. |
| T-65 | API + PostgreSQL | Slot with an active booking: edit and remove. Slot whose only booking was cancelled: edit, then remove; C1 reads the cancelled booking. Slot that has started (Prisma insert): edit and remove. | 409 `SLOT_BOOKED` ×2; 409 `SLOT_HAS_HISTORY`, then 204, C1 detail 200 with the original time; 422 `SLOT_STARTED` ×2. |
| T-66 | API + PostgreSQL | Edit and remove as anonymous, C1, and S2; with a slot from another schedule; with `abc`; on an already removed slot. | 401, 403, 403, 404, 404, 404. Nothing changes. |
| T-67 | API + PostgreSQL | Run each 10 times on fresh data: (a) C1 books slot X while S1 removes X; (b) C1 books X while S1 edits X to another free time; (c) C1 moves a booking to X while S1 removes X. | Each run consistent: (a) booking 201 and remove 409, or remove 204 and booking 404; (b) booking 201 and edit 409, or edit 200 and the booking (if any) is on X with the new times; (c) like (a). Never an active booking on a removed slot. |
| T-68 | Component | Schedule page with a free future slot, a booked slot, and a past slot; mocked success and 409 responses. | Actions only on the free future slot; remove confirm; dismiss sends nothing; success message; error shown and edit form stays open. |
| T-69 | End-to-end | S1 with a free future slot. | S1 edits it, then removes it in the UI; after reload it is gone; C1 does not see it on the booking page. |

Regression: F-03 T-11a–c, T-12, T-13; Sprint 1 booking (T-14 to T-21, T-31, T-32, T-39); F-06 T-40–T-45; F-07 T-46–T-53; F-08 T-54–T-61; F-16 T-33–T-38.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. The PR records the order: contract, RED, GREEN.
- RED: T-62 to T-69 fail on the pre-change `sprint-2-staging` commit for the missing behaviour, not for set-up errors. Logs in `docs/sprints/sprint-2/evidence/`.
- GREEN: T-62 to T-69 and all regressions pass against PostgreSQL; both builds pass; `prisma migrate deploy` applies the migration to a database that already has data.
- Traceability: FR-11 → AC-52, AC-54, AC-58 / T-62, T-64, T-68, T-69; BR-12 → AC-55, AC-57 / T-65, T-67.
- A teammate reviews the implementation PR; CI passes on the PR into `sprint-2-staging`.
