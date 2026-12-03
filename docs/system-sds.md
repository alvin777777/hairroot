# HairRoot — System-Level Software Design

Version 0.5 — 2026-12-03. Updated for the Sprint 2 implementation (F-06 to F-11, F-16) and the Sprint 3 contracts (F-12 to F-15). Items marked *(Sprint 3, planned)* are specified but not yet implemented. Version 0.3 was reviewed in PR #24.

## 1. Architecture and stack

HairRoot is a modular monolith with three logical layers.

```mermaid
flowchart LR
  B[Browser: React SPA] -- "JSON over HTTP + session cookie" --> A[Express API]
  A -- "Prisma" --> D[(PostgreSQL)]
```

| Layer | Technology | Responsibility |
|---|---|---|
| UI | React, TypeScript, Vite, Bootstrap | Screens, navigation, and input feedback. It holds no authorisation or business decisions. |
| API and application | Node.js, Express, TypeScript | Authentication, role and ownership guards, validation, and business rules. |
| Database | PostgreSQL, Prisma | Durable storage and the final guard on integrity, including exclusive booking. |
| Tests | Vitest, Supertest, Testing Library, Playwright | Unit, API and database integration, component, and end-to-end tests. |

Both students used this stack in Labs 1 to 4, and the course encourages reusing it. A single
container can serve the API and built client later, which suits Lab 5.

Business rules live in `server/src/services`. Routes parse the request and apply guards. Rules that
must hold under concurrency are also enforced by database constraints.

