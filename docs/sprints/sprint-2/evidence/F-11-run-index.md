# F-11 test evidence

Contract PR #80 was reviewed and merged into `sprint-2-staging` as `e81e664` before the RED commit. No production code for F-11 preceded RED.

| Phase | Commit tested | Command | Result | Log |
|---|---|---|---|---|
| RED API | `f0ed4a0` | `npm test -- specialist-cancellation.api.test.ts` in `server/` | Exit 1: T-78–T-82 failed because the endpoint was absent; T-83 failed because cancellation metadata was absent | `F-11-red-server.txt` |
| RED UI | `f0ed4a0` | `npm test -- specialist-cancellation.test.tsx` in `client/` | Exit 1: T-84 failed because specialist cancellation and clinic status were absent | `F-11-red-client.txt` |
| RED browser | `f0ed4a0` | `npx playwright test tests/sprint-2-specialist-cancellation.spec.ts` in `e2e/` | Exit 1: T-85 failed because the cancellation action was absent | `F-11-red-e2e.txt` |
| GREEN API and regression | `9ee6605` | `npm test` in `server/` | Exit 0: 84/84 passed | `F-11-green-server.txt` |
| GREEN UI and regression | `9ee6605` | `npm test` in `client/` | Exit 0: 32/32 passed | `F-11-green-client.txt` |
| GREEN browser and regression | `9ee6605` | `npm test` in `e2e/` | Exit 0: 12/12 passed | `F-11-green-e2e.txt` |

Server typecheck and server/client builds passed. The additive migration applied successfully to a database with the previous eight migrations and existing seed data before test reset. T-82(b) ran ten cancellation/move races: in the five move-first rounds the specialist response counts were HTTP 404 = 5 and HTTP 409 = 0, and the final row stayed ACTIVE on the destination slot without cancellation metadata. The specialist 409 path, where the customer moves between the specialist's read and guarded write, was not observed in these runs. The five specialist-first rounds ended with the row CANCELLED by STAFF on its original slot and the customer move rejected with 409.
