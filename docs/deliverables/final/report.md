# CPE 334 Final Project Delivery: HairRoot

Complete integrated and verified product release. Semester 1/2026. Group TH-060_P1, Section 131.

| | |
|---|---|
| **Team** | ไอโว ปีเตอร์ อัลวิน รันเน่, 67070501051 (`alvin777777`); ทิฐินันท์ สอบกิ่ง, 67070501018 (`Ohmmykung09`) |
| **Theme and context** | Theme 1, Appointment and Scheduling System: consultation appointments at a hair transplant clinic |
| **Repository** | https://github.com/alvin777777/hairroot (public) |
| **Submitted release** | Tag `v1.0.0` = `63ecd40738e3019831194ca2a2ec801c5daec815`; release PR #101 (`sprint-3-staging` → `main`), merged 12 Dec 2026 00:41 (Bangkok) |
| **Deployed application** | https://hairroot-368003298307.asia-southeast1.run.app — Cloud Run revision `hairroot-sha-63ecd40738e3-48839075026-1`; `/api/version` reports `63ecd40738e3019831194ca2a2ec801c5daec815` and the footer shows *Version 63ecd40* |
| **Demonstration video** | https://youtu.be/oGIh2xBCtUU (YouTube, unlisted: viewable by anyone with the link), 3:50 |
| **Submission date** | [PENDING: date submitted to LEB2]. Due 13 Dec 2026 23:59. |

**Navigation**

| Part | Points | Pages | IDs covered | Status at the submitted release |
|---|---|---|---|---|
| A Final working product | 35 | {{page:Part A: Final working product}} | F-01–F-16, R-01, R-02 | All 16 features, R-01 and R-02 complete on `v1.0.0`; live demonstrations in A.2 |
| B Engineering process and team evidence | 15 | {{page:Part B: Engineering process and team evidence}} | Releases `v0.1.0-sprint1` to `v1.0.0`; chains F-11 (Sprint 2), F-13 (Sprint 3) | Complete, `v0.1.0-sprint1` to `v1.0.0` |
| C Final requirements and verification traceability | 20 | {{page:Part C: Final requirements and verification traceability}} | FR-01–FR-19, BR-01–BR-16, NFR-01–NFR-13 Every FR, BR and NFR has a final result on `v1.0.0` (C.1) |
| D Final QA and Product Definition of Done | 20 | {{page:Part D: Final QA and Product Definition of Done}} | Final suites, UAT-01–UAT-07 and the UAT-01, UAT-08–UAT-15 re-test, defect register, DoD | Final suites and post-deploy checks on `v1.0.0` complete; independent UAT re-test 9/9 PASS on `v1.0.0` (D.3); acceptance decision pending |
| E Demonstration video | 10 | {{page:Part E: Demonstration video}} | Video ≤ 4 minutes | 3:50 on `v1.0.0`; link on the cover and in Part E |
| Appendices | — | {{page:Appendices}} | SRS, feature inventory, SDS, plan, all contracts | Included from the repository at the submitted release |

<!-- TOC -->

## Part A: Final working product

### A.1 Product completion table

Every feature from the feature inventory (Appendix B) with its final status. Every acceptance test of every feature passed on `v1.0.0` (D.1, C.1); no feature is incomplete or dropped. Status values: *Complete* (contract tests and regression pass on the final release, and the feature is shown live in A.2 or checked by its automated end-to-end test), *Incomplete* (part of the AC is missing; the gap is stated), *Not delivered*.

| Feature | Sprint | AC | Final status | Evidence |
|---|---|---|---|---|
| F-01, F-02 Sign-in, sign-out and role access | 1 | AC-01–AC-08 | Complete | D.1, A.3 |
| F-03 Specialist publishes slots | 1 | AC-10–AC-13 | Complete | D.1 |
| F-04 Customer books a slot | 1 | AC-14–AC-19, AC-15b, AC-24, AC-27 | Complete | A.2 |
| F-05 Booking views | 1 | AC-20–AC-23, AC-26 | Complete | A.2 |
| F-16 Public booking pulse | 2 | AC-28–AC-34 | Complete | D.1 |
| F-06 Customer cancellation, 24-hour cutoff | 2 | AC-35–AC-39 | Complete | A.2 |
| F-07 Rescheduling | 2 | AC-40–AC-45 | Complete | A.2 |
| F-08 Overlap protection | 2 | AC-46–AC-51 | Complete | D.1 |
| F-09 Slot maintenance | 2 | AC-52–AC-58 | Complete | D.1 |
| F-10 Weekly recurring slots | 2 | AC-59–AC-64 | Complete | D.1 |
| F-11 Specialist cancellation with reason | 2 | AC-65–AC-70 | Complete | A.2, A.3 |
| F-13 Appointment outcomes | 3 | AC-71–AC-76 | Complete | A.2 |
| F-12 Filtering | 3 | AC-77–AC-82 | Complete | A.2, C.2 |
| F-14 Booking history | 3 | AC-83–AC-88 | Complete | A.2 |
| F-15 Appointment summary | 3 | AC-89–AC-93 | Complete | A.2 |
| R-01 UI quality | 3 | AC-94, AC-95 | Complete | D.1 |
| R-02 Delivery: configuration, Docker, CI/CD, GCP | 1–3 | AC-25; NFR-07, NFR-11, NFR-12 | Complete | D.5 |

### A.2 Program demonstrations on the final release

Method: the same capture as Deliverable 2 B.6 (visible Playwright browser, passwords typed by the tester, banner with URL, Bangkok time and account, app footer *Version*), run against the final release. Each demonstration gives feature/AC IDs, role, starting conditions, steps, expected and actual results.

