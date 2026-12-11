# F-12 verification run index

## Change under review

PR #96, feature branch `codex/f12-filtering`, contract `F-12-filtering.md`.
The fixes address the review findings for both date-filter screens and for
refreshing specialist Bookings after cancellation/outcome actions.

## RED — retrospective regression check

- Date: 11 Dec 2026 (local workstation)
- Baseline: pre-fix PR code at `44e0dbf`
- Tests: `client/tests/filtering.test.tsx`, `specialist-cancellation.test.tsx`,
  and `appointment-outcomes.test.tsx`, including the new assertions
- Command: `npm test -- --reporter=verbose filtering.test.tsx specialist-cancellation.test.tsx appointment-outcomes.test.tsx`
- Result: expected non-zero exit; 5 failed, 7 passed. The failures demonstrated
  that 400 field-validation responses left the Loading state visible on both
  pages and that cancel/completed/no-show did not reload `getScheduleBookings`.
- Log: `F-12-red-client.txt`
- Honesty note: this RED run was performed retrospectively after the initial
  implementation/review, by applying the new checks to the pre-fix commit. It
  is not represented as a contemporaneous test-first run.

## GREEN — current implementation

- Date: 11 Dec 2026 (local workstation)
- Client suite: `npm test -- --reporter=dot` — 41/41 passed across 12 files.
- Targeted component checks: 12/12 passed across the three F-12/relevant UI
  test files (filter validation, cancellation, Completed and No-show refresh).
- Client production build: `npm run build` — passed (`tsc` and Vite build).
- Logs: `F-12-green-client.txt`, `F-12-green-client-build.txt`.

## T-101 measurement

See `F-12-t101-reviewed-output.txt`. Measurements were supplied by reviewer
`alvin777777` from commit `44e0dbf` on PostgreSQL 16 / Docker / Apple M3 / 16 GB.
Both filtered and unfiltered request variants are identified. These reviewer
measurements were not rerun on this workstation.

## Verification not claimed here

This local run index does not claim a rerun of server tests, E2E, Docker, or
GitHub Actions after these UI changes. The reviewer’s earlier results remain
attributed to the reviewer and their tested commit, not this local run.
