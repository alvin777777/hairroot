# HairRoot v1.0.0 - independent UAT re-test results

**9 PASS / 0 FAIL / 0 NOT EXECUTED**, covering exactly the nine cases supplied in `uat-v1.md` version1.0 dated12December2026.

## Tester, release and environment

- Requesting tester: **Siwarak Chatvichai / BBINGOAL**, student67070501086, DineQ **TH-007_P9**, independent of HairRoot's development team.
- Execution: **Codex-assisted automated browser actions using Playwright**, at Siwarak's request. This record does not claim that a second student manually executed these cases or that the phone-width checks used a physical phone.
- Application: https://hairroot-368003298307.asia-southeast1.run.app/
- Handoff tag: `v1.0.0` (supplied by HairRoot). Live footer: `Version63ecd40`; `/api/version` confirmed full commit **63ecd40738e3019831194ca2a2ec801c5daec815**, unchanged at start, intermediate read-back and finish. No authenticated GCP revision/image lookup was performed.
- Browser: Chromium **158.0.8127.18**, Windows; desktop1280x900, phone-width375x812; timezone Asia/Bangkok.
- Session interval: **12 Dec 2026 12:36:52 ICT - 12 Dec 2026 12:47:55 ICT**. Evidence JSON preserves UTC timestamps; the table below uses Bangkok time.
- Actors: S1 specialist.somchai, S2 specialist.nida, C1 customer.anan, C2 customer.mali, all at `hairroot.test`. C2 login verified; no supplied case requires a C2 mutation. Passwords, session cookies and authorization headers are excluded.
- New future fixtures use **27December2026** (15days ahead), distinctive minute`:23`. UAT-10 and UAT-13 use separate same-day slots for their time rules. Historical data was read only; no seed/reset or deletion was performed.

## Completed results

| Case | Date/time (Bangkok) | Account | Actual result | Result | Evidence |
| --- | --- | --- | --- | --- | --- |
| UAT-01 | 12 Dec 2026 12:40:20 ICT | C1/S1 | New S1 slot208 on27Dec2026,14:23; C1 booking20 confirmed. My bookings lists it; detail and Booked-for history remain after reload. | PASS | [HR-UAT01-DETAIL-RELOAD](evidence/HR-UAT01-DETAIL-RELOAD.png), [HR-UAT01-MY-BOOKINGS](evidence/HR-UAT01-MY-BOOKINGS.png) |
| UAT-08 | 12 Dec 2026 12:40:21 ICT | C1 | Somchai + From/To27Dec shows only his service/day and remaining times. From28Dec > To27Dec displays the field error "From date must be on or before To date."; no stuck Loading state. | PASS | [HR-UAT08-FILTER-VALID](evidence/HR-UAT08-FILTER-VALID.png), [HR-UAT08-FILTER-INVALID](evidence/HR-UAT08-FILTER-INVALID.png) |
| UAT-09 | 12 Dec 2026 12:42:21 ICT | C1/S1 | Booking21 moved from15:23(slot209) to16:23(slot210), HTTP200. Original15:23 row becomes Available; customer history records Moved from...to.... | PASS | [HR-UAT09-MOVED-HISTORY](evidence/HR-UAT09-MOVED-HISTORY.png), [HR-UAT09-ORIGINAL-AVAILABLE](evidence/HR-UAT09-ORIGINAL-AVAILABLE.png) |
| UAT-10 | 12 Dec 2026 12:42:58 ICT | C1/S1 | Customer cancellation of booking21 succeeds and History says Cancelled by you. New booking22 starts today14:43 (about2h away): Cancel booking and Change time are both absent. | PASS | [HR-UAT10-CANCELLED-HISTORY](evidence/HR-UAT10-CANCELLED-HISTORY.png), [HR-UAT10-WITHIN-24H](evidence/HR-UAT10-WITHIN-24H.png) |
| UAT-11 | 12 Dec 2026 12:44:15 ICT | C1/S1 | Clinic cancels only new booking23 with reason Doctor unavailable, HTTP200. Customer sees Cancelled by the clinic and the reason. Customer History and S1 Bookings > History both contain Booked-for and clinic-cancel events. | PASS | [HR-UAT11-CUSTOMER-REASON-HISTORY](evidence/HR-UAT11-CUSTOMER-REASON-HISTORY.png), [HR-UAT11-SPECIALIST-HISTORY-CARD](evidence/HR-UAT11-SPECIALIST-HISTORY-CARD.png) |
| UAT-12 | 12 Dec 2026 12:44:20 ICT | C1/S1/S2 | S1 slot212 and S2 slot214 both start27Dec18:23. First booking24 with Somchai succeeds. Nida attempt is refused with HTTP409 BOOKING_OVERLAP and the expected user message. | PASS | [HR-UAT12-FIRST-CONFIRMED](evidence/HR-UAT12-FIRST-CONFIRMED.png), [HR-UAT12-OVERLAP-REFUSED](evidence/HR-UAT12-OVERLAP-REFUSED.png) |
| UAT-13 | 12 Dec 2026 12:45:13 ICT | C1/S1 | New booking19 starts12Dec12:44. At12:38 the own slot has no Completed button. After actual start, Completed succeeds HTTP200; slot becomes Completed and summary count2 ->3. Customer sees Completed, no change/cancel actions, and Marked completed history. | PASS | [HR-UAT13-NO-OUTCOME-BEFORE](evidence/HR-UAT13-NO-OUTCOME-BEFORE.png), [HR-UAT13-AFTER-START-BUTTON](evidence/HR-UAT13-AFTER-START-BUTTON.png), [HR-UAT13-SUMMARY-BEFORE](evidence/HR-UAT13-SUMMARY-BEFORE.png), [HR-UAT13-SUMMARY-AFTER](evidence/HR-UAT13-SUMMARY-AFTER.png), [HR-UAT13-CUSTOMER-COMPLETED](evidence/HR-UAT13-CUSTOMER-COMPLETED.png) |
| UAT-14 | 12 Dec 2026 12:44:18 ICT | S2 | S2 is Dr.Nida. Service selector lists only Hair transplant consultation; no Somchai identity, S1 test bookings or S1 history appears. Nida Summary is scoped to her own schedule. | PASS | [HR-UAT14-OWN-SCHEDULE](evidence/HR-UAT14-OWN-SCHEDULE.png) |
| UAT-15 | 12 Dec 2026 12:46:29 ICT | C1/S1 | At375x812 after all slot/summary/history loading completes, Book, My bookings, booking detail, long-topic detail and My schedule each have document/body width375 with no horizontal overflow. Existing synthetic200-character topic wraps in both owner detail and specialist row. | PASS | [HR-UAT15-BOOK-READY](evidence/HR-UAT15-BOOK-READY.png), [HR-UAT15-MY-BOOKINGS-READY](evidence/HR-UAT15-MY-BOOKINGS-READY.png), [HR-UAT15-DETAIL-READY](evidence/HR-UAT15-DETAIL-READY.png), [HR-UAT15-LONG-TOPIC-READY](evidence/HR-UAT15-LONG-TOPIC-READY.png), [HR-UAT15-SCHEDULE-READY](evidence/HR-UAT15-SCHEDULE-READY.png), [HR-UAT15-SCHEDULE-LONG-TOPIC-CARD](evidence/HR-UAT15-SCHEDULE-LONG-TOPIC-CARD.png) |