Captured on 12 Dec 2026 between 01:13 and 01:22 (Bangkok) against the deployed final release; every screenshot's footer shows *Version 63ecd40*. ไอโว ran `docs/deliverables/final/evidence/live-capture-final.mjs` in a visible Chromium with three separate sessions: S1 (Dr. Somchai), C1 (Anan) and S2 (Dr. Nida). The tester typed each password; the script fills only the email and never reads the password field. Each screenshot has a banner showing the URL, the Bangkok time, the signed-in account and the IDs being demonstrated. The step under test is outlined in red. API results appear in a yellow panel; their status and code are also recorded in `live-capture-log.json`. Tall schedule pages are cropped to the banner, the header, each outlined box and the footer (`live-crop.py`); the originals are kept outside the repository.

**Journey 1: weekly series, filtered booking, persistence (F-10, F-03, F-12, F-04).**

| | |
|---|---|
| Role and start | S1 and C1 signed in; no times on Mon 11 Jan 2027 at 15:33 |
| Steps | S1 adds a 30-minute time at 15:33 that repeats weekly for 2 weeks. C1 filters **Book** to Dr. Somchai Prasert on 2027-01-11, picks 15:33 and books it with the topic *Final live journey 1812*. C1 then reloads the booking. |
| Expected | *Added 2 of 2 times*. The filter shows only Dr. Somchai on that date. The booking is confirmed and still there after the reload. |
| Actual | As expected; booking 18 was read back after the reload. |

![F-10 / F-03: S1 adds a weekly series of 2; the first time, Mon 11 Jan 15:33, is outlined](../img/01a-S1-adds-weekly-series.png)
*F-10 / F-03: S1 adds a weekly series of 2; the first time, Mon 11 Jan 15:33, is outlined*

![F-12 AC-77/78: C1 filters by specialist and date](../img/01b-C1-filters-specialist-date.png)
*F-12 AC-77/78: C1 filters by specialist and date*

![F-04: booking 18 read back after a reload](../img/01c-C1-booked-after-reload.png)
*F-04: booking 18 read back after a reload*

**Journey 2: move, clinic cancellation, history (F-07, F-11, F-14).**

| | |
|---|---|
| Role and start | Booking 18 is active on Mon 11 Jan 15:33; the series has a free time on Mon 18 Jan 15:33 |
| Steps | C1 clicks **Change time**, chooses Mon 18 Jan 15:33 and confirms. S1 cancels the booking with the reason *Doctor unavailable (final demo)* and opens **History** in the Bookings section. C1 opens the booking. |
| Expected | The booking moves to the second week. The clinic cancellation shows its reason to the customer. Both roles see the History: *Booked for*, *Moved from … to …*, *Cancelled by the clinic: reason*. |
| Actual | As expected for both roles. |

![F-07: C1 moves the booking to the second week](../img/02a-C1-moves-booking.png)
*F-07: C1 moves the booking to the second week*

![F-11 + F-14: S1 cancels with a reason and reads the History in the Bookings section](../img/02b-S1-cancels-and-reads-history.png)
*F-11 + F-14: S1 cancels with a reason and reads the History in the Bookings section*

![F-14 AC-83/88: C1 sees Booked, Moved and Cancelled by the clinic with the reason](../img/02c-C1-history-booked-moved-cancelled.png)
*F-14 AC-83/88: C1 sees Booked, Moved and Cancelled by the clinic with the reason*

**Journey 3: appointment outcome and summary (F-13, F-15).**

| | |
|---|---|
| Role and start | S1 added a time starting at 01:22, and C1 booked it at 01:13 |
| Steps | S1 reads the **Summary**. After 01:22, S1 clicks **Completed** on the booking and confirms. S1 reads the Summary again. C1 opens the booking. |
| Expected | Completed is recorded. In the summary, Booked goes down by one and Completed goes up by one. Utilisation, (booked + completed + no-show) ÷ slots, does not change. C1 sees *Completed* with no change actions and *Marked completed* in the History. |
| Actual | Before: slots 100, booked 13, cancelled 2, completed 1, no-show 0, utilisation 14.0%. After: booked 12, completed 2, utilisation 14.0%. C1 saw *Completed* and *Marked completed*. |

![F-15: summary before the outcome](../img/03b-S1-summary-before.png)
*F-15: summary before the outcome*

![F-13 + F-15 AC-93: Completed recorded; Completed 1 → 2, Booked 13 → 12](../img/03c-S1-completed-summary-after.png)
*F-13 + F-15 AC-93: Completed recorded; Completed 1 → 2, Booked 13 → 12*

![F-13 AC-76 + F-14: C1 sees Completed and Marked completed](../img/03d-C1-completed-with-history.png)
*F-13 AC-76 + F-14: C1 sees Completed and Marked completed*

**Rule rejections and backend protection (F-06, F-13, F-08, F-15).** The UI hides these actions, so each request was sent to the API directly from the signed-in page.

| Request | Role | Expected | Actual |
|---|---|---|---|
| `POST /api/bookings/:id/cancel` on the booking starting at 01:22 (under 24 hours away) | C1 | 422 `CANCELLATION_CLOSED` (BR-09) | 422 `CANCELLATION_CLOSED` |
| `POST /api/schedules/1/bookings/:id/outcome` before 01:22 | S1 | 422 `BOOKING_NOT_STARTED` (BR-14) | 422 `BOOKING_NOT_STARTED` |
| `POST /api/bookings` for Dr. Nida's time at 01:22, while C1 already has a booking with Dr. Somchai then | C1 | 409 `BOOKING_OVERLAP` (BR-11) | 409 `BOOKING_OVERLAP` |
| `GET /api/schedules/1/summary` for S1's schedule | S2 | 403 `FORBIDDEN` (BR-15) | 403 `FORBIDDEN` |

