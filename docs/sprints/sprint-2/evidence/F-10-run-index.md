# F-10 test evidence

Contract PR #78 was reviewed and merged into `sprint-2-staging` as `cdf06a5` before the RED commit.

| Phase | Commit tested | Command | Result | Log |
|---|---|---|---|---|
| RED API | `c0e664f` | `npm test -- recurring-slots.api.test.ts` in `server/` | Exit 1: T-70–T-75 failed because the series endpoint returned 404 | `F-10-red-server.txt` |
| RED UI | `c0e664f` | `npm test -- recurring-slots.test.tsx` in `client/` | Exit 1: T-76 failed because Repeat weekly was absent | `F-10-red-client.txt` |
| RED browser | `c0e664f` | `npx playwright test tests/sprint-2-recurring.spec.ts` in `e2e/` | Exit 1: T-77 failed because Repeat weekly was absent | `F-10-red-e2e.txt` |
| GREEN API and regression | `8427dcc` | `npm test` in `server/` | Exit 0: 78/78 passed; T-75 ran ten parallel-series rounds | `F-10-green-server.txt` |
| GREEN UI and regression | `8427dcc` | `npm test` in `client/` | Exit 0: 29/29 passed | `F-10-green-client.txt` |
| GREEN browser and regression | `8427dcc` | `npm test` in `e2e/` | Exit 0: 11/11 passed | `F-10-green-e2e.txt` |

Server typecheck and both builds passed. No migration was needed. During GREEN work, T-75 exposed a PostgreSQL exclusion-constraint deadlock when concurrent series each inserted a different week first. The implementation retries only the aborted occurrence; the exclusion constraint still decides whether it is created or reported as `SLOT_OVERLAP`.
