import type { BookingEvent, CancelActor, Prisma } from "@prisma/client";
import { getPrisma } from "../prisma.js";

type Times = { startAt: Date; endAt: Date };

// F-14: every change to a booking's status or slot calls this inside the same transaction as the change,
// so a failed insert rolls the change back (AC-84).
export function addBookingEvent(
  tx: Prisma.TransactionClient,
  bookingId: number,
  type: BookingEvent["type"],
  actor: CancelActor,
  details: { at?: Date; from?: Times; to?: Times; reason?: string | null } = {},
) {
  return tx.bookingEvent.create({ data: {
    bookingId, type, actor,
    ...(details.at ? { at: details.at } : {}),
    fromStartAt: details.from?.startAt, fromEndAt: details.from?.endAt,
    toStartAt: details.to?.startAt, toEndAt: details.to?.endAt,
    reason: details.reason ?? null,
  } });
}

const range = (startAt: Date | null, endAt: Date | null) => (startAt && endAt ? { startAt, endAt } : null);

// Events never carry names or user IDs (AC-85).
export async function listBookingEvents(bookingId: number) {
  const events = await getPrisma().bookingEvent.findMany({ where: { bookingId }, orderBy: [{ at: "asc" }, { id: "asc" }] });
  return events.map((event) => ({
    type: event.type,
    actor: event.actor,
    at: event.at,
    from: range(event.fromStartAt, event.fromEndAt),
    to: range(event.toStartAt, event.toEndAt),
    reason: event.reason,
  }));
}
