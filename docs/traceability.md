# HairRoot — Requirements Traceability

Version 0.4 — C-03/F-16 contract reviewed in PR #24; Lab 7 BR-03 change reviewed in PR #61, implemented in PR #63 and deployed by PR #65. TA approval was not obtained.

Sprint 2 and 3 items have a feature and sprint allocation now. Their acceptance criteria and tests
are written with their feature contracts before implementation.

| Requirement | Feature or responsibility | Sprint | Acceptance criteria | Planned tests |
|---|---|---|---|---|
| FR-01 | F-01 | 1 | AC-01, AC-02 | T-01, T-02, T-30 |
| FR-02 | F-01 | 1 | AC-03 | T-03, T-30 |
| FR-03 | F-01 | 1 | AC-04 | T-04 |
| FR-04 | F-03 | 1 | AC-10 | T-10, T-31 |
| FR-05 | F-04 | 1 | AC-14, AC-27 | T-14, T-27, T-31 |
| FR-06 | F-04 | 1 | AC-15 | T-15, T-31 |
| FR-07 | F-05 | 1 | AC-20 | T-20, T-31 |
| FR-08 | F-05 | 1 | AC-22 | T-22, T-31 |
| FR-09 | F-06 | 2 | AC-35, AC-36, AC-39 | T-40, T-41, T-44, T-45 |
| FR-10 | F-07 | 2 | AC-40, AC-45 | T-46, T-52, T-53 |
| FR-11 | F-09 | 2 | AC-52, AC-54, AC-58 | T-62, T-64, T-68, T-69 |
| FR-12 | F-10 | 2 | AC-59 to AC-64 | T-70 to T-77 |
| FR-13 | F-11 | 2 | AC-65, AC-70 | T-78, T-84, T-85 |
| FR-14 | F-12 | 3 | AC-77, AC-78, AC-81 | T-94, T-95, T-98, T-100 |
| FR-15 | F-12 | 3 | AC-79, AC-81 | T-96, T-99, T-100 |
| FR-16 | F-13 | 3 | AC-71, AC-76 | T-86, T-92, T-93 |
| FR-17 | F-15 | 3 | AC-89, AC-90, AC-91, AC-93 | T-110, T-111, T-112, T-114 |
| FR-18 | F-14 | 3 | AC-83 to AC-88 | T-102 to T-109 |
| FR-19 | F-16 | 2 | AC-28, AC-29, AC-31, AC-32 | T-33, T-35, T-37 |
| BR-01 | F-04 | 1 | AC-16, AC-17 | T-16, T-17, T-32 |
| BR-02 | F-04 | 1 | AC-18 | T-18 |
| BR-03 | F-03, F-10 | 1, 2 | AC-11; AC-61 (F-10) | T-11a, T-11b, T-11c; T-72 (F-10) |
| BR-04 | F-03, F-10 | 1, 2 | AC-12; AC-60 (F-10) | T-12a, T-12b, T-12c; T-71, T-75 (F-10) |
| BR-05 | F-02, F-03, F-05 | 1 | AC-13, AC-23 | T-13, T-23 |
| BR-06 | F-02, F-04, F-05 | 1 | AC-14, AC-21 | T-14, T-21, T-39 |
| BR-07 | F-02, F-04 | 1 | AC-19 | T-19 |
| BR-08 | F-04 | 1 | AC-15b | T-15b |
| BR-09 | F-06, F-07 | 2 | AC-36 (F-06); AC-41 (F-07) | T-41 (F-06); T-47 (F-07) |
| BR-10 | F-07 | 2 | AC-43, AC-44 | T-49, T-50 |
| BR-11 | F-08 | 2 | AC-46 to AC-51 | T-54 to T-61 |
| BR-12 | F-09 | 2 | AC-55, AC-57 | T-65, T-67 |
| BR-13 | F-11 | 2 | AC-66 | T-79 |
| BR-14 | F-13 | 3 | AC-72, AC-73, AC-75 | T-87, T-88, T-90 |
| BR-15 | F-15 | 3 | AC-92 | T-110, T-113 |
| BR-16 | F-16 | 2 | AC-29, AC-30 | T-33, T-34 |
| NFR-01 | F-01, F-02 | 1 | AC-05 | T-05 |
| NFR-02 | F-02 | 1 | AC-06, AC-13, AC-21, AC-23 | T-06, T-13, T-21, T-23, T-39 |
| NFR-03 | F-01 | 1 | AC-07 | T-07a, T-07b |
| NFR-04 | F-04 | 1 | AC-17 | T-17 |
| NFR-05 | F-01 | 1 | AC-03, AC-08 | T-03, T-08 |
| NFR-06 | F-04 | 1 | AC-24 | M-01 (manual) |
| NFR-07 | R-02 | 1 | AC-25 | M-02 (manual) |
| NFR-08 | R-01, F-16, F-12, F-14, F-15 | 1 to 3 | AC-26 for Sprint 1 screens; AC-33 for F-16; AC-81, AC-88, AC-93, AC-94 for Sprint 2 and 3 screens | T-26, T-36; T-98, T-99, T-108, T-114, T-115 |
| NFR-09 | R-01 | 3 | AC-95 | T-116 |
| NFR-10 | F-12 | 3 | AC-82 | T-101 (scripted measurement) |
| NFR-11 | R-02 | 2 and Lab 5 | Lab 5 | Lab 5 pipeline |
| NFR-12 | R-02 | 1 to 3 | Definition of Done | Local run in Sprint 1; CI from Lab 5 |
| NFR-13 | F-16 | 2 | AC-34 | T-37, T-38 |

## Coverage status

| Item | Status |
|---|---|
| Baseline requirements without a feature or responsibility | None |
| Requirements without a sprint | None |
| Approved changes since the baseline | C-01: the team changed the context from academic advising to a hair transplant clinic, and the product name from AdvisorBook to HairRoot. All FR, BR, NFR, AC, and test IDs and all behaviour are unchanged. Instructor or TA confirmation of the context is open (SRS Q-01). C-02: after trying the app, the teammate asked for a workflow like a real booking app. The customer and specialist screens changed, and AC-27 and T-27 were added. The API and rules are unchanged. C-03: the public booking pulse was added as F-16 in Sprint 2 with FR-19, BR-16, NFR-13, and an approved contract in PR #24; implementation remains in PR #20. |
| Proposed changes pending review | None |