## 2. Data model

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ Schedule : "manages"
  User ||--o{ Booking : "books"
  Schedule ||--o{ Slot : contains
  Slot ||--o{ Booking : "receives"
  Booking ||--o{ BookingEvent : "history (Sprint 3, planned)"
```

| Entity | Important fields | Constraints and ownership |
|---|---|---|
| User | `id`, `email`, `name`, `passwordHash`, `role` | `email` unique. `role` is `CUSTOMER` or `STAFF`. |
| Session | `id`, `tokenHash`, `userId`, `expiresAt` | `tokenHash` unique. Deleted with its user. |
| Schedule | `id`, `name`, `specialistId` | `specialistId` must reference a `STAFF` user, checked by the application. |
| Slot | `id`, `scheduleId`, `startAt`, `endAt`, `removedAt` | Check `endAt > startAt`. Duration (30–120 minutes for new slots) is checked by the service. Overlap is prevented by the exclusion constraint `slot_no_overlap`, which applies only to live slots (`removedAt` is null). F-09 removes a slot by setting `removedAt` (soft delete). |
| Booking | `id`, `slotId`, `customerId`, `topic`, `status`, `createdAt`, `cancelledBy`, `cancelledAt`, `cancelReason`; `outcomeAt` *(Sprint 3, planned)* | `status` is `ACTIVE` or `CANCELLED`; `COMPLETED` and `NO_SHOW` are added by F-13 *(Sprint 3, planned)*. Partial unique index `booking_one_active_per_slot` on `slotId` where `status = 'ACTIVE'`. A move (F-07) changes `slotId` on the same row. `cancelledBy` is `CUSTOMER` or `STAFF`. |
| BookingEvent *(Sprint 3, planned)* | `id`, `bookingId`, `type`, `actor`, `at`, from/to slot times, `reason` | Written in the same transaction as each booking change (F-14). Read-only. |

Slot overlap is prevented by a PostgreSQL exclusion constraint using `btree_gist` on `scheduleId` and
the slot's time range, so it also holds when two requests compete. The service checks first so that it
can return a clear message, and maps a constraint violation to the same error.

**Concurrency.** Every write that can give a customer a slot (book, move) runs in a transaction that first locks the customer's `User` row (`FOR UPDATE`), then reads the target slot `FOR SHARE`; this enforces BR-11 (no overlapping bookings). Slot edits and removals lock the slot `FOR UPDATE`. Lock order is always customer, then slot. Cancellations and outcomes are one conditional `UPDATE … WHERE status = 'ACTIVE' AND "slotId" = :slotRead`, so exactly one of two competing changes applies and the other gets 409.

All timestamps are stored in UTC and displayed in Asia/Bangkok.

**Setup.** Prisma migrations create the schema. Partial indexes and exclusion constraints are added
in reviewed raw SQL within those migrations. `npm run prisma:seed` resets the demo data to a known
state with synthetic accounts, schedules, and slots.

## 3. User interface

| Route | Role | Purpose |
|---|---|---|
| `/` | Anonymous, Customer, Staff | Public Home and aggregate booking activity; actions lead to sign-in or the role's dashboard. |
| `/login` | Anonymous | Sign in. |
| `/slots` | Customer | Book in steps: service, day, time, and confirmation. Specialist and date filters *(F-12, Sprint 3, planned)*. |
| `/bookings` | Customer | List own bookings. |
| `/bookings/:id` | Customer | Read one booking; change its time or cancel it (F-06, F-07); see who cancelled and why (F-11); history *(F-14, Sprint 3, planned)*. |
| `/schedule` | Staff | Pick an assigned schedule; add single or weekly times (F-10); edit or remove free times (F-09); cancel bookings with a reason (F-11). Outcomes, Bookings list with filters and Summary panel *(F-13, F-12, F-15, Sprint 3, planned)*. |

A navigation bar shows the user's name, their role's links, and Log out. After login each role goes
to its home page, and opening a route for another role redirects there.

Shared behaviour:

- Every data screen has distinct loading, empty, and error states.
- Field errors appear beside their fields, and form buttons are disabled while submitting.
- A 401 response returns the user to the login page.
- When a booking fails because the slot was taken, the message says so and the list refreshes.

## 4. API conventions

- JSON under `/api`, with resource-based paths.
- `POST` returns 201 with the created resource.
- Errors have the shape `{ "error": "Readable message", "code": "MACHINE_CODE", "fields": { ... } }`,
  and `fields` appears only for validation errors.
- Internal details and stack traces are never returned.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /healthz` | Public | Readiness probe; returns only `{ "status": "ok" }`. |
| `GET /api/public/popularity` | Public | Seven-day aggregate booking counts by Bangkok date; no appointment or customer details. |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public / session | F-01 |
| `GET /api/slots/available` | Customer | F-04; filters *(F-12, planned)* |
| `POST /api/bookings`, `GET /api/bookings/mine`, `GET /api/bookings/:id` | Customer, own only | F-04, F-05 |
| `POST /api/bookings/:id/cancel` | Customer, own only | F-06 |
| `POST /api/bookings/:id/reschedule` | Customer, own only | F-07 |
| `GET /api/schedules/mine`, `GET /api/schedules/:id/slots` | Staff, assigned only | F-05 |
| `POST /api/schedules/:id/slots` | Staff, assigned only | F-03 |
| `PATCH`, `DELETE /api/schedules/:id/slots/:slotId` | Staff, assigned only | F-09 |
| `POST /api/schedules/:id/slots/series` | Staff, assigned only | F-10 |
| `POST /api/schedules/:id/bookings/:bookingId/cancel` | Staff, assigned only | F-11 |
| `POST /api/schedules/:id/bookings/:bookingId/outcome` | Staff, assigned only | F-13 *(planned)* |
| `GET /api/schedules/:id/bookings`, `GET /api/specialists` | Staff assigned only; Customer | F-12 *(planned)* |
| `GET /api/bookings/:id/history`, `GET /api/schedules/:id/bookings/:bookingId/history` | Owner customer; assigned staff | F-14 *(planned)* |
| `GET /api/schedules/:id/summary` | Staff, assigned only | F-15 *(planned)* |

Both public routes require no session. The popularity endpoint returns exactly seven calendar-date
buckets and a total; all other API resources keep their role and ownership checks.

| Status | Meaning |
|---|---|
| 400 | Invalid input (`VALIDATION_ERROR`) |
| 401 | Not authenticated (`UNAUTHENTICATED`, `INVALID_CREDENTIALS`) |
| 403 | Wrong role or unassigned schedule (`FORBIDDEN`), or a rejected origin (`CSRF_REJECTED`) |
| 404 | Missing resource, or a booking owned by someone else (`NOT_FOUND`), so its existence is not revealed |
| 409 | Business conflict (`SLOT_TAKEN`, `SLOT_OVERLAP`, `BOOKING_OVERLAP`, `BOOKING_NOT_ACTIVE`, `SLOT_BOOKED`, `SLOT_HAS_HISTORY`) |
| 422 | Rule failure on valid input (`SLOT_IN_PAST`, `SLOT_NOT_BOOKABLE`, `CANCELLATION_CLOSED`, `RESCHEDULE_CLOSED`, `SAME_SLOT`, `SLOT_STARTED`, `BOOKING_STARTED`; `BOOKING_NOT_STARTED` planned) |

## 5. Roles and permissions

| Operation | Anonymous | Customer | Staff |
|---|---|---|---|
| View public booking activity | Yes | Yes | Yes |
| Log in | Yes | Yes | Yes |
| Log out; read own identity | No | Yes | Yes |
| List available slots | No | Yes | No |
| Create a booking | No | Yes, owned by self | No |
| List own bookings; read a booking | No | Own only | No |
| List own assigned schedules | No | No | Yes |
| Create slots on a schedule | No | No | Assigned only |
| Read a schedule's slots and bookings | No | No | Assigned only |
| Cancel or move a booking (24-hour limit) | No | Own only | No |
| Edit, remove or add a weekly series of slots | No | No | Assigned only |
| Cancel a booking with a reason | No | No | Assigned only |
| Record an outcome; filter bookings; read summary *(planned)* | No | No | Assigned only |
| Read booking history *(planned)* | No | Own only | Assigned only |

Each rule is enforced by backend guards and tested through the API. Hiding a button is only a
convenience in the UI.

## 6. Authentication and sessions

- **Passwords:** salted scrypt hashes, compared in constant time. Unknown email and wrong password
  return the same response.
- **Sessions:** login creates a random 256-bit token. Only its SHA-256 hash is stored.
- **Cookie:** `httpOnly`, `SameSite=Lax`, and `Secure` in production, with an absolute lifetime of 8 hours.
- **Current user:** `GET /api/auth/me` resolves the user from the session on each request.
- **Logout:** deletes the session row and clears the cookie, so the token cannot be reused.
- **CSRF:** state-changing requests must carry an `Origin` matching `CLIENT_ORIGIN`.

## 7. Configuration and delivery

| Variable | Purpose | Local example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection | Local Docker database URL with development-only credentials |
| `PORT` | API port | `3001` |
| `CLIENT_ORIGIN` | Allowed browser origin | `http://localhost:5173` |
| `NODE_ENV` | Runtime mode; `production` enables secure cookies | `development` |

Only `.env.example` files are committed. `.env` files are ignored by Git, seeded passwords are
synthetic, and the client bundle contains no secrets.

**Planned GCP deployment (Lab 5).** Artifact Registry stores the Docker image, Cloud Run runs the
container, and Cloud SQL for PostgreSQL provides durable storage. Secret Manager supplies
`DATABASE_URL`, and migrations run as a pipeline step before release. The API serves the built client,
so the application has one origin. The exact resources follow the Lab 5 instructions.
