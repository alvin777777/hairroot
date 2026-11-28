ALTER TABLE "Slot" ADD COLUMN "removedAt" TIMESTAMP(3);

-- Removed slots retain historical bookings but no longer block replacement times.
ALTER TABLE "Slot" DROP CONSTRAINT "slot_no_overlap";
ALTER TABLE "Slot" ADD CONSTRAINT "slot_no_overlap"
  EXCLUDE USING gist ("scheduleId" WITH =, tsrange("startAt", "endAt") WITH &&)
  WHERE ("removedAt" IS NULL);
