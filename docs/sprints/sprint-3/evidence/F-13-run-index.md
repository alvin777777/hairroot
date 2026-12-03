# F-13 test evidence

The Sprint 3 contract was reviewed in PR #87 and merged as `6e1bffe` before the RED commit. The implementation branch starts from `sprint-2-staging` after report-source PR #88 (`252f3b8`).

| Phase | Commit tested | Command | Result | Log |
|---|---|---|---|---|
| RED API | `da0f7dd` | `npm test -- appointment-outcomes.api.test.ts` in `server/` | Exit 1: T-86–T-91 failed 6/6 because the outcome route/status was absent | `F-13-red-server.txt` |
| RED UI | `da0f7dd` | `npm test -- appointment-outcomes.test.tsx` in `client/` | Exit 1: T-92 failed 3/3 because the action and labels were absent | `F-13-red-client.txt` |
| RED browser | `da0f7dd` | `npx playwright test tests/sprint-3-appointment-outcomes.spec.ts` in `e2e/` | Exit 1: T-93 failed 1/1 because the Completed action was absent | `F-13-red-e2e.txt` |
| GREEN API and regression | `e44a86d` | `npm test` in `server/` | Exit 0: 90/90 passed (18 files); T-90 ran ten concurrent outcome rounds | `F-13-green-server.txt` |
| GREEN UI and regression | `e44a86d` | `npm test` in `client/` | Exit 0: 35/35 passed (11 files) | `F-13-green-client.txt` |
| GREEN browser and regression | `e44a86d` | `npm test` in `e2e/` | Exit 0: 13/13 passed | `F-13-green-e2e.txt` |

Server typecheck and server/client builds passed. Migration `20261203173000_appointment_outcomes` applied to the existing test database with nine earlier migrations before the E2E seed reset. The client test fixture's TypeScript status type was tightened after the GREEN test run; this only changed test typing, and the subsequent client production build passed.
