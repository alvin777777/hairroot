-- F-14 booking history (FR-18). One row per change to a booking's status or slot.
CREATE TYPE "BookingEventType" AS ENUM ('CREATED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

CREATE TABLE "BookingEvent" (
  "id" SERIAL PRIMARY KEY,
  "bookingId" INTEGER NOT NULL REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "type" "BookingEventType" NOT NULL,
  -- CUSTOMER or STAFF; NULL only for backfilled events with no known actor.
  "actor" "CancelActor",
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fromStartAt" TIMESTAMP(3),
  "fromEndAt" TIMESTAMP(3),
  "toStartAt" TIMESTAMP(3),
  "toEndAt" TIMESTAMP(3),
  "reason" TEXT
);

CREATE INDEX "BookingEvent_bookingId_idx" ON "BookingEvent"("bookingId");

-- Backfill. Reschedules made before F-14 were not recorded, so CREATED shows the current slot.
INSERT INTO "BookingEvent" ("bookingId", "type", "actor", "at", "toStartAt", "toEndAt")
SELECT b."id", 'CREATED', 'CUSTOMER', b."createdAt", s."startAt", s."endAt"
FROM "Booking" b JOIN "Slot" s ON s."id" = b."slotId";

INSERT INTO "BookingEvent" ("bookingId", "type", "actor", "at", "reason")
SELECT b."id", 'CANCELLED', b."cancelledBy", COALESCE(b."cancelledAt", b."createdAt"), b."cancelReason"
FROM "Booking" b
WHERE b."status" = 'CANCELLED';
