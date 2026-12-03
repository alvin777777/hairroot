import { getPrisma } from "../prisma.js";
import { HttpError, notFound, validation } from "./httpError.js";

export type Outcome = "COMPLETED" | "NO_SHOW";

export async function recordOutcome(scheduleId: number, bookingId: number, rawOutcome: unknown, now = new Date()) {
  const prisma = getPrisma();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
  if (!booking || booking.slot.scheduleId !== scheduleId) throw notFound("Booking");
  if (booking.status !== "ACTIVE") {
    throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
  }
  if (booking.slot.startAt.getTime() > now.getTime()) {
    throw new HttpError(422, "BOOKING_NOT_STARTED", "This booking has not started yet.");
  }
  if (rawOutcome !== "COMPLETED" && rawOutcome !== "NO_SHOW") {
    throw validation({ outcome: "Choose Completed or No-show." });
  }
  const changed = await prisma.booking.updateMany({
    where: { id: bookingId, status: "ACTIVE", slotId: booking.slotId },
    data: { status: rawOutcome, outcomeAt: now },
  });
  if (changed.count !== 1) {
    throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
  }
  return prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
}
