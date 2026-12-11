# R-01 verification run index

Contract: `docs/sprints/sprint-3/R-01-ui-quality.md` (teammate-approved in PR #87).
Branch `feat/r01-ui-quality`, based on the F-12 head `9cfcf25` (PR #96), because R-01 checks the F-12 Bookings section.
Machine: Apple M3, 16 GB, macOS; PostgreSQL 16 in Docker (`hairroot_test` on port 5435). Run by alvin777777, 11 Dec 2026.

## RED — commit `99db8b8` (tests only, no production change)

| Test | Command | Result | Log |
|---|---|---|---|
| T-115 | `cd client && npx vitest run --reporter=verbose tests/ui-quality.test.tsx` | 4 failed, 3 passed | `R-01-red-client.txt` |
| T-116 | `cd e2e && npx playwright test tests/sprint-3-ui-quality.spec.ts` | 1 failed: `06-my-bookings: scrollWidth 1108 > innerWidth 375` | `R-01-red-e2e.txt`, `R-01-screens/red-06-my-bookings.png` |

T-115 failures in RED:
- The change-time picker error has no **Try again** button.
- The edit form shows no **Saving…** state.
- The cancel form shows no **Cancelling…** state.
- An all-skipped weekly series gives no "nothing was added" explanation.

Three checks already passed in RED and are kept as regression checks:
- picker loading;
- picker empty;
- series form saving and error.

T-116 reproduces defect S3-D01: a long unbroken topic widens the page. Login, Home, filtered Find a time, the booking form and the booking detail already passed at 375 px. The run stopped at My bookings.

The RED test file contained a fixture type error, a missing `endAt` in the skipped series item. Vitest does not typecheck, so this did not affect the RED result. It was corrected in the GREEN commit, where `npm run build` (`tsc`) checks test files.

An earlier T-116 attempt failed for a different reason: the test navigated before sign-in had completed. Its log was replaced. The test now waits for the signed-in user name before continuing.

## GREEN

| Check | Command | Result | Log |
|---|---|---|---|
| Client suite | `cd client && npx vitest run --reporter=verbose` | 48/48 passed (13 files) | `R-01-green-client.txt` |
| Client build + typecheck | `cd client && npm run build` | passed | `R-01-green-client-build.txt` |
| Full E2E (incl. T-116) | `cd e2e && npx playwright test` | 15/15 passed | `R-01-green-e2e.txt` |
| Server suite | not re-run: no server change in R-01 | — | CI |

The T-116 screenshots at 375 × 812 are in `R-01-screens/01-login.png` … `07-my-schedule-bookings.png`.

## Changes

- `client/src/layout.css`: `main { overflow-wrap: anywhere; }` fixes S3-D01. User text wraps, and the min-content width of flex rows drops, so no page grows wider than the viewport.
- `BookingDetail.tsx`: the picker error gets a **Try again** button that reloads the times.
- `SchedulePage.tsx`:
  - the edit form shows **Saving…** while saving;
  - the cancel form shows **Cancelling…** while cancelling;
  - a weekly series with no created times shows "No times were added. See the skipped dates below."

## Not yet covered (depends on F-14 and F-15)

AC-95 also lists "booking detail with history" and "My schedule with … Summary". Those screens come from F-14 and F-15, which are not merged yet. When they merge, T-116 gets two more steps: open History on the booking detail, and open the Summary. It is then re-run on the release candidate. Until that happens, AC-95 counts as partly verified.

## Update with F-14 (branch `feat/f14-booking-history`)

T-116 now checks the booking detail page with **History** shown, at 375 px. Screenshot: `R-01-screens/05-booking-detail-with-history.png`. The full E2E run passed 16/16; the log is `F-14-green-e2e.txt`. The step for "My schedule … Summary" is still waiting on F-15.

## Update with F-15 (branch `feat/f15-appointment-summary`)

T-116 now also checks My schedule with Bookings and **Summary** at 375 px. RED: `F-15-red-e2e-t116.txt`. GREEN: full E2E 16/16 in `F-15-green-e2e.txt`. Screenshot: `R-01-screens/07-my-schedule-bookings-summary.png`. **AC-95 is now fully covered.** It still has to be re-run on the release candidate.
