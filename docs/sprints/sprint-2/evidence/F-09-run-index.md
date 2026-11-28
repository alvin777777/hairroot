# F-09 test evidence

Contract PR #75 was reviewed and merged into `sprint-2-staging` as `047df9e` before the RED commit.

| Phase | Commit tested | Command | Result | Log |
|---|---|---|---|---|
| RED API | `5dfbd1d` | `npm test -- slot-maintenance.api.test.ts` in `server/` | Exit 1: T-62 to T-67 failed because PATCH and DELETE were absent | `F-09-red-server.txt` |
| RED UI | `5dfbd1d` | `npm test -- slot-maintenance.test.tsx` in `client/` | Exit 1: 2/2 failed because Edit was absent | `F-09-red-client.txt` |
| RED browser | `5dfbd1d` | `npx playwright test tests/sprint-2-slot-maintenance.spec.ts` in `e2e/` | Exit 1: T-69 failed because Edit was absent | `F-09-red-e2e.txt` |
| GREEN API and regression | `b1d0526` | `npm test` in `server/` | Exit 0: 72/72 passed, including T-67's three race forms, ten rounds each | `F-09-green-server.txt` |
| GREEN UI and regression | `b1d0526` | `npm test` in `client/` | Exit 0: 27/27 passed | `F-09-green-client.txt` |
| GREEN browser and regression | `b1d0526` | `npm test` in `e2e/` | Exit 0: 10/10 passed | `F-09-green-e2e.txt` |

Server typecheck and server/client builds passed. The F-09 migration was applied to the existing seeded local PostgreSQL database before the GREEN API run; its soft delete retains historical booking rows and limits the overlap constraint to live slots.
