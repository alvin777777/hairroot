# F-15 verification run index

Contract: `docs/sprints/sprint-3/F-15-appointment-summary.md` (teammate-approved in PR #87).
Branch `feat/f15-appointment-summary`, based on the F-14 head `5d55669` (PR #99), because both features change `SchedulePage`.
Machine: Apple M3, 16 GB, macOS; PostgreSQL 16 in Docker. Run by alvin777777, 12 Dec 2026.

## RED: commit `b4e9c18` (tests only)

| Tests | Result | Log |
|---|---|---|
| T-110 to T-113 (API + PostgreSQL) | 4 failed (endpoint missing, 404) | `F-15-red-server.txt` |
| T-114 (component) | 4 failed | `F-15-red-client.txt` |
| T-116 Summary step (R-01, 375 px) | 1 failed: waiting for the Summary region | `F-15-red-e2e-t116.txt` |

## GREEN

| Check | Result | Log |
|---|---|---|
| Server suite | 104/104 (22 files) | `F-15-green-server.txt` |
| Server build | passed | — |
| Client suite | 57/57 (15 files) | `F-15-green-client.txt` |
| Client build + typecheck | passed | `F-15-green-client-build.txt` |
| Full E2E | 16/16, including T-116 with History and Summary | `F-15-green-e2e.txt` |

The first client GREEN run had 6 failures, all in older `SchedulePage` tests. Those tests mock `fetch` globally, so the new summary request received their responses. The fix was a default `getScheduleSummary` stub in each of those files; they do not test the summary. No production code changed for it. The logs above come from the run after that fix.

AC-95 for R-01 is now fully covered: T-116 visits the booking detail with History and My schedule with Bookings and Summary at 375 px. Screenshot: `R-01-screens/07-my-schedule-bookings-summary.png`.

## Changes

- `GET /api/schedules/:id/summary?from=&to=`:
  - counts live slots and groups bookings on the schedule's slots in the range by current status;
  - utilisation = (booked + completed + noShow) ÷ slots, rounded to 3 decimals, or null when there are no slots;
  - `from` and `to` are echoed back, or null;
  - only the assigned specialist can read it (BR-15).
- The My schedule **Summary** panel shows the five figures and utilisation with one decimal, or *No slots in this period*. It has loading and error states.
  - It uses the Bookings filter's From and To dates, so the date range follows the same F-12 rules.
  - It reloads whenever the page reloads its slots: after an outcome, a cancellation, or adding, editing or removing a slot.
- No schema change.
