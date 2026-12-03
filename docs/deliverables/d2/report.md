# CPE 334 Project Deliverable 2: HairRoot

Sprint 2 completion and Sprint 3 progress. Semester 1/2026. Group TH-060_P1, Section 131.

| | |
|---|---|
| **Team** | ไอโว ปีเตอร์ อัลวิน รันเน่, 67070501051 (`alvin777777`); ทิฐินันท์ สอบกิ่ง, 67070501018 (`Ohmmykung09`) |
| **Theme and context** | Theme 1, Appointment and Scheduling System: consultation appointments at a hair transplant clinic |
| **Repository** | https://github.com/alvin777777/hairroot (public) |
| **Accepted Sprint 1 release** | Tag `v0.1.0-sprint1`, commit `d1e8d81` |
| **Sprint 2 release on `main`** | PR #90 merged 3 Dec 2026 18:35 (Bangkok); tag `v0.2.0-sprint2` at merge commit `59c2adddcb9c0248183631036d1910271edde529` |
| **Submitted candidate** | Tag `v0.3.0-rc1` at `8e8ae59bd3b855e9ae776587b0c603efb66368f2` (PR #92, merged 3 Dec 2026 19:45 Bangkok); CI job `test-and-docker` in run 47108800366 passed |
| **Deployed application** | https://hairroot-368003298307.asia-southeast1.run.app — revision `hairroot-sha-8e8ae59bd3b8-47108800366-1`; `/api/version` returns `8e8ae59bd3b855e9ae776587b0c603efb66368f2` |
| **Submission date** | 4 Dec 2026 (LEB2). The due date was 29 Nov 2026 23:59; this submission is late (see E.6). |

**Navigation**

| Part | Points | Pages | IDs covered | Status at the submitted candidate |
|---|---|---|---|---|
| A Sprint 1 continuity and change status | 5 | {{page:Part A: Sprint 1 continuity and change status}} | `v0.1.0-sprint1`; HR-F01, C-01–C-03, L7-C01, D-01–D-06 | Change register complete; continuity shown on the live candidate (A.1) |
| B Sprint 2 contracts and working increment | 25 | {{page:Part B: Sprint 2 contracts and working increment}} | F-06–F-11, F-16; AC-28–AC-70; T-33–T-85 | All seven features released on `main` as `v0.2.0-sprint2`; deployment run 47097425881 passed |
| C Sprint 3 contracts and working progress | 15 | {{page:Part C: Sprint 3 contracts and working progress}} | F-12–F-15, R-01; AC-71–AC-95; T-86–T-116 | All contracts merged (PR #87); F-13 implemented, tested and merged into `sprint-3-staging` (PR #89) |
| D Updated requirements and test traceability | 10 | {{page:Part D: Updated requirements and test traceability}} | FR-01–FR-19, BR-01–BR-16, NFR-01–NFR-13 | SRS 0.5, features 0.5, SDS 0.5; results matrix with gaps |
| E Integrated release candidate | 15 | {{page:Part E: Integrated release candidate}} | Candidate tag, CI, deploy | `v0.3.0-rc1` deployed; CI and full suites passed (90/35/13); live checks passed (E.4) |

<!-- TOC -->

## Part A: Sprint 1 continuity and change status

### A.1 Accepted Sprint 1 release

The accepted Sprint 1 release is tag `v0.1.0-sprint1` at commit `d1e8d81` (Deliverable 1). Its critical journey is: a specialist publishes a slot, a customer books it with a topic and retrieves it, and a second customer cannot take the same slot. Automated E2E T-31 (guided booking) and T-32 (competing booking) cover it. They are still in `e2e/tests/sprint-1.spec.ts` and run in every full E2E run, including every Sprint 2 GREEN run listed in B.3.

**Continuity on the candidate.** T-30, T-31, T-32 and T-39 passed in the E2E run on the candidate commit (E.2, lines 24–27 of the log). On the live candidate (method in B.6), S1 added a 30-minute slot for Fri 4 Dec 00:42, C1 booked it (booking 15) and reopened it from My bookings.

![01a-S1-adds-slot](../img/01a-S1-adds-slot.png)
*S1 adds a 30-minute slot (highlighted). Live, Version 8e8ae59, 4 Dec 2026 00:34:42.*

![01c-C1-my-bookings](../img/01c-C1-my-bookings.png)
*C1's booking appears in My bookings. 00:34:43.*

![01d-C1-reopens-booking](../img/01d-C1-reopens-booking.png)
*C1 reopens the saved booking: specialist, service, topic and Confirmed status. 00:34:43.*


### A.2 Change and defect register

| ID | Source | Affected requirement or feature | Accepted decision | Status | Fix or change release | Re-test outcome |
|---|---|---|---|---|---|---|
| C-01 | Team, Deliverable 1 | All; context and product name | Change context from academic advising to a hair transplant clinic; IDs and behaviour unchanged | Resolved | `d1e8d81` (Sprint 1) | Sprint 1 suites passed at `d1e8d81` |
| C-02 | Teammate trial of Sprint 1 | FR-05, FR-06; F-04 UI | Booking-app style customer and specialist screens; AC-27 and T-27 added; API unchanged | Resolved | `d1e8d81` | T-27 passes in every client run, latest `9ee6605` |
| C-03 | Team, Sprint 2 planning | FR-19, BR-16, NFR-13; F-16 | Add the public booking pulse in Sprint 2; contract reviewed in PR #24 | Resolved | PR #20, merged 28 Nov | T-33–T-38 pass in the F-11 GREEN regression |
| HR-F01, Issue #57 | Lab 6 UAT by DineQ (UAT-07) | BR-08, AC-15b | Accepted defect: `topic.length` counted UTF-16 units, so `🙂🙂` was accepted. Also a dated amendment: topics must not contain emoji (agreed with DineQ before re-test) | Resolved | PR #58, released by #59 as `cbaf1ba` | DineQ re-test R02 PASS, 27 Nov 2026 |
| L7-C01, Issue #60 | Lab 7 maintenance change | BR-03, FR-04; F-03, F-10 | New slots last 30–120 minutes; existing shorter slots stay bookable | Resolved; TA approval not obtained | PR #61 (contract), #63, release #65 as `b29aef9`, deploy run 46126115471 | Six post-deploy checks passed on 28 Nov (Lab 7 E-B9); DineQ did not re-test `b29aef9` |
| L7-D01 | Lab 7 report limitation | Live data | The 30-minute check slot 115 (20 Dec 10:00) was left on the live service | Remaining (accepted) | — | Read-only; does not affect rules. Remove with F-09 before the final release |
| S2-D01 | F-11 review (PR #83) | AC-69, T-82 | The specialist 409 path (customer move between the specialist's read and write) was not observed in 10 rounds; 404 = 5, 409 = 0 | Remaining test debt | Recorded in PR #85 | The guard is in code; a deterministic test is planned in C.4 |
| S2-D02 | F-10 GREEN work | AC-62, T-75 | Concurrent series could deadlock on the exclusion constraint; retry only the aborted occurrence | Resolved | PR #82; contract note PR #84 | T-75 ten rounds pass; reviewer re-ran 5/5 |
| D2-L01 | Course schedule | Deliverable 2 | Sprint 2 features finished on 30 Nov (Bangkok), after the 29 Nov checkpoint; this PDF is submitted late | Disclosed | — | — |
| S3-D01 | Live capture, 4 Dec (image 02b) | NFR-08, AC-94; R-01 | A booking topic made of one long unbroken string (an earlier maximum-length test booking on S1's schedule) does not wrap in the specialist schedule row; the page grows to 1973 px in a 1280 px window, so it scrolls horizontally | Open | Planned in R-01: wrap long topics and add this case to T-116 | — |
| S3-D02 | Live capture, 4 Dec (images 02a, 05b) | F-04/F-07 UI; AC-45 | The "Your booking is confirmed." notice is kept in browser history state, so it reappears after a reload and after the booking is moved | Open (cosmetic) | Planned in R-01: clear the notice after it is shown | — |
| L5-F01, Issue #48 | Lab 5 deployment | NFR-11, NFR-12 | Deploy verification failed although the new Cloud Run revision was serving. Verification changed to check the running image by repository and commit | Resolved | PR #51 (merged 22 Nov), release #52 as `ac0a57b` | Deploy run 44992339630 passed on `ac0a57b`, 22 Nov 2026 |

### A.3 Approved baseline revisions

| Version | Document | Revision | Rationale | Review |
|---|---|---|---|---|
| SRS 0.3 → 0.4 | SRS, traceability | FR-19, BR-16, NFR-13 (F-16); BR-03 30–120 minutes; BR-08 emoji amendment | C-03, L7-C01, HR-F01 | PRs #24, #61, #58 |
| SRS 0.5 | SRS | Decision D-08: an appointment outcome is final in this release | Keeps F-13 a single guarded transition | PR #87 |
| Features and plan 0.5 | Feature inventory, plan | Status notes only; no feature moved between sprints | Sprint 2 finished late; scope unchanged | This PR |
| SDS 0.5 | System-Level SDS | Data model, concurrency, API and permission tables for Sprint 2; Sprint 3 items marked planned | Match the current product | This PR |

## Part B: Sprint 2 contracts and working increment

### B.1 Sprint 2 completion table

Every Sprint 2 feature was specified in a contract PR, reviewed by the teammate before its RED tests (F-06 and F-16 contracts were reviewed together with the code; see their headers), implemented with RED and GREEN evidence, reviewed by ไอโว, and merged into `sprint-2-staging` after CI passed.

| Feature | AC | Contract PR | Implementation PR | Executed verification (GREEN, full suites) | Result | Accepted release |
|---|---|---|---|---|---|---|
| F-16 Public booking pulse | AC-28–AC-34 | #24 | #20 | T-33–T-38; server 35/35, client 9/9 | Pass | `v0.2.0-sprint2` |
| F-06 Customer cancellation | AC-35–AC-39 | In #67 (contract commit `9723526` before RED) | #67 | T-40–T-45; server 52/52, client 12/12, E2E 5/5 | Pass | `v0.2.0-sprint2` |
| F-07 Rescheduling | AC-40–AC-45 | #69 | #70 | T-46–T-53; at `9fab284` server 60/60, client 23/23, E2E 8/8 | Pass | `v0.2.0-sprint2` |
| F-08 Overlap protection | AC-46–AC-51 | #72 | #73 | T-54–T-61; at `70b7e4f` server 66/66, client 25/25, E2E 9/9 | Pass | `v0.2.0-sprint2` |
| F-09 Slot maintenance | AC-52–AC-58 | #75 | #76 | T-62–T-69; at `b1d0526` server 72/72, client 27/27, E2E 10/10 | Pass | `v0.2.0-sprint2` |
| F-10 Recurring slots | AC-59–AC-64 | #78, note #84 | #82 (E2E fix #81) | T-70–T-77; at `8427dcc` server 78/78, client 29/29, E2E 11/11 | Pass | `v0.2.0-sprint2` |
| F-11 Specialist cancellation | AC-65–AC-70 | #80 | #83, wording #85 | T-78–T-85; at `9ee6605` server 84/84, client 32/32, E2E 12/12 | Pass, with S2-D01 | `v0.2.0-sprint2` |

No Sprint 2 feature was moved to Sprint 3. Each GREEN run is the full suite, so every later run also re-ran the earlier features.

### B.2 Sprint 2 contracts

The contracts below are the versions in the repository at the submitted candidate. Their earlier versions and review comments are kept in the contract PRs and Git history; justified revisions are listed in each contract's header and in A.2.

<!-- include: docs/sprints/sprint-2/F-16-public-booking-pulse.md -->
<!-- include: docs/sprints/sprint-2/F-06-customer-cancellation.md -->
<!-- include: docs/sprints/sprint-2/F-07-rescheduling.md -->
<!-- include: docs/sprints/sprint-2/F-08-overlap-protection.md -->
<!-- include: docs/sprints/sprint-2/F-09-slot-maintenance.md -->
<!-- include: docs/sprints/sprint-2/F-10-recurring-slots.md -->
<!-- include: docs/sprints/sprint-2/F-11-specialist-cancellation.md -->
<!-- include: docs/sprints/sprint-1/definition-of-done.md -->

### B.3 TDD evidence: RED and GREEN by version

<!-- include: docs/sprints/sprint-2/evidence/F-07-run-index.md -->
<!-- include: docs/sprints/sprint-2/evidence/F-08-run-index.md -->
<!-- include: docs/sprints/sprint-2/evidence/F-09-run-index.md -->
<!-- include: docs/sprints/sprint-2/evidence/F-10-run-index.md -->
<!-- include: docs/sprints/sprint-2/evidence/F-11-run-index.md -->

F-06 and F-16 kept their logs without a run index: `F-06-red.txt` (4/4 failed before the route existed), `F-06-green-*.txt`, `F-16-red.txt` and `F-16-green.txt` in `docs/sprints/sprint-2/evidence/`.

**RED excerpt, F-11 at `f0ed4a0`** (`npm test -- specialist-cancellation.api.test.ts` in `server/`, exit 1):

<!-- excerpt: docs/sprints/sprint-2/evidence/F-11-red-server.txt 7 24 text -->

**GREEN excerpt, F-11 at `9ee6605`** (`npm test` in `server/`, exit 0):

<!-- excerpt: docs/sprints/sprint-2/evidence/F-11-green-server.txt 64 71 text -->

### B.4 Automated test excerpts

**Domain and cross-feature rule: T-82**, a specialist cancel racing a customer cancel and a customer move (F-11 with F-06 and F-07), `server/tests/specialist-cancellation.api.test.ts`:

<!-- excerpt: server/tests/specialist-cancellation.api.test.ts 102 137 ts -->

Result: passed in the F-11 GREEN run at `9ee6605` and in five repeated runs by the reviewer at `6335c79`, each printing `T-82(b) move-winner specialist responses: 404=5, 409=0` (S2-D01).

**Access restriction: T-81**, role, schedule ownership and IDs, same file:

<!-- excerpt: server/tests/specialist-cancellation.api.test.ts 90 100 ts -->

Result: passed at `9ee6605` and on the candidate `8e8ae59` (E.2).

### B.5 Issue and PR chains

**Chain 1: F-11 Specialist cancellation.**

| Step | ID and branch | Author | Reviewer and substance | Date (Bangkok) |
|---|---|---|---|---|
| Issue | #79 | ไอโว | — | 28 Nov |
| Contract | PR #80, `docs/f11-specialist-cancel-contract` | ไอโว | ทิฐินันท์ requested changes: in T-82(b) a move that commits before the specialist's read gives 404, not 409. Contract revised to allow 404 and check the row; approved | Merged 29 Nov 14:13 |
| RED, GREEN | PR #83, `codex/f11-specialist-cancel` | ทิฐินันท์ | ไอโว approved after a local run (84/84, 5/5 repeats, 32/32) with two notes: the 409 path was not observed; badge wording differed | Merged 30 Nov 05:05 |
| Follow-up | PR #85 | ทิฐินันท์ | ไอโว approved: wording aligned, race counts recorded as observed | Merged 3 Dec 16:56, merge commit `b78119e` |
| Staging | `sprint-2-staging`, CI `test-and-docker` passed on each PR | | | |
| Release | PR #90 into `main`; tag `v0.2.0-sprint2`; deploy run 47097425881, revision `hairroot-sha-59c2adddcb9c-47097425881-1` | ทิฐินันท์ | CI, migration job, smoke checks passed | 3 Dec 18:39 |

**Chain 2: F-10 Recurring slots.**

| Step | ID and branch | Author | Reviewer and substance | Date (Bangkok) |
|---|---|---|---|---|
| Issue | #77 | ไอโว | — | 28 Nov |
| Contract | PR #78, `docs/f10-recurring-contract` | ไอโว | ทิฐินันท์ reviewed before RED: per-week skip instead of all-or-nothing accepted | Merged 29 Nov 04:03 |
| Test fix | PR #81, `codex/f09-e2e-day-scope` | ทิฐินันท์ | ไอโว approved: E2E rows limited to their day | Merged 29 Nov 14:09 |
| RED, GREEN | PR #82, `codex/f10-recurring-slots` | ทิฐินันท์ | ไอโว approved after a local run (78/78, T-75 file 5/5, 29/29) with three notes, including the undocumented deadlock retry | Merged 29 Nov 14:09 |
| Contract note | PR #84, `docs/f10-deadlock-retry` | ทิฐินันท์ | ไอโว approved: the note matches the retry | Merged 30 Nov 05:04 |
| Release | PR #90, `v0.2.0-sprint2` (as chain 1) | ทิฐินันท์ | Deploy run 47097425881 passed | 3 Dec 18:39 |

### B.6 Program demonstrations: Sprint 2

**Method.** All live demonstrations were captured on the deployed candidate (`v0.3.0-rc1`, revision `hairroot-sha-8e8ae59bd3b8-47108800366-1`) on 4 Dec 2026 between 00:34 and 00:42 (Bangkok) by ไอโว, using the seeded synthetic accounts S1 (Dr. Somchai), S2 (Dr. Nida) and C1 (Anan). A Playwright script (`docs/deliverables/d2/evidence/live-capture.mjs`) drove a visible Chromium. ไอโว typed each password; the script never read or filled it. The script adds a blue banner (live URL, Bangkok time, signed-in account, check), a red outline on the row being shown, and, for API checks, a yellow panel with the request and the response. The API checks were sent from the signed-in page with its own session cookie. The footer *Version 8e8ae59* is the app's own. Long schedule pages are cropped (grey bands) and trimmed to the 1280 px window (see S3-D01); the full log is `live-capture-log.json`. Two banner labels name the wrong criterion (image 02a says AC-43, image 05a says AC-66); the captions give the correct IDs. The capture created live test data: slots on Fri 4 Dec 00:42 and Sun 3 Jan 09:13 and 10:13, and bookings 15 (now *Completed*) and 16 (now *Cancelled by the clinic*).

**1. F-07 reschedule (AC-40, AC-45).** C1, booking 16 on S1's Sun 3 Jan 09:13 slot; S1 had added a free 10:13 slot. Steps: *Change time* → 10:13 → confirm → reload. Expected: the same booking shows 10:13 after reload; S1's schedule shows 09:13 Available and 10:13 Booked. Actual: as expected (also S3-D02).

![02a-C1-moved-booking-after-reload](../img/02a-C1-moved-booking-after-reload.png)
*C1 after reload: booking 16 now Sun 3 Jan 10:13–10:43 (read back from the server). 00:34:47.*

![02b-S1-old-time-available](../img/02b-S1-old-time-available.png)
*S1's schedule: old 09:13 Available, new 10:13 Booked for the same topic. 00:34:48.*

**2. F-11 specialist cancellation (AC-65, AC-70).** S1, booking 16 (10:13, active). Steps: *Cancel booking* → reason "Doctor unavailable (D2 demo)" → confirm; then C1 opens the booking. Expected: notice and slot Available for S1; C1 sees *Cancelled by the clinic* and the reason. Actual: as expected.

![03a-S1-cancels-with-reason](../img/03a-S1-cancels-with-reason.png)
*S1: "Booking cancelled. The customer can see your reason."; 10:13 is Available again. 00:34:49.*

![03b-C1-sees-clinic-cancellation](../img/03b-C1-sees-clinic-cancellation.png)
*C1: Cancelled by the clinic, with the reason. 00:34:50.*

**3. Rule rejection: F-06 cancellation inside 24 hours (AC-36, BR-09).** C1, booking 15, which starts at 00:42, eight minutes later. The UI offers no *Cancel* for it, so the request was sent to the API directly. Expected: 422 `CANCELLATION_CLOSED`, booking unchanged. Actual: 422 `CANCELLATION_CLOSED`; booking 15 stayed active (it was later completed in C.2).

![04-C1-cancel-inside-24h-422](../img/04-C1-cancel-inside-24h-422.png)
*POST /api/bookings/15/cancel → 422 CANCELLATION_CLOSED. 00:34:44.*

**4. Backend protection (F-11 AC-68, T-81).** S2, who is not assigned to S1's schedule 1. Steps: S2 sends `POST /api/schedules/1/bookings/16/cancel`; C1 then reads booking 16. Expected: 403; the booking is unchanged. Actual: 403 `FORBIDDEN`; C1's read shows `ACTIVE`, `cancelledBy: null`. (Booking 16 was cancelled by S1 afterwards in demonstration 2.)

![05a-S2-cancel-other-schedule-403](../img/05a-S2-cancel-other-schedule-403.png)
*S2 → 403 FORBIDDEN for another specialist's schedule. The banner label should read AC-68. 00:34:48.*

![05b-C1-booking-unchanged](../img/05b-C1-booking-unchanged.png)
*Follow-up read by the owner: booking 16 still ACTIVE. 00:34:49.*


## Part C: Sprint 3 contracts and working progress

<!-- include: docs/sprints/sprint-3/README.md -->
<!-- include: docs/sprints/sprint-3/F-13-appointment-outcomes.md -->
<!-- include: docs/sprints/sprint-3/F-12-filtering.md -->
<!-- include: docs/sprints/sprint-3/F-14-booking-history.md -->
<!-- include: docs/sprints/sprint-3/F-15-appointment-summary.md -->
<!-- include: docs/sprints/sprint-3/R-01-ui-quality.md -->

### C.1 Implemented Sprint 3 progress: F-13

F-13 was built from the contract merged in PR #87 (`6e1bffe`) on the new `sprint-3-staging` branch, in PR #89 (`codex/f13-appointment-outcomes`).

| Phase | Commit | Result | Log |
|---|---|---|---|
| RED | `da0f7dd` | API T-86–T-91 failed 6/6; component T-92 failed 3/3; E2E T-93 failed 1/1, each because the outcome route, status or action was absent | `F-13-red-server.txt`, `F-13-red-client.txt`, `F-13-red-e2e.txt` |
| GREEN | `e44a86d` | Full suites: server 90/90 (18 files), client 35/35 (11 files), E2E 13/13. T-90 ran ten rounds of two competing outcomes; each round gave exactly one 200 and one 409 | `F-13-green-server.txt`, `F-13-green-client.txt`, `F-13-green-e2e.txt` |
| Review | `2d809b3` | ไอโว approved after a local run: server 90/90, client 35/35, E2E 13/13, server typecheck and client build passed; the outcome test file was re-run three more times (30 more race rounds), 6/6 each | PR #89 review |
| Integration | PR #89 merged into `sprint-3-staging` as `53f9818798163860598f37093e89bbe89f0a149a`, 3 Dec 18:41 (Bangkok) | CI `test-and-docker` passed on the PR (run 47085640329) | PR #89 |

The migration `20261203173000_appointment_outcomes` is additive (two enum values and a nullable `outcomeAt`) and was applied with `prisma migrate deploy` to a test database that already had the nine earlier migrations.

### C.2 Program demonstration: Sprint 3

Live, same method as B.6. S1's slot Fri 4 Dec 00:42–01:12 was booked by C1 (booking 15) at 00:34. Before the start, S1 sent the outcome request (AC-72); after the start, S1 clicked *Completed* in the schedule (AC-71) and C1 opened the booking (AC-76). Expected and actual: 422 `BOOKING_NOT_STARTED` before the start; *Completed* recorded after it, with no further buttons; C1 sees *Completed* in the list and detail.

![06a-S1-outcome-before-start-422](../img/06a-S1-outcome-before-start-422.png)
*Before the start: POST …/bookings/15/outcome → 422 BOOKING_NOT_STARTED; the row still shows Booked. 00:34:45.*

![06b-S1-records-completed](../img/06b-S1-records-completed.png)
*After the start: "Outcome recorded."; the row shows Completed with no actions. 00:42:21.*

![06c-C1-sees-completed-list](../img/06c-C1-sees-completed-list.png)
*C1's My bookings shows Completed. 00:42:22.*

![06d-C1-sees-completed-detail](../img/06d-C1-sees-completed-detail.png)
*C1's detail shows Completed and no change actions. 00:42:22.*


### C.3 Status by feature

| Feature or defect | Current status | Achieved AC and tested commit | Remaining action | Owner and target |
|---|---|---|---|---|
| F-13 Appointment outcomes | Implemented, tested and merged into `sprint-3-staging` in PR #89 | AC-71–AC-76 at `e44a86d` (T-86–T-93 pass) | None for Sprint 3 progress: released in `v0.3.0-rc1` and shown live (C.2) | ทิฐินันท์; done 4 Dec 2026 |
| F-12 Filtering | Planned: contract merged (PR #87) | None | AC-77–AC-82; T-94–T-101, including the NFR-10 measurement | ทิฐินันท์ (code), ไอโว (review); 8 Dec 2026 |
| F-14 Booking history | Planned: contract merged (PR #87) | None | AC-83–AC-88; T-102–T-109; migration with backfill | ทิฐินันท์, ไอโว review; 10 Dec 2026 |
| F-15 Appointment summary | Planned: contract merged (PR #87) | None | AC-89–AC-93; T-110–T-114 | ทิฐินันท์, ไอโว review; 11 Dec 2026 |
| R-01 UI quality | Planned: contract merged (PR #87) | Sprint 1 and F-16 parts tested (T-26, T-36, T-37, T-38) | AC-94, AC-95; T-115, T-116 at 375 px | ไอโว (tests), ทิฐินันท์ (fixes); 12 Dec 2026 |
| S2-D01 T-82 409 path | Remaining test debt | Guard implemented | Add a deterministic service test that moves the booking between the read and the write | ทิฐินันท์; 10 Dec 2026 |
| L7-D01 live slot 115 | Remaining | — | Remove with F-09 on the live service after the final release | ไอโว; 13 Dec 2026 |
| Final release | Planned | — | Release PR to `main`, tag `v1.0.0`, deploy, post-deploy checks, UAT re-test of changed journeys, final video | Both; 13 Dec 2026 |

### C.4 Remaining-work plan to 13 December

The final examination period is 1–11 December. The plan keeps one feature per short window, each with its own contract review, RED, GREEN, review and merge, so that a late feature cannot block the others.

| Date (2026) | Work | Depends on | Owner |
|---|---|---|---|
| 3 Dec | Review Sprint 3 contracts (PR #87); release Sprint 2 to `main` | — | ทิฐินันท์ review; ไอโว release PR |
| 3–5 Dec | F-13 RED, GREEN, review, candidate release and deploy | Sprint 2 release | ทิฐินันท์; ไอโว review |
| 5–8 Dec | F-12, including T-101 measurement | F-13 statuses | ทิฐินันท์; ไอโว review |
| 8–10 Dec | F-14 with backfill; S2-D01 test | F-13 | ทิฐินันท์; ไอโว review |
| 10–11 Dec | F-15 | F-12, F-13 | ทิฐินันท์; ไอโว review |
| 11–12 Dec | R-01 tests and layout fixes; full regression | All UI | ไอโว; ทิฐินันท์ fixes |
| 13 Dec | Final release, deploy, post-deploy checks, UAT re-test, video | All | Both |

## Part D: Updated requirements and test traceability

<!-- include: docs/srs.md -->
<!-- include: docs/features.md -->
<!-- include: docs/system-sds.md -->
<!-- include: docs/sprints/plan.md -->

### D.1 Requirements-to-verification results matrix

Results use the full-suite GREEN runs recorded in B.3 and the candidate run in E.2. Test files: `*.api.test.ts` and `*.unit.test.ts` are in `server/tests`, `*.test.tsx` in `client/tests`, and `*.spec.ts` in `e2e/tests`. "Passed" means the named test ran and passed at that commit. Sprint 3 rows other than F-13 are planned and have not run.

<!-- matrix -->

### D.2 Coverage gaps and planned final verification

| Item | Gap | Planned final verification |
|---|---|---|
| FR-14, FR-15, FR-17, FR-18, BR-15, NFR-09, NFR-10 | Not implemented; tests planned only | C.3 dates; full-suite run on the final release |
| FR-16, BR-14 | Implemented in F-13; T-86–T-93 pass on the candidate. Demonstrated live in C.2 | Re-run on the final release |
| AC-69 | The specialist 409 race path was not observed (S2-D01) | Deterministic service test |
| NFR-06 | None on the candidate: M-01 repeated on 4 Dec, a booking created before the deploy was read back (E.4) | Re-check after the final deploy |
| NFR-07 | None on the candidate: M-02 repeated on `v0.3.0-rc1` on 3 Dec 2026, passed (`docs/deliverables/d2/evidence/rc1-m02-secrets.txt`) | Repeat on the final release |
| L7-C01 | TA approval of the BR-03 change was not obtained | Disclosed; no further action planned |

## Part E: Integrated release candidate

### E.1 Candidate identity

| Item | Value |
|---|---|
| Sprint 2 release | PR #90; merge commit `59c2adddcb9c0248183631036d1910271edde529`; tag `v0.2.0-sprint2`; deploy run 47097425881 (success); migration execution `hairroot-migrate-b5f9b` (success); revision `hairroot-sha-59c2adddcb9c-47097425881-1` |
| Candidate | PR #92 (`sprint-3-staging` → `main`), merged 3 Dec 2026 19:45 (Bangkok); merge commit `8e8ae59bd3b855e9ae776587b0c603efb66368f2`; tag `v0.3.0-rc1` |
| CI on the candidate | PR run 47099275164 on the PR head (same tree): passed. On the merge commit, `deploy.yml` calls `ci-docker.yml` as job `test-and-docker` in run 47108800366: passed (server 90/90, client 35/35, E2E 13/13, Docker build) |
| Deploy | Run 47108800366 (success); migration execution `hairroot-migrate-2mz96` (success); revision `hairroot-sha-8e8ae59bd3b8-47108800366-1`; `/api/version` = `8e8ae59bd3b855e9ae776587b0c603efb66368f2`, `/api/ready` = `{"status":"ready","db":"connected"}`, footer Version `8e8ae59` (ทิฐินันท์, 19:50; ไอโว re-checked the API at 20:33) |

### E.2 Build, automated suite and CI on the candidate

**CI.** Job `test-and-docker` in deploy run 47108800366 on `8e8ae59bd3b855e9ae776587b0c603efb66368f2`: server 18 files, 90/90; client 11 files, 35/35; E2E 13/13; Docker image built. No failed or skipped tests.

**Local re-run.** ไอโว ran the same commands on a clean checkout of `v0.3.0-rc1` on 3 Dec 2026 at 20:34 (Bangkok), against PostgreSQL 16 in Docker. Full logs are in `docs/deliverables/d2/evidence/`; the verbose server and client logs name every test.

| Command | Result | Failed | Skipped | Log |
|---|---|---|---|---|
| `npm run build` in `server/` | exit 0 | — | — | `rc1-server.txt` |
| `npm test` in `server/` | 18 files, 90/90 passed | 0 | 0 | `rc1-server.txt`, `rc1-server-verbose.txt` |
| `npm run build` in `client/` | exit 0 (`tsc && vite build`) | — | — | `rc1-client.txt` |
| `npm test` in `client/` | 11 files, 35/35 passed | 0 | 0 | `rc1-client.txt`, `rc1-client-verbose.txt` |
| `npm test` in `e2e/` | 13/13 passed | 0 | 0 | `rc1-e2e.txt` |

Server summary:

<!-- excerpt: docs/deliverables/d2/evidence/rc1-server.txt 49 54 text -->

Client summary:

<!-- excerpt: docs/deliverables/d2/evidence/rc1-client.txt 74 79 text -->

End-to-end run (every test listed):

<!-- excerpt: docs/deliverables/d2/evidence/rc1-e2e.txt 1 39 text -->

### E.3 Cross-feature checks

| Check | Features | Test | Result |
|---|---|---|---|
| A cancelled slot can be booked again by another customer | F-06, F-11, F-04 | T-42, T-78 | Passed at `9ee6605`; passed on candidate `8e8ae59` |
| A move frees the old slot and is blocked by overlap | F-07, F-08 | T-46, T-56 | Passed at `9ee6605`; passed on candidate `8e8ae59` |
| A booked slot cannot be edited or removed; a cancelled one can be removed but not edited | F-09, F-06, F-11 | T-65 | Passed at `9ee6605`; passed on candidate `8e8ae59` |
| A weekly series respects overlap with existing and removed slots | F-10, F-09, F-03 | T-71 | Passed at `9ee6605`; passed on candidate `8e8ae59` |
| The public pulse counts only active future bookings after cancel, move and outcome | F-16, F-06, F-07, F-13 | T-33, T-91 | Both passed on candidate `8e8ae59` |
| Legacy 15-minute slots remain bookable after L7-C01 | F-03, F-04 | T-11c | Passed at `9ee6605`; passed on candidate `8e8ae59` |

### E.4 Post-deployment checks

| Check | Date and time (Bangkok) | Tester | Result | Evidence |
|---|---|---|---|---|
| `/api/version` = `8e8ae59bd3b855e9ae776587b0c603efb66368f2`; `/api/ready` = ready, db connected; footer *Version 8e8ae59* | 3 Dec 19:50; API re-checked 3 Dec 20:33 | ทิฐินันท์; ไอโว | Pass | E.1 |
| Sprint 1 journey: S1 adds a slot, C1 books and reopens it | 4 Dec 00:34 | ไอโว | Pass | A.1 |
| Persistence (NFR-06, M-01): booking 9, created 26 Nov 20:36, read back on the candidate revision with status `ACTIVE` | 4 Dec 00:34 | ไอโว | Pass | Image 07 below |
| F-13 outcome: 422 before the start, *Completed* after it, customer sees it | 4 Dec 00:34–00:42 | ไอโว | Pass | C.2 |
| 403 for another specialist; booking unchanged | 4 Dec 00:34 | ไอโว | Pass | B.6 (4) |
| 422 `CANCELLATION_CLOSED` inside 24 hours | 4 Dec 00:34 | ไอโว | Pass | B.6 (3) |
| Layout at 1280 px on S1's schedule | 4 Dec 00:34 | ไอโว | Fail: horizontal overflow from a long unbroken topic | S3-D01 |

![07-persistence-booking-before-deploy](../img/07-persistence-booking-before-deploy.png)
*Booking 9, created 26 Nov 2026 (before the 3 Dec deploy), read back on the candidate: GET /api/bookings/9 → 200, ACTIVE. 00:34:41.*


### E.5 Setup summary

| Step | Command or setting |
|---|---|
| Dependencies | Node.js 20 or later, npm, Docker; PostgreSQL 16 in Docker on port 5435, with a separate `hairroot_test` database for API tests |
| Environment | `server/.env` from `server/.env.example`: `DATABASE_URL`, `SEED_DEMO_PASSWORD`, `SEED_RESET`, `PORT`, `CLIENT_ORIGIN`, `NODE_ENV`; `client/.env`: `VITE_API_URL` (empty for same origin). Values are local and synthetic; production values are in Secret Manager. |
| Database | `docker run … postgres:16` (README step 1); `cd server && npm install && npx prisma generate && npm run db:migrate && npm run db:seed`. The seed is rerunnable; `SEED_RESET=true` starts clean and is refused in production |
| Run | `npm run dev` in `server/` (API on 3001) and `client/` (UI on 5173); or `docker compose up --build` for the production image with its own database (app on 3000) |
| Tests | `npm test` in `server/` (uses `hairroot_test`), `client/`, and `e2e/` (after `npx playwright install chromium`) |
| Deploy | A PR into `main` runs `ci-docker.yml`; the merge runs `deploy.yml`: build, push to Artifact Registry, `prisma migrate deploy`, deploy to Cloud Run (`asia-southeast1`), smoke test `/api/ready` |
| Accounts | Synthetic seeded accounts; passwords are given through the private course handoff, never in Git or this PDF |

Checked against `README.md` at `v0.3.0-rc1`: steps 1–4 of its setup and its test table match these commands.

### E.6 Readiness review

| Question | Answer |
|---|---|
| Is every Sprint 2 feature complete and verified? | Yes: F-06–F-11 and F-16 pass their contract tests and full regressions (B.1). One test-coverage debt remains (S2-D01). |
| Is Sprint 3 progress real? | Yes, for F-13: implemented through contract, RED and GREEN, reviewed, released in `v0.3.0-rc1` and passing T-86–T-93 on the candidate. F-12, F-14, F-15 and R-01 are specified only. |
| Is the candidate deployed and identifiable? | Yes: tag `v0.3.0-rc1` = `8e8ae59bd3b855e9ae776587b0c603efb66368f2` = live `/api/version` = footer `8e8ae59`, revision `hairroot-sha-8e8ae59bd3b8-47108800366-1`. Logged-in live checks passed on 4 Dec (E.4), with one layout defect (S3-D01) |
| Known defects or debt | S2-D01; S3-D01 (long topic overflows the specialist schedule); S3-D02 (stale confirmation notice); L7-D01; F-14 cannot rebuild reschedules made before it (disclosed in its contract); TA approval of L7-C01 not obtained. |
| Schedule risk | Sprint 2 finished after the checkpoint and this PDF is late. The Sprint 3 plan (C.4) runs during the exam period with one feature per window; if a feature slips, it is reported as incomplete in the final release rather than merged untested. |

### E.7 Contributions and AI use

| Student | Contribution |
|---|---|
| ไอโว ปีเตอร์ อัลวิน รันเน่ | Contracts for F-07–F-11 and Sprint 3; reviews of every Sprint 2 implementation PR and F-13 with local test runs; candidate test re-run, M-02 recheck and live demonstrations; SDS, SRS and traceability updates; this report |
| ทิฐินันท์ สอบกิ่ง | F-16 and F-06 contracts and implementation; RED, GREEN and evidence for F-06–F-11 and F-13; contract reviews; merges, the Sprint 2 and candidate releases, CI and deployment; test data and results for this report |

| Student | AI tool | Used for |
|---|---|---|
| ไอโว | Claude Code (Anthropic) | Drafting contracts and this report, reviewing PRs and running tests locally; every result was checked against the repository and test output |
| ทิฐินันท์ | OpenAI Codex | Writing code, tests and evidence for Sprint 2 and F-13 in Sprint 3; reviewing and merging PRs; checking deployments. Results were checked against the repository and real test output |
