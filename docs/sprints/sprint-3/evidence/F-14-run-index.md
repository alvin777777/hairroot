# F-14 verification run index

Contract: `docs/sprints/sprint-3/F-14-booking-history.md` (teammate-approved in PR #87). Branch `feat/f14-booking-history`, based on `sprint-3-staging` at `f9b4bc9` (after #96, #95 and #98 were merged).
Machine: Apple M3, 16 GB, macOS; PostgreSQL 16 in Docker (`hairroot_test` on port 5435). Run by alvin777777, 12 Dec 2026.

## RED: commit `bf079ac` (tests only)

| Tests | Command | Result | Log |
|---|---|---|---|
| T-102 – T-105, T-107 (API + PostgreSQL), T-106 (migration) | `cd server && npx vitest run --reporter=verbose tests/booking-history.api.test.ts tests/booking-history-migration.test.ts` | 6 failed | `F-14-red-server.txt` |
| T-108 (component) | `cd client && npx vitest run --reporter=verbose tests/booking-history.test.tsx` | 5 failed | `F-14-red-client.txt` |
| T-109 (E2E) | `cd e2e && npx playwright test tests/sprint-3-booking-history.spec.ts` | 1 failed at the missing **History** button. Booking, move and clinic cancellation all worked. | `F-14-red-e2e.txt` |

## GREEN

| Check | Result | Log |
|---|---|---|
| Server suite, `npm test` | 100/100 (21 files; 94 existing + 6 new) | `F-14-green-server.txt` |
| Server build, `npm run build` | passed | — |
| Client suite, `npx vitest run` | 53/53 (14 files) | `F-14-green-client.txt` |
| Client build + typecheck, `npm run build` | passed | `F-14-green-client-build.txt` |
| Full E2E, `npx playwright test` | 16/16, including T-109 and the updated T-116 | `F-14-green-e2e.txt` |

The regression requirement (all F-04, F-06, F-07, F-11 and F-13 tests) is covered by the full server, client and E2E suites above.

## How each test works

- **T-104** temporarily installs a PostgreSQL trigger that rejects inserts into `BookingEvent`. The production code has no test hook. The trigger is dropped in `finally`.
- **T-106** creates its own schema, `t106_backfill`, and runs `prisma migrate deploy` with only the migrations before F-14. It inserts four bookings (active, customer-cancelled, clinic-cancelled, and a legacy cancelled booking with no actor), applies the F-14 migration, and checks the events. The schema is dropped afterwards.
- **T-107** removes the slot through the F-09 API, then also changes the stored slot times. This proves the history reads its own copied times and not the slot.

## Changes

- **Migration `20261211000000_booking_history`:** adds the `BookingEventType` enum and the `BookingEvent` table (FK `ON DELETE RESTRICT`) as written in the contract. Backfill:
  - one `CREATED` event per booking, using the current slot;
  - one `CANCELLED` event per cancelled booking, at `cancelledAt` (or `createdAt` if that is null), keeping the stored actor (which may be null) and reason.
- **Writes:** create, reschedule, customer cancel, clinic cancel and both outcomes each write their event inside the same transaction as the change. The customer cancel, clinic cancel and outcome paths were not in a transaction before.
- **Reads:**
  - `GET /api/bookings/:id/history` (owner only; anyone else gets 404).
  - `GET /api/schedules/:id/bookings/:bookingId/history` (assigned specialist; 403 for another specialist's schedule; 404 if the booking is not on this schedule).
  - The response contains no names or IDs.
- **UI:**
  - The booking detail shows a **History** section with loading, empty and error states.
  - The **History** / **Hide history** button on each Bookings row of My schedule opens the same list inline.
- **Seed reset** deletes events before bookings (needed because of the RESTRICT FK).

## Notes for the release

- On the specialist screen, a customer cancellation reads "Cancelled by the customer" rather than the contract's customer-facing "Cancelled by you". All other sentences match the contract.
- Reschedules made before F-14 cannot be rebuilt. For a booking moved before F-14, the backfilled `CREATED` event shows its current slot. This must be disclosed in the release notes, as the contract requires.
