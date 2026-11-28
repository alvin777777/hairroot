# F-08 test evidence

Contract PR #72 was reviewed and merged into `sprint-2-staging` as `7567e81` before the RED commit.

| Phase | Commit tested | Command | Result | Log |
|---|---|---|---|---|
| RED API | `94fe10f` | `npm test -- overlap.api.test.ts` in `server/` | Exit 1: T-54, T-56, T-57 and T-59 failed because overlap protection was absent; T-55 and T-58 passed as preservation checks | `F-08-red-server.txt` |
| RED UI | `94fe10f` | `npm test -- overlap.test.tsx` in `client/` | Exit 1: 2/2 failed on missing overlap feedback | `F-08-red-client.txt` |
| RED browser | `94fe10f` | `npx playwright test tests/sprint-2-overlap.spec.ts` in `e2e/` | Exit 1: overlapping booking was accepted instead of showing an error | `F-08-red-e2e.txt` |
| GREEN API and regression | `70b7e4f` | `npm test` in `server/` | Exit 0: 66/66 passed, including T-57's ten rounds for both race cases | `F-08-green-server.txt` |
| GREEN UI and regression | `70b7e4f` | `npm test` in `client/` | Exit 0: 25/25 passed | `F-08-green-client.txt` |
| GREEN browser and regression | `70b7e4f` | `npm test` in `e2e/` | Exit 0: 9/9 passed | `F-08-green-e2e.txt` |

Server and client builds passed. Existing F-06 T-41 and F-07 T-47 fixtures were changed to create their two 24-hour boundary bookings sequentially; their expected results stayed the same. E2E T-53 moved to a different day because its old slot fixture overlapped T-61's slot fixture during a full run.