![F-06: 422 CANCELLATION_CLOSED](../img/04a-C1-cancel-inside-24h-422.png)
*F-06: 422 CANCELLATION_CLOSED*

![F-13: 422 BOOKING_NOT_STARTED](../img/04b-S1-outcome-before-start-422.png)
*F-13: 422 BOOKING_NOT_STARTED*

![F-08: 409 BOOKING_OVERLAP](../img/04c-C1-overlap-409.png)
*F-08: 409 BOOKING_OVERLAP*

![F-15 AC-92: 403 when another specialist reads the summary](../img/04d-S2-summary-other-schedule-403.png)
*F-15 AC-92: 403 when another specialist reads the summary*

After the overlap check, S2's extra time was removed. The test data made in these journeys is synthetic and stays on the live service.

### A.3 Access restrictions on every protected endpoint

Backend checks, not hidden UI controls. The table lists each protected endpoint, including those added after Sprint 1, with the automated test that sends the request without a session, with the wrong role, and for another user's record.

| Endpoint | Unauthenticated | Wrong role | Another user's record | Tests |
|---|---|---|---|---|
| `GET/POST /api/bookings`, `GET /api/bookings/:id` | 401 | 403 (staff) | 404 (another customer) | T-06, T-21, T-39 (E2E) |
| `POST /api/bookings/:id/cancel` | 401 | 403 | 404 | T-42 |
| `POST /api/bookings/:id/reschedule` | 401 | 403 | 404 | T-48 |
| `GET /api/schedules/:id/slots` | 401 | 403 (customer) | 403 (unassigned specialist) | T-06, T-23 |
| `POST/PATCH/DELETE /api/schedules/:id/slots…` | 401 | 403 (customer) | 403 (another specialist) | T-13, T-66 |
| `POST /api/schedules/:id/slots/series` | 401 | 403 | 403 | T-74 |
| `POST /api/schedules/:id/bookings/:id/cancel` | 401 | 403 | 403 / 404 | T-81 |
| `POST /api/schedules/:id/bookings/:id/outcome` | 401 | 403 | 403 / 404 | T-89 |
| `GET /api/slots/available`, `GET /api/specialists` | 401 | 403 | — | T-97 |
| `GET /api/schedules/:id/bookings` | 401 | 403 | 403 | T-97 |
| `GET /api/bookings/:id/history`, `GET /api/schedules/:id/bookings/:id/history` | 401 | 403 | 404 (another customer) / 403 (another specialist) | T-105 |
| `GET /api/schedules/:id/summary` | 401 | 403 | 403 (another specialist) | T-113 |

Every test ID above is in the test files at `v1.0.0`, and all of them passed in the final run (D.1). Unauthenticated requests to the deployed final release were checked on 12 Dec 2026 00:56: `GET /api/bookings/mine`, `GET /api/schedules/1/summary` and `GET /api/bookings/1/history` each returned 401 `UNAUTHENTICATED` (`docs/deliverables/final/evidence/v1-live-api-health.txt`). With a signed-in session, S2 reading S1's schedule summary got 403 `FORBIDDEN` on the live final release (A.2, *Rule rejections*).

## Part B: Engineering process and team evidence

### B.1 Release history

Every release was a reviewed PR from a staging branch into `main`; each merge into `main` ran `deploy.yml` (build, migrate, deploy to Cloud Run, smoke test).

| Release | PR into `main` | Merge commit | Date (Bangkok) | Content |
|---|---|---|---|---|
| `v0.1.0-sprint1` | #25 | `d1e8d81` | 10 Nov 2026 21:08 | Sprint 1: F-01–F-05 (Deliverable 1) |
| Lab 5 | #47 | `e1a408a` | 22 Nov 02:37 | Deploy workflow and version footer |
| Lab 5 fix | #50, #52 | `c40463c`, `ac0a57b` | 22 Nov 11:27, 13:07 | Deploy verification (L5-F01) |
| Lab 6 fix | #59 | `cbaf1ba` | 27 Nov 16:37 | HR-F01 topic validation; DineQ re-test R02 |
| Lab 7 change | #65 | `b29aef9` | 28 Nov 15:30 | L7-C01: 30-minute minimum for new slots |
| `v0.2.0-sprint2` | #90 | `59c2add` | 3 Dec 18:35 | Sprint 2: F-06–F-11, F-16; deploy run 47097425881 |
| `v0.3.0-rc1` | #92 | `8e8ae59` | 3 Dec 19:45 | D2 candidate: F-13; deploy run 47108800366 |
| `v1.0.0` | #101 | `63ecd40` | 12 Dec 00:41 | Final: F-12, F-14, F-15, R-01; deploy run 48839075026 |

### B.2 Issue and PR chains from different sprints

**Chain 1 (Sprint 2): F-11 specialist cancellation.**

| Step | ID and branch | Author | Reviewer and substance | Date (Bangkok) |
|---|---|---|---|---|
| Issue | #79 | ไอโว | — | 28 Nov |
| Contract | PR #80, `docs/f11-specialist-cancel-contract` | ไอโว | ทิฐินันท์ requested changes: in T-82(b) a move that commits before the specialist's read gives 404, not 409. Contract revised; approved | Merged 29 Nov 14:13 |
| RED, GREEN | PR #83, `codex/f11-specialist-cancel` | ทิฐินันท์ | ไอโว approved after a local run (84/84, 5/5 repeats, 32/32), noting the unobserved 409 path and differing badge wording | Merged 30 Nov 05:05 |
| Follow-up | PR #85 | ทิฐินันท์ | ไอโว approved: wording aligned, race counts recorded | Merged 3 Dec 16:56 (`b78119e`) |
| Release | PR #90 → `v0.2.0-sprint2` | ทิฐินันท์ | CI, migration job, smoke test passed | 3 Dec 18:35 |

