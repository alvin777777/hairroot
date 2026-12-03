# Sprint 3 — Contracts and Status

Version 0.1 — 2026-12-03. Contracts written by ไอโว (Issue #86). Implementation by ทิฐินันท์ after each contract is reviewed.

| Order | Contract | Requirements | AC | Tests | Status on 2026-12-03 |
|---|---|---|---|---|---|
| 1 | [F-13 Appointment outcomes](F-13-appointment-outcomes.md) | FR-16, BR-14 | AC-71–76 | T-86–93 | Tested: PR #89 approved, merge pending (RED `da0f7dd`, GREEN `e44a86d`) |
| 2 | [F-12 Filtering](F-12-filtering.md) | FR-14, FR-15, NFR-10 | AC-77–82 | T-94–101 | Planned: contract merged (PR #87) |
| 3 | [F-14 Booking history](F-14-booking-history.md) | FR-18 | AC-83–88 | T-102–109 | Planned: contract merged (PR #87) |
| 4 | [F-15 Appointment summary](F-15-appointment-summary.md) | FR-17, BR-15 | AC-89–93 | T-110–114 | Planned: contract merged (PR #87) |
| 5 | [R-01 UI quality](R-01-ui-quality.md) | NFR-08, NFR-09 | AC-94–95 | T-115–116 | Planned: contract merged (PR #87) |

Status values: Planned → In progress → Implemented → Tested → Accepted (teammate-reviewed PR merged and released on `main`). This table is updated in each implementation PR; earlier versions remain in Git history.

## Why this order

- F-13 adds the `COMPLETED` and `NO_SHOW` statuses that F-12 (status filter), F-14 (events) and F-15 (counts) depend on, and it is a real domain transition with a business rule (BR-14).
- F-12 adds the date-range parameters that F-15 reuses.
- F-14 changes every booking write, so it goes after the features that add writes.
- R-01 checks the finished screens last.

## Branches

Sprint 2 is released from `sprint-2-staging` to `main` first. Sprint 3 work then branches from and merges into `sprint-3-staging`, created from that release.
