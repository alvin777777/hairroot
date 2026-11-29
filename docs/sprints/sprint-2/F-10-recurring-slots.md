# Contract: F-10 Recurring Slots

Version 0.1 — 2026-11-28. Written by ไอโว before any F-10 test or implementation commit. Teammate review of this contract is required before the RED tests are committed.

**Linked requirements:** FR-12, BR-03, BR-04, BR-05, NFR-02.
**Depends on:** F-03, F-09. **Sprint:** 2.
**Issue:** #77.

## Behaviour and workflow

1. On **My schedule**, the specialist switches the Add form to **Repeat weekly** and enters the first date, start time (Bangkok), duration, and the number of weeks.
2. The series is the first date and the same weekday and time in each following week, `weeks` occurrences in total. Bangkok has no daylight saving, so each occurrence is exactly 7 days after the previous one.
3. Request-level rules apply to the whole series and reject it with nothing created:
   - `weeks` is an integer from 2 to 12;
   - duration is 30 to 120 minutes (BR-03);
   - start and end times are valid.
4. Occurrence-level rules are checked **per occurrence**. A failing occurrence is skipped and reported; the others are still created:
   - start in the future (BR-03), else `SLOT_IN_PAST`;
   - no overlap with a live slot on the same schedule (BR-04), else `SLOT_OVERLAP`. Removed slots (F-09) do not count. Adjacent slots are allowed.
5. The response lists every occurrence in date order as **created** (with its slot ID) or **skipped** (with its code). The UI shows the same summary.
6. Each created occurrence is an ordinary slot: it can be booked, edited, and removed individually. There is no series record and no "edit all" in this sprint.

The operation is deliberately **not** all-or-nothing: FR-12 asks for one operation, and the feature inventory asks for conflicts to be reported per slot. A specialist with one busy week still gets the other weeks.

## Concurrency

Each occurrence is inserted on its own. The exclusion constraint `slot_no_overlap` (live slots only) decides races with another write on the same schedule; a constraint violation is reported as that occurrence's `SLOT_OVERLAP`, not as a failure of the request.

If PostgreSQL aborts an occurrence insert with deadlock 40P01, retry only that occurrence; its final outcome is still either created or skipped as SLOT_OVERLAP.

## API

`POST /api/schedules/:id/slots/series`, staff session required.

Body: `{ "startAt": ISO, "endAt": ISO, "weeks": number }` — the first occurrence's times.

Success: 200

```json
{
  "created": [{ "id": 31, "startAt": "…", "endAt": "…" }],
  "skipped": [{ "startAt": "…", "endAt": "…", "code": "SLOT_OVERLAP" }]
}
```

`created.length + skipped.length === weeks`. 200 is returned even when every occurrence is skipped; the UI says so.

| Status and code | When |
|---|---|
| 401 `UNAUTHENTICATED` | No session |
| 403 `FORBIDDEN` | Customer session, or a schedule assigned to another specialist |
| 404 `NOT_FOUND` | Schedule missing or non-numeric ID |
| 400 `VALIDATION_ERROR` | `startAt`/`endAt` invalid (`fields.startAt`/`fields.endAt`), duration outside 30–120 (`fields.endAt`), `weeks` missing, not an integer, or outside 2–12 (`fields.weeks`) |

No 400 creates a slot. `POST /api/schedules/:id/slots` (single slot) is unchanged.

## UI

| State | Contract |
|---|---|
| Form | A **Repeat weekly** checkbox on the Add form reveals **Number of weeks** (2–12, default 4). Date, start time and duration are shared with the single-slot form. |
| Submit | Button reads *Add {n} weekly times*. While saving it is disabled. |
| Result | Summary *Added {c} of {n} times.* followed by each skipped date with its reason (*Overlaps another slot* / *Already in the past*). The list reloads. |
| Errors | 400 field messages under their fields; nothing reported as added. |

## Data

No schema change and no migration.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-59 | The assigned specialist creates a series of `weeks` slots on the same weekday and time, 7 days apart, each with the requested duration. |
| AC-60 | An occurrence that overlaps a live slot is skipped with `SLOT_OVERLAP` and the others are created; adjacent and removed slots do not cause a skip. |
| AC-61 | An occurrence in the past is skipped with `SLOT_IN_PAST`. |
| AC-62 | Invalid duration, `weeks` outside 2–12 or not an integer, and invalid times return 400 and create nothing. |
| AC-63 | Customers, anonymous users, and other specialists cannot create a series (403, 401, 403); nothing is created. |
| AC-64 | The schedule screen offers Repeat weekly, shows how many were added and which dates were skipped and why, and reloads the list. |

## Software test specification

| Test | Level | Input and precondition | Expected result |
|---|---|---|---|
| T-70 | API + PostgreSQL | S1, empty schedule; series of 4 weeks, 60 minutes, starting next week 10:00 Bangkok. | 200; 4 created, 0 skipped; slots 7 × 24 h apart, all 10:00–11:00 Bangkok; customer available list shows all 4. |
| T-71 | API + PostgreSQL | Existing live slot overlapping week 2; existing slot adjacent to week 3 (ends at its start); removed slot at week 4's time. Series of 4. | Week 2 skipped `SLOT_OVERLAP`; weeks 1, 3, 4 created; order by date. |
| T-72 | API + PostgreSQL | Freeze time between week 1's start and now; first occurrence already started. Series of 3. | Week 1 skipped `SLOT_IN_PAST`; weeks 2 and 3 created. |
| T-73 | API + PostgreSQL | Durations 29 and 121; `weeks` 1, 13, 2.5, `"4"`, missing; invalid `startAt`. | 400 each with the matching field; slot count unchanged. |
| T-74 | API + PostgreSQL | Series request as anonymous, C1, S2 on S1's schedule; schedule `abc`. | 401, 403, 403, 404; nothing created. |
| T-75 | API + PostgreSQL | Two parallel series of 3 on the same schedule and times. Run 10 times on fresh data. | Every run: each week created exactly once; the other request reports that week `SLOT_OVERLAP`; no overlapping live slots. |
| T-76 | Component | Schedule page; Repeat weekly with mocked 200 (3 created, 1 skipped) and mocked 400. | Summary *Added 3 of 4 times.* and the skipped date with *Overlaps another slot*; 400 shows the field error and no summary. |
| T-77 | End-to-end | S1 with one existing slot in week 2. | S1 adds a 3-week series in the UI, sees *Added 2 of 3 times.* and the skipped date; C1 sees the 2 new times on the booking page. |

Regression: F-03 T-11a–c, T-12a–c, T-13; F-09 T-62–T-69; Sprint 1 booking tests and E2E.

## Definition of Done

- This contract is teammate reviewed before the RED test commit. The PR records the order: contract, RED, GREEN.
- RED: T-70 to T-77 fail on the pre-change `sprint-2-staging` commit for the missing endpoint and UI. Logs in `docs/sprints/sprint-2/evidence/`.
- GREEN: T-70 to T-77 and all regressions pass against PostgreSQL; both builds pass. No migration.
- Traceability: FR-12 → AC-59 to AC-64 / T-70 to T-77; BR-03 adds AC-61 / T-72; BR-04 adds AC-60 / T-71, T-75.
- A teammate reviews the implementation PR; CI passes on the PR into `sprint-2-staging`.