**Chain 2 (Sprint 3): F-13 appointment outcomes.**

| Step | ID and branch | Author | Reviewer and substance | Date (Bangkok) |
|---|---|---|---|---|
| Issue | #86 (Sprint 3 contracts) | ไอโว | — | 3 Dec 14:49 |
| Contract | PR #87, `docs/sprint-3-contracts` | ไอโว | ทิฐินันท์ approved after checking F-13 against the F-06/F-07/F-11 paths: only started ACTIVE bookings transition, guarded update on status and slot, error order, AC-71–76 and T-86–93 | Merged 3 Dec 17:00 |
| RED, GREEN | PR #89, `codex/f13-appointment-outcomes`; RED `da0f7dd`, GREEN `e44a86d` | ทิฐินันท์ | ไอโว approved after a local run (server 90/90, client 35/35, E2E 13/13, 30 extra T-90 race rounds), with two non-blocking test notes | Merged 3 Dec 18:41 (`53f9818`) |
| Release | PR #92 → `v0.3.0-rc1` | ทิฐินันท์ | ไอโว approved: code identical to the reviewed head; CI 47099275164 passed | 3 Dec 19:45; deploy run 47108800366 |

### B.3 TDD evidence by sprint

| Sprint | Feature or change | RED | GREEN | Logs |
|---|---|---|---|---|
| 1 | F-01–F-05 | Deliverable 1 | `d1e8d81` | Deliverable 1 |
| Lab 6 | HR-F01 topic length | PR #58 | `cbaf1ba` | `docs/labs/lab-06/` |
| Lab 7 | L7-C01 30-minute minimum | `9b3816d` | PR #63 | Lab 7 report |
| 2 | F-07–F-11 | See D2 B.3 | `9fab284`, `70b7e4f`, `b1d0526`, `8427dcc`, `9ee6605` | `docs/sprints/sprint-2/evidence/` |
| 3 | F-13 | `da0f7dd` (6/6, 3/3, 1/1 failing) | `e44a86d` (90/90, 35/35, 13/13) | `docs/sprints/sprint-3/evidence/F-13-*` |
| 3 | F-12 (PR #96) | Retrospective: the review fixes' tests run against the pre-fix `44e0dbf` (5 failed, 7 passed). The first commit `ff92084` held both the tests and the code, so there was no separate RED commit; the run index states this | `021affd`, `9cfcf25` (client 41/41; CI 48691821097) | `docs/sprints/sprint-3/evidence/F-12-*` |
| 3 | R-01 (PR #98) | `99db8b8` (T-115 4 failed; T-116 failed at 1108 px > 375 px) | `7909f1f` (client 48/48, E2E 15/15) | `R-01-*` |
| 3 | F-14 (PR #99) | `bf079ac` (server 6, client 5, E2E 1 failing) | `5d55669` (server 100/100, client 53/53, E2E 16/16) | `F-14-*` |
| 3 | F-15 (PR #100) | `b4e9c18` (server 4, client 4, T-116 Summary step failing) | `467cae8` (server 104/104, client 57/57, E2E 16/16) | `F-15-*` |

### B.4 Contributions and AI use

| Student | Contribution |
|---|---|
| ไอโว ปีเตอร์ อัลวิน รันเน่ | Contracts for F-07–F-11 and all of Sprint 3 (F-12–F-15, R-01); implementation of R-01 (#98), F-14 (#99) and F-15 (#100), with RED, GREEN and evidence; reviews with local test runs of the F-11, F-13 and F-12 implementation PRs and of the release PRs, including #101; live demonstrations; SRS, SDS and traceability; reports |
| ทิฐินันท์ สอบกิ่ง | F-16 and F-06 contracts and implementation; RED, GREEN and evidence for F-06–F-13 and F-12 (#96); reviews of the contracts and of R-01, F-14 and F-15; every release PR (#90, #92, #101), tags, CI and deployment |

| Student | AI tool | Used for |
|---|---|---|
| ไอโว | Claude Code (Anthropic) | Drafting contracts and reports; writing the R-01, F-14 and F-15 tests and code; reviewing PRs and running tests locally; scripting the live capture. Results were checked against the repository, test output and the live service, and every PR was reviewed by the teammate before it was merged |
| ทิฐินันท์ | OpenAI Codex | Writing code, tests and evidence for Sprints 2 and 3; reviewing and merging PRs; checking deployments; results checked against the repository and real test output |

## Part C: Final requirements and verification traceability

### C.1 Requirements-to-verification results matrix

Every baseline FR, BR and NFR from the SRS (Appendix A), generated from `docs/traceability.md` and the test files at the submitted release. *Earlier result* is history only; the assessed result is the last column, from the final release. Result values: PASS, FAIL, SKIPPED, INCOMPLETE.

<!-- matrix -->

### C.2 NFR measurements against targets

| NFR | Target (SRS) | Method | Result | Version |
|---|---|---|---|---|
| NFR-10 | `GET /api/slots/available` p95 ≤ 500 ms with 1,000 future slots, 100 requests after 10 warm-ups | T-101 `npm run measure:available` (Apple M3, 16 GB, PostgreSQL 16 in Docker) | PASS: 3 runs, p95 31.86, 32.56 and 34.05 ms (`v1-t101.txt`). Earlier review run on `44e0dbf`: filtered 32.5–32.9 ms, unfiltered 34.1–34.5 ms | `v1.0.0` (`63ecd40`) |
| NFR-06 | Bookings survive restart and redeploy | M-01: read back a booking created before the final deploy | PASS: booking 1, created 22 Nov 2026, read back signed in on 12 Dec 2026 01:13, after the 12 Dec deploy (D.5) | `v1.0.0` (`63ecd40`) |
| NFR-07 | No secrets in Git | M-02 search on the release tag | PASS: only `.env.example` files are tracked; `.env` files are ignored; no key or token pattern matches; the only password values are placeholders and CI-only test values (`v1-m02-secrets.txt`) | `v1.0.0` (`63ecd40`) |
| NFR-08 | Distinct loading, empty and error states on data screens | T-26, T-36, T-98, T-99, T-108, T-114, T-115 | PASS in the final suites (D.1) | `v1.0.0` (`63ecd40`) |
| NFR-09 | No horizontal page scroll at 375 px on the core journeys | T-116 (Playwright, 375 × 812, long unbroken topic) | PASS: `scrollWidth ≤ innerWidth` on all 7 pages, including booking detail with History and My schedule with Bookings and Summary; S3-D01 fixed (`v1-t116/*.png`) | `v1.0.0` (`63ecd40`) |
| NFR-11, NFR-12 | Deployed from `main` with durable PostgreSQL; version identifiable | Deploy run, `/api/version`, footer | PASS: deploy run 48839075026 (push to `main`): `test-and-docker` and `deploy` succeeded; migration job `hairroot-migrate-g9hpt` succeeded; `/api/version` and the footer show `63ecd40` (D.5) | `v1.0.0` (`63ecd40`) |

### C.3 Approved changes and baseline revisions

| ID | Change | Requirements | Approved in | Released in |
|---|---|---|---|---|
| C-01 | Context changed to a hair transplant clinic | All | Deliverable 1 | `v0.1.0-sprint1` |
| C-02 | Booking-app style screens; AC-27, T-27 | FR-05, FR-06 | Deliverable 1 | `v0.1.0-sprint1` |
| C-03 | Public booking pulse added | FR-19, BR-16, NFR-13 | PR #24 | `v0.2.0-sprint2` |
| HR-F01 | Topic length by user-perceived characters; no emoji | BR-08, AC-15b | Lab 6, PR #58 | `cbaf1ba` |
| L7-C01 | New slots 30–120 minutes | BR-03 | Lab 7, PR #61 (TA approval not obtained) | `b29aef9` |
| D-08 | An appointment outcome is final | FR-16, BR-14 | PR #87 | `v0.3.0-rc1` |

## Part D: Final QA and Product Definition of Done

### D.1 Final build, automated suite and CI

Run by ไอโว on 12 Dec 2026 00:53–00:56 (Bangkok), on a detached checkout of tag `v1.0.0` (`63ecd40`). Machine: Apple M3, 16 GB, macOS, Node.js 20, PostgreSQL 16 in Docker. Full verbose logs are in `docs/deliverables/final/evidence/`.

| Suite | Command | Passed | Failed | Skipped | Log |
|---|---|---|---|---|---|
| Server API and unit (Vitest, Supertest, real PostgreSQL) | `cd server && npm test -- --reporter=verbose` | 104 (22 files) | 0 | 0 | `v1-server.txt` |
| Server build and typecheck | `npm run build`, `npm run typecheck` | passed | — | — | `v1-server-build.txt` |
| Client component (Vitest, Testing Library) | `cd client && npx vitest run --reporter=verbose` | 57 (15 files) | 0 | 0 | `v1-client.txt` |
| Client build (`tsc` + Vite) | `npm run build` | passed | — | — | `v1-client-build.txt` |
| End-to-end (Playwright, Chromium) | `cd e2e && npx playwright test` | 16 | 0 | 0 | `v1-e2e.txt` |
| NFR-10 measurement | `cd server && npm run measure:available` (3 runs) | 3 of 3 under target | 0 | — | `v1-t101.txt` |
| CI on the release | deploy run 48839075026, job `test-and-docker` (server, client, E2E, Docker build) then `deploy` | success | — | — | GitHub Actions |

No test is skipped or disabled: there is no `.skip`, `.only` or `.todo` in `server/tests`, `client/tests` or `e2e/tests` at the tag. T-104 prints a database error on stderr. That error is expected: the test forces the event insert to fail and checks the rollback.

### D.2 Automated test excerpts

**Domain and cross-feature rule: T-82**, a specialist cancel racing a customer cancel and a customer move (F-11 with F-06 and F-07):

<!-- excerpt: server/tests/specialist-cancellation.api.test.ts 102 137 ts -->

**Access restriction: T-81**, role, schedule ownership and IDs:

<!-- excerpt: server/tests/specialist-cancellation.api.test.ts 90 100 ts -->

Both tests passed on `v1.0.0` (`v1-server.txt`). `specialist-cancellation.api.test.ts` is unchanged between `v0.3.0-rc1` and `v1.0.0`, so the line ranges above still match the file at the release.

### D.3 Independent UAT and re-test records

Lab 6 cases UAT-01 to UAT-07 (Sprint 1 scope) were executed by the independent team DineQ; HR-F01 (UAT-07) was re-tested as R02 and passed on `cbaf1ba` on 27 Nov. The final release changed the journeys these cases cover, so UAT-01 was re-run and eight new cases (UAT-08 to UAT-15) were written for the journeys added in Sprints 2 and 3 (`uat-v1.md`).

**Re-test on the final release.** Tester: Siwarak Chatvichai (BBINGOAL), team DineQ, TH-007_P9, not a member of HairRoot. Date: 12 Dec 2026, 12:36–12:47 (Bangkok), on the live service. The tester read `/api/version` at the start, middle and end of the session; every read returned commit `63ecd40738e3019831194ca2a2ec801c5daec815` (`v1.0.0`). Browser: Chromium 158 at 1280×900, plus 375×812 for UAT-15. At the tester's request the steps were run as Codex-assisted Playwright browser actions, not by hand; the record says so and does not claim a physical phone was used. The tester ran the handoff pack unchanged (SHA-256 of `uat-v1.md` matches the pack's `sourceHandoffSHA256`). Package, with 37 screenshots and JSON page observations: `uat-v1-dineq/` (file hashes in `manifest.json`).

| Case | Journey | Tester | Version | Expected | Actual | Result |
|---|---|---|---|---|---|---|
| UAT-01 | Add a time, book it, retrieve it | DineQ (Lab 6) | Sprint 1 | — | — | See Lab 6 record |
| UAT-07-R02 | Emoji prohibition | DineQ | `cbaf1ba` | Rejected | Rejected | PASS, 27 Nov |
| UAT-01 (re-run) | Add a time, book it, read it back (F-03, F-04, F-05, F-14) | DineQ | `v1.0.0` | Booking confirmed; in My bookings and detail after reload; History *Booked for …* | Booking 20 (27 Dec 14:23) confirmed; listed, and detail and History kept after reload | PASS, 12 Dec 12:40 |
| UAT-08 | Filter, then book (F-12) | DineQ | `v1.0.0` | Only Dr. Somchai's times on D; From > To shows the field error; no stuck "Loading…" | As expected; error *From date must be on or before To date.* | PASS, 12 Dec 12:40 |
| UAT-09 | Move a booking (F-07) | DineQ | `v1.0.0` | Booking at T + 1 h; T *Available* again; History *Moved from … to …* | Booking 21 moved 15:23 → 16:23 (200); 15:23 Available; History records the move | PASS, 12 Dec 12:42 |
| UAT-10 | Cancel and the 24-hour rule (F-06, BR-09) | DineQ | `v1.0.0` | Cancel succeeds with *Cancelled by you*; for a booking 2 h away, Cancel and Change time not offered | Booking 21 cancelled; booking 22 (about 2 h away) shows neither action | PASS, 12 Dec 12:42 |
| UAT-11 | Clinic cancellation with a reason (F-11, F-14) | DineQ | `v1.0.0` | Customer sees *Cancelled by the clinic* and the reason; both Histories show the events | Booking 23 cancelled with *Doctor unavailable* (200); shown to C1; both Histories match | PASS, 12 Dec 12:44 |
| UAT-12 | Overlap protection (F-08, BR-11) | DineQ | `v1.0.0` | Second booking at the same time refused | Booking 24 with S1 confirmed; S2 attempt refused, 409 `BOOKING_OVERLAP` with the user message | PASS, 12 Dec 12:44 |
| UAT-13 | Outcome and summary (F-13, F-15, BR-14) | DineQ | `v1.0.0` | No outcome before start; after **Completed**, Summary Completed +1; customer sees *Completed*, History *Marked completed* | No button at 12:38 for a 12:44 start; Completed after the start (200); Summary Completed 2 → 3; customer view and History as expected | PASS, 12 Dec 12:45 |
| UAT-14 | Access restriction (BR-05, BR-15) | DineQ | `v1.0.0` | S2 sees only her own service; no S1 booking, summary or history | Only Dr. Nida's service and summary; nothing from S1 | PASS, 12 Dec 12:44 |
| UAT-15 | Phone width (NFR-09, R-01) | DineQ | `v1.0.0` | No sideways scroll at 375 px; long text wraps | Book, My bookings, detail and My schedule all 375 px wide with no overflow; a 200-character topic wraps | PASS, 12 Dec 12:46 |

![UAT-12, tester's capture: C1's second booking at 27 Dec 18:23 refused (409 BOOKING_OVERLAP); footer Version 63ecd40](../uat-v1-dineq/evidence/HR-UAT12-OVERLAP-REFUSED.png)
*UAT-12, tester's capture: C1's second booking at 27 Dec 18:23 refused (409 BOOKING_OVERLAP); footer Version 63ecd40*

![UAT-13, tester's capture: S1's Summary after Completed; Completed count 3 (was 2)](../uat-v1-dineq/evidence/HR-UAT13-SUMMARY-AFTER.png)
*UAT-13, tester's capture: S1's Summary after Completed; Completed count 3 (was 2)*

Result: 9 PASS, 0 FAIL, 0 not executed. The tester found no product defect in these cases, and states that this is bounded to the supplied steps and data. Two problems in the tester's own automation (a text wait, and a native confirmation dialog that Playwright dismissed by default) were fixed during the run and are recorded in the package; none was a product failure, and no booking was duplicated. The tester did not use an acceptance decision to summarise the PASS rows: the pack records the final decision (Accepted / Accepted with limitations / Not accepted) as **not yet given** (D.7).

Not covered by an independent case: editing, removing and repeating times (F-09, F-10) and the public Home page (F-16). The handoff listed them as changed but gave no steps for them, and the tester did not mark them tested. They are covered by the automated suites (D.1) and shown live in A.2.

### D.4 Defect, change and debt register

| ID | Severity | Affected behaviour | Status | Fix or re-test version |
|---|---|---|---|---|
| HR-F01 | Major | Topic length and emoji (BR-08) | Resolved | `cbaf1ba`; DineQ R02 PASS |
| L5-F01 | Major (pipeline) | Deploy verification failed on a serving revision | Resolved | `ac0a57b`; run 44992339630 |
| S2-D02 | Major | Concurrent weekly series could deadlock (AC-62) | Resolved | PR #82; T-75 |
| S2-D01 | Minor (test debt) | Specialist 409 path of AC-69 not observed | Open, deferred: the guarded update is covered by T-82, but the exact interleaving that returns 409 to the specialist has no deterministic test | — (D.8) |
| S3-D01 | Minor (UI) | Long unbroken topic overflows the specialist schedule (NFR-09) | Resolved in R-01 (`7909f1f`, PR #98) | T-116 on `v1.0.0` |
| S3-D02 | Cosmetic | Booking confirmation notice reappears after reload or move | Open, deferred: not in the R-01 scope; no data or rule is affected | — (D.8) |
| F12-R01 | Minor (UI) | Filter 400 leaves "Loading…" on screen; Bookings list stale after actions (PR #96 review, 9 Dec) | Resolved in PR #96 (`021affd`); re-reviewed and approved 11 Dec | T-98, T-99, T-84, T-92 on `v1.0.0` |
| L7-D01 | Data | Lab 7 check slot 115 (20 Dec 10:00) left on the live service | Resolved: S1 removed it with F-09 on 12 Dec 2026 01:13 (`DELETE /api/schedules/1/slots/115` → 204) | `v1.0.0`; `live-capture-log.json` |

### D.5 Deployment evidence and post-deployment checks

| Item | Evidence |
|---|---|
| Trigger | Merge of PR #101 into `main`, 12 Dec 2026 00:41 (Bangkok); push event on `63ecd40` |
| Workflow | Deploy run 48839075026: `test-and-docker` 00:41–00:43, `deploy` 00:43–00:45, both successful |
| Migration | Cloud Run job execution `hairroot-migrate-g9hpt` applied `20261211000000_booking_history` (F-14) and succeeded |
| Revision | `hairroot-sha-63ecd40738e3-48839075026-1`, region `asia-southeast1`, PostgreSQL on Cloud SQL |
| Workflow smoke test | Health, readiness with the database, and the UI passed (release notes for `v1.0.0`) |

Post-deploy checks:

| Check | Date and time (Bangkok) | Tester | Result | Evidence |
|---|---|---|---|---|
| `/api/version` | 12 Dec 2026 00:56 | ไอโว | `{"commit":"63ecd40738e3019831194ca2a2ec801c5daec815"}` | `v1-live-api-health.txt` |
| `/api/ready` | 12 Dec 2026 00:56 | ไอโว | `{"status":"ready","db":"connected"}` | same |
| `/api/health` | 12 Dec 2026 00:56 | ไอโว | 200 `{"status":"ok"}` | same |
| Footer on Home | 12 Dec 2026 00:56 | ไอโว | *Version 63ecd40* | `v1-live-home-footer.png`, `v1-live-post-deploy.json` |
| Protected endpoints without a session | 12 Dec 2026 00:56 | ไอโว | 401 `UNAUTHENTICATED` for bookings, history and summary | `v1-live-api-health.txt` |
| Durable data after the final redeploy (M-01, NFR-06) | 12 Dec 2026 01:13 | ไอโว (C1 session) | Booking 1, created 22 Nov 2026 03:16 (Bangkok), weeks before the 12 Dec deploy, read back with `GET /api/bookings/1` → 200; its History shows the F-14 backfill | `00-C1-persistence-before-deploy.png`, `live-capture-log.json` |

### D.6 Setup summary

| Step | Command or setting |
|---|---|
| Dependencies | Node.js 20 or later, npm, Docker; PostgreSQL 16 in Docker on port 5435, with a separate `hairroot_test` database for API tests |
| Environment | `server/.env` from `server/.env.example`: `DATABASE_URL`, `SEED_DEMO_PASSWORD`, `SEED_RESET`, `PORT`, `CLIENT_ORIGIN`, `NODE_ENV`; `client/.env`: `VITE_API_URL` (empty for same origin). Values are local and synthetic; production values are in Secret Manager |
| Database | `cd server && npm install && npx prisma generate && npm run db:migrate && npm run db:seed`; the seed is rerunnable; `SEED_RESET=true` starts clean and is refused in production |
| Run | `npm run dev` in `server/` (API on 3001) and `client/` (UI on 5173); or `docker compose up --build` (app on 3000) |
| Tests | `npm test` in `server/`, `client/` and `e2e/` (after `npx playwright install chromium`); `npm run measure:available` in `server/` for NFR-10 |
| Deploy | A PR into `main` runs `ci-docker.yml`; the merge runs `deploy.yml`: build, push to Artifact Registry, `prisma migrate deploy`, deploy to Cloud Run (`asia-southeast1`), smoke test `/api/ready` |
| Accounts | Synthetic seeded accounts; passwords through the private course handoff, never in Git or this PDF |

Checked against `README.md` at `v1.0.0`: the database port and test database, the Prisma and seed commands, `SEED_RESET`, the ports 3000, 3001 and 5173, `docker compose up --build` and the Playwright install all match, and so does the `server/.env.example` variable list. `npm run measure:available` is a script in `server/package.json` and is not listed in the README.

### D.7 Product Definition of Done review

| DoD item | Evidence | Met? |
|---|---|---|
| Required behaviour for every feature | A.1, A.2, C.1 | Yes: every FR, BR and NFR passed on `v1.0.0`, and the major journeys were shown live (A.2) |
| Contract before implementation; RED then GREEN | B.2, B.3 | Yes for every feature, with one recorded exception: the F-12 RED was run retrospectively (B.3) |
| Automated suites pass on the final commit; none disabled | D.1 | Yes: 104 + 57 + 16, 0 failed, 0 skipped |
| Teammate review on every implementation PR; staging integration | B.1, B.2 | Yes: #96 reviewed by ไอโว; #98, #99, #100 reviewed by ทิฐินันท์; all merged to `sprint-3-staging`, then released by #101 (reviewed by ไอโว) |
| Independent acceptance of affected journeys | D.3 | Re-tested: DineQ ran UAT-01 and UAT-08 to UAT-15 on `v1.0.0`, 9 PASS, 0 FAIL. Acceptance decision: [PENDING: the tester's Accepted / Accepted with limitations / Not accepted, with name and date] |
| Deployed from `main`; post-deploy checks; durable data | D.5 | Yes: deploy run 48839075026, the post-deploy checks, and booking 1 (22 Nov) read back on `v1.0.0` |
| Documents and setup current at the release | Appendices, D.6 | Yes: appendices built from the tag; D.6 checked against the README |

### D.8 Known limitations and technical debt

| Item | Kind | Impact | Next action |
|---|---|---|---|
| F-14 cannot rebuild reschedules made before it | Limitation (disclosed in the contract and the `v1.0.0` release notes) | History for older bookings starts at their current slot | None planned; documented |
| F-14 backfill has no outcome events | Limitation (`v1.0.0` release notes) | Bookings marked Completed or No-show before F-14 show only *Booked for …*; their status is still correct | Add an outcome backfill if needed |
| S2-D01 specialist 409 path not observed (D.4) | Test debt | None seen; the guarded update protects the data | Add a deterministic interleaving test |
| S3-D02 confirmation notice reappears (D.4) | Cosmetic defect | The notice repeats after a reload or move; no data affected | Clear `history.state` after the first render |
| Timezone fixed to Asia/Bangkok | Design limitation | One-clinic product only | Make the zone a clinic setting if needed |

## Part E: Demonstration video

| | |
|---|---|
| **Title** | HairRoot v1.0.0 – Final Demonstration (CPE 334, TH-060_P1, Section 131) |
| **Link** | https://youtu.be/oGIh2xBCtUU (unlisted: viewable by anyone with the link) |
| **Assessed release** | `v1.0.0` (`63ecd40`), live on Cloud Run; the footer *Version 63ecd40* is visible on the running application (first at 2:45) |
| **Length** | 3:50 (limit 4 minutes) |

Both students appear together on camera for the whole video. The introduction uses three slides; from 1:47 the video shows the running deployed application.

| Time | Segment | Presenter |
|---|---|---|
| 0:00 | Introduction: team, theme, final version `v1.0.0` / `63ecd40` and the live URL | ไอโว |
| 0:28 | User roles: customer and specialist | ไอโว |
| 1:07 | System architecture: Cloud Run, Express, Prisma, PostgreSQL | ทิฐินันท์ |
| 1:47 | Specialist journey: add a time (F-03), edit it (F-09), Summary (F-15), Bookings filter and History (F-12, F-14) | ทิฐินันท์ |
| 2:40 | Customer journey: Home page (F-16), then choose a service, day and time, and book (F-04) | ทิฐินันท์ |
| 2:59 | Business rule BR-09: a booking for the same day is confirmed without **Change time** or **Cancel booking**, because it starts within 24 hours | ทิฐินันท์ |
| 3:20 | Rejected input (BR-08): the topic `da` is refused with *Enter a topic of 3 to 200 characters*; the booking for Tue 15 Dec, more than 24 hours ahead, then offers both actions | ทิฐินันท์ |
| 3:29 | My bookings: cancel a booking (F-06); the status and History update, with earlier bookings still listed from the database | ทิฐินันท์ |

The video shows one rejected input (3:20) but no server error code. The server's rejections (422 `CANCELLATION_CLOSED`, 422 `BOOKING_NOT_STARTED`, 409 `BOOKING_OVERLAP`, 403 `FORBIDDEN`) are shown live on `v1.0.0` in A.2, and the independent re-test observed 409 `BOOKING_OVERLAP` (D.3, UAT-12). Known limitations are listed in D.8.

## Appendices

### Appendix A: Software Requirements Specification

<!-- include: docs/srs.md -->

### Appendix B: Feature inventory

<!-- include: docs/features.md -->

### Appendix C: System-Level Software Design

<!-- include: docs/system-sds.md -->

### Appendix D: Three-sprint plan

<!-- include: docs/sprints/plan.md -->

### Appendix E: Sprint 1 contracts and test specification

<!-- include: docs/sprints/sprint-1/F-01-F-02-auth-access.md -->
<!-- include: docs/sprints/sprint-1/F-03-slot-creation.md -->
<!-- include: docs/sprints/sprint-1/F-04-booking.md -->
<!-- include: docs/sprints/sprint-1/F-05-booking-views.md -->
<!-- include: docs/sprints/sprint-1/sts.md -->
<!-- include: docs/sprints/sprint-1/definition-of-done.md -->

### Appendix F: Sprint 2 contracts

<!-- include: docs/sprints/sprint-2/F-16-public-booking-pulse.md -->
<!-- include: docs/sprints/sprint-2/F-06-customer-cancellation.md -->
<!-- include: docs/sprints/sprint-2/F-07-rescheduling.md -->
<!-- include: docs/sprints/sprint-2/F-08-overlap-protection.md -->
<!-- include: docs/sprints/sprint-2/F-09-slot-maintenance.md -->
<!-- include: docs/sprints/sprint-2/F-10-recurring-slots.md -->
<!-- include: docs/sprints/sprint-2/F-11-specialist-cancellation.md -->

### Appendix G: Sprint 3 contracts

<!-- include: docs/sprints/sprint-3/README.md -->
<!-- include: docs/sprints/sprint-3/F-13-appointment-outcomes.md -->
<!-- include: docs/sprints/sprint-3/F-12-filtering.md -->
<!-- include: docs/sprints/sprint-3/F-14-booking-history.md -->
<!-- include: docs/sprints/sprint-3/F-15-appointment-summary.md -->
<!-- include: docs/sprints/sprint-3/R-01-ui-quality.md -->