## Findings

**No product defect found in these nine executed cases.** This is bounded to the supplied steps, accounts, data and observed release; it is not a claim that HairRoot has no defects.

Final acceptance decision: **not selected in this run**. The requesting tester may separately send Accepted / Accepted with limitations / Not Accepted with their name, date and tested release. The nine PASS rows are not used as an invented acceptance decision.

## Important evidence details

- UAT-13 used real wall-clock passage: slot207 created at approximately12:37 for12:44, no outcome action at12:38, marked Completed after12:45. No browser/server clock or database timestamp was modified. Summary was measured immediately before/after the Completed action (2 ->3); other setup actions account for different earlier total-slot counts.
- UAT-15 final results and captures use the **-READY** suffix and explicitly wait for slots, summaries, bookings and histories to finish loading. Earlier loading-state captures are retained as preliminary observations and are not the final responsive evidence. The existing200-character booking5 was read only for wrapping, never changed.
- Harness recovery: one exact-text wait in My bookings was corrected because the UI renders the topic with a specialist-name prefix. The already-created booking20 was reused. The first reschedule attempt was automatically dismissed by Playwright's default handling of the native confirmation; the runner was corrected to accept the intended confirmation before recording the actual successful move. These harness issues are not reported as product failures, and no booking was duplicated to recover them.
- The handoff describes other changed journeys (edit/remove/repeat times and public Home), but it supplies no acceptance steps for them in this nine-case table. They are not silently marked tested here. Public Home was reachable200 as an initial readiness observation only.

## Retained fixture ledger

| Entity | State at final read-back | Ownership / purpose |
| --- | --- | --- |
| Slot207 / booking19 | COMPLETED | S1/C1, UAT-13 outcome |
| Slot208 / booking20 | ACTIVE (Confirmed) | S1/C1, UAT-01 normal booking |
| Slots209 ->210 / booking21 | CANCELLED by customer | S1/C1, UAT-09 move and UAT-10 cancel; both times available again |
| Slot211 / booking23 | CANCELLED by STAFF; Doctor unavailable | S1/C1, UAT-11 clinic cancellation |
| Slot212 / booking24 | ACTIVE (Confirmed) | S1/C1, UAT-12 first overlap booking |
| Slot213 / booking22 | ACTIVE (Confirmed) | S1/C1, UAT-10 approximately2h cutoff |
| Slot214 | AVAILABLE; second booking refused | S2, UAT-12 overlapping attempt |

The synthetic live database retains these fixtures as requested by the handoff. No historical booking was cancelled, rescheduled, completed, removed or overwritten. Only bookings created in this run were changed. See `evidence/fixtures.json` for raw response IDs and final owner read-backs.

## Package contents

- `uat-v1-completed_DineQ_20261212.md`: the supplied handoff/cases preserved with its results section filled from this run.
- `evidence/index.html`: local image gallery with case labels and capture times.
- Original Playwright PNG captures and JSON page observations, environment/version records, fixtures and run summary. No browser storage state is included.

Prepared12December2026. No message, GitHub Issue, PR, acceptance signature or upload to HairRoot was sent automatically; this package is for the student to share through the agreed channel.
