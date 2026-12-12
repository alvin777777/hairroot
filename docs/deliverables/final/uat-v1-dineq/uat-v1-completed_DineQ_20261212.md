# HairRoot v1.0.0: independent UAT re-test pack

Version 1.0, 12 Dec 2026. Prepared by the HairRoot Product Team for an independent tester, who must not be a member of the team.

## 1. Handoff

| Item | Value |
|---|---|
| Release under test | Tag `v1.0.0`, commit `63ecd40`. The footer of every page shows *Version 63ecd40*. |
| URL | https://hairroot-368003298307.asia-southeast1.run.app/. Sign in at `/login`. `<URL>` in the cases means this address. |
| Browser | A current desktop Chrome, Edge, Firefox or Safari. |
| Time zone | All times are in Asia/Bangkok. |
| Accounts | S1 `specialist.somchai@hairroot.test`, S2 `specialist.nida@hairroot.test`, C1 `customer.anan@hairroot.test`, C2 `customer.mali@hairroot.test`. Passwords are given privately and never written here. |
| Data | Everything is synthetic, and the live database keeps what you create. Each case creates its own times: pick a date 10–30 days ahead and a start minute unique to you, such as 16:07. Never enter real personal data. |

### What changed since the Lab 6 test (scope of this re-test)

Lab 6 accepted Sprint 1 only. Since then, these journeys have changed or are new:
- cancellation (24-hour cutoff);
- rescheduling;
- overlap protection;
- editing, removing and repeating times;
- clinic cancellation with a reason;
- appointment outcomes;
- filtering;
- booking history;
- the schedule summary;
- the public Home page.

UAT-01 is re-run because the booking flow now includes filters and history.

### How to record a result

For each case, fill in the result table at the end: date and time, account label, actual result, PASS or FAIL, and your name and team. For a FAIL, add a screenshot and open a GitHub Issue labelled `uat`, or send it through the agreed channel.

## 2. Cases

| Case | Journey | Roles | Steps | Expected result |
|---|---|---|---|---|
| UAT-01 (re-run) | Add a time, book it, read it back | S1, C1 | As S1, open **My schedule** and add a 30-minute time on date D at T. Sign out. As C1, open **Book**, choose *Hair transplant consultation* with Dr. Somchai, D and T, enter the topic `UAT final booking`, and confirm. Open **My bookings**, then the booking. Reload the page. | The booking is confirmed. It appears in My bookings and on the detail page after the reload. History shows *Booked for D, T…* |
| UAT-08 | Filter, then book (F-12) | C1 | On **Book**, choose Specialist *Dr. Somchai Prasert*, set From and To to D, and click **Apply**. Then set From to the day after To and click **Apply**. | The first apply shows only Dr. Somchai's times on D. The second shows *From date must be on or before To date.* under the field. The page does not stay on "Loading…" |
| UAT-09 | Move a booking (F-07) | S1, C1 | As S1, add two times on D at T and T + 1 hour. As C1, book T. On the booking, click **Change time**, choose T + 1 hour and confirm. | The booking now shows T + 1 hour. In S1's schedule, T is *Available* again. History shows *Moved from … to …* |
| UAT-10 | Cancel and the 24-hour rule (F-06) | S1, C1 | Cancel the UAT-09 booking as C1. Then, as S1, add a time starting in about 2 hours, book it as C1, and open it. | The first booking is cancelled and History shows *Cancelled by you*. For the booking 2 hours away, **Cancel booking** and **Change time** are not offered. |
| UAT-11 | Clinic cancellation with a reason (F-11, F-14) | S1, C1 | As C1, book a new time on D. As S1, click **Cancel booking** on it, enter the reason `Doctor unavailable`, and confirm. As C1, open the booking. | C1 sees *Cancelled by the clinic* and the reason. History shows *Booked for …* and *Cancelled by the clinic: Doctor unavailable*. As S1, the **History** button in the Bookings section shows the same events. |
| UAT-12 | Overlap protection (F-08) | S1, S2, C1 | As S1 and as S2, each add a time on D at the same start T2. As C1, book S1's T2, then try to book S2's T2. | The second booking is refused with *You already have a booking at this time…* |
| UAT-13 | Outcome and summary (F-13, F-15) | S1, C1 | As S1, add a time starting in about 5 minutes; book it as C1. As S1, note the **Summary** figures. After the start time, click **Completed** on it and confirm. | Before the start, no outcome buttons are shown. After **Completed**, the slot shows *Completed* and the Summary's Completed count goes up by 1. C1 sees *Completed* with no change actions, and History shows *Marked completed*. |
| UAT-14 | Access restriction (BR-05, BR-15) | S2 | Sign in as S2 and open **My schedule**. | Only Dr. Nida's own service is listed. No booking, summary or history from Dr. Somchai's schedules appears. |
| UAT-15 | Phone width (NFR-09) | C1, S1 | In the browser's device toolbar, set the width to 375 px and open Book, My bookings, a booking detail, and My schedule. | No page scrolls sideways. Long text wraps. |

## 3. Results (filled in by the independent tester)

Tester: **Siwarak Chatvichai / BBINGOAL, DineQ TH-007_P9**. Independent of HairRoot: **yes**. Execution: Codex-assisted Playwright browser testing at the tester's request.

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


## 4. Findings and qualifications

See [HairRoot-v1.0.0-UAT-Results-20261212.md](HairRoot-v1.0.0-UAT-Results-20261212.md) for environment, scope, fixture ownership, harness-recovery notes and acceptance status. No product defect found within the nine supplied cases. Final acceptance is not inferred from PASS results.
