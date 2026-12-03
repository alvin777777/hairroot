CREATE TYPE "CancelActor" AS ENUM ('CUSTOMER', 'STAFF');

ALTER TABLE "Booking"
  ADD COLUMN "cancelledBy" "CancelActor",
  ADD COLUMN "cancelledAt" TIMESTAMP(3),
  ADD COLUMN "cancelReason" TEXT;
