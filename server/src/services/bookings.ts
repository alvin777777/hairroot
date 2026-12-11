import { Prisma } from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { HttpError, notFound, validation } from "./httpError.js";
import type { DateFilter } from "./filters.js";
import { addBookingEvent } from "./history.js";

const slotView = { include: { schedule: { include: { specialist: true } } } } as const;
const overlapMessage = "You already have a booking at this time.";

// All writes that can give one customer a slot use the same User row lock.
// Under PostgreSQL READ COMMITTED, the second request sees the first committed write.
async function withLockedCustomer<T>(customerId: number, write: (tx: Prisma.TransactionClient) => Promise<T>) {
  return getPrisma().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${customerId} FOR UPDATE`;
    return write(tx);
  });
}

async function lockedLiveTarget(tx: Prisma.TransactionClient, slotId: number) {
  await tx.$queryRaw`SELECT id FROM "Slot" WHERE id = ${slotId} FOR SHARE`;
  const slot = await tx.slot.findUnique({ where: { id: slotId }, select: { startAt: true, endAt: true, removedAt: true } });
  if (!slot || slot.removedAt) throw notFound("Slot");
  return slot;
}

async function ensureNoCustomerOverlap(
  tx: Prisma.TransactionClient,
  customerId: number,
  startAt: Date,
  endAt: Date,
  excludeBookingId?: number,
) {
  const overlapping = await tx.booking.findFirst({
    where: {
      customerId,
      status: "ACTIVE",
      ...(excludeBookingId === undefined ? {} : { id: { not: excludeBookingId } }),
      slot: { is: { startAt: { lt: endAt }, endAt: { gt: startAt } } },
    },
    select: { id: true },
  });
  if (overlapping) throw new HttpError(409, "BOOKING_OVERLAP", overlapMessage);
}

export const MIN_TOPIC = 3;
export const MAX_TOPIC = 200;
// The Emoji property also includes plain ASCII digits, # and * as keycap bases.
// Allow those characters alone, but reject actual keycaps and emoji-capable symbols.
const emojiCodePoint = /\p{Emoji}/u;
const plainKeycapBase = /^[0-9#*]$/u;

function containsEmoji(topic: string) {
  return Array.from(topic).some((character) =>
    character === "\u20E3" || (emojiCodePoint.test(character) && !plainKeycapBase.test(character))
  );
}

// BR-02 and BR-06: future slots with no active booking. Nothing about any booking is selected.
export async function listAvailableSlots(filters: DateFilter & { specialistId?: number } = {}, now = new Date()) {
  return getPrisma().slot.findMany({
    ...slotView,
    where: {
      removedAt: null,
      startAt: { gt: now, ...(filters.from ? { gte: filters.from } : {}), ...(filters.toExclusive ? { lt: filters.toExclusive } : {}) },
      ...(filters.specialistId ? { schedule: { specialistId: filters.specialistId } } : {}),
      bookings: { none: { status: "ACTIVE" } },
    },
    orderBy: { startAt: "asc" },
  });
}

export async function listScheduleBookings(scheduleId: number, filters: DateFilter & { status?: import("./filters.js").BookingFilterStatus } = {}) {
  return getPrisma().booking.findMany({
    where: {
      slot: {
        scheduleId,
        startAt: {
          ...(filters.from ? { gte: filters.from } : {}),
          ...(filters.toExclusive ? { lt: filters.toExclusive } : {}),
        },
      },
      ...(filters.status ? { status: filters.status } : {}),
    },
    include: {
      customer: { select: { id: true, name: true } },
      slot: { include: { schedule: { include: { specialist: true } } } },
    },
    orderBy: { slot: { startAt: "asc" } },
  });
}

export function parseBookingInput(body: { slotId?: unknown; topic?: unknown } | undefined) {
  const fields: Record<string, string> = {};
  const slotId = body?.slotId;
  if (typeof slotId !== "number" || !Number.isInteger(slotId) || slotId <= 0) fields.slotId = "Choose a slot.";
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  // String.length counts UTF-16 code units; count Unicode code points for the topic rule.
  const topicLength = Array.from(topic).length;
  if (containsEmoji(topic)) {
    fields.topic = "Topics cannot contain emoji.";
  } else if (topicLength < MIN_TOPIC || topicLength > MAX_TOPIC) {
    fields.topic = `Enter a topic of ${MIN_TOPIC} to ${MAX_TOPIC} characters.`;
  }
  if (Object.keys(fields).length > 0) throw validation(fields);
  return { slotId: slotId as number, topic };
}

function parseCancellationReason(value: unknown) {
  const reason = typeof value === "string" ? value.trim() : "";
  const length = Array.from(reason).length;
  if (containsEmoji(reason)) throw validation({ reason: "Reasons cannot contain emoji." });
  if (length < MIN_TOPIC || length > MAX_TOPIC) {
    throw validation({ reason: `Enter a reason of ${MIN_TOPIC} to ${MAX_TOPIC} characters.` });
  }
  return reason;
}

export function parseRescheduleInput(body: { slotId?: unknown } | undefined) {
  const slotId = body?.slotId;
  if (typeof slotId !== "number" || !Number.isSafeInteger(slotId) || slotId <= 0 || slotId > 2_147_483_647) {
    throw validation({ slotId: "Choose a slot." });
  }
  return slotId;
}

export async function createBooking(customerId: number, slotId: number, topic: string, now?: Date) {
  try {
    return await withLockedCustomer(customerId, async (tx) => {
      const slot = await lockedLiveTarget(tx, slotId);
      if (slot.startAt.getTime() <= (now ?? new Date()).getTime()) {
        throw new HttpError(422, "SLOT_NOT_BOOKABLE", "This time has already started and can no longer be booked.");
      }
      await ensureNoCustomerOverlap(tx, customerId, slot.startAt, slot.endAt);
      const booking = await tx.booking.create({ data: { customerId, slotId, topic }, include: { slot: slotView } });
      await addBookingEvent(tx, booking.id, "CREATED", "CUSTOMER", { at: booking.createdAt, to: slot });
      return booking;
    });
  } catch (err) {
    // The partial unique index still protects the slot from other customers' writes.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "SLOT_TAKEN", "Another customer has just taken this time.");
    }
    throw err;
  }
}

export async function listBookings(customerId: number) {
  return getPrisma().booking.findMany({
    where: { customerId },
    include: { slot: slotView },
    orderBy: { slot: { startAt: "asc" } },
  });
}

// BR-06: scoped by owner, so another customer's booking looks exactly like a missing one.
export async function getOwnedBooking(id: number, customerId: number) {
  return getPrisma().booking.findFirst({ where: { id, customerId }, include: { slot: slotView } });
}

const CANCELLATION_NOTICE_MS = 24 * 60 * 60 * 1000;

export async function rescheduleOwnedBooking(id: number, customerId: number, targetSlotId: number, now?: Date) {
  try {
    return await withLockedCustomer(customerId, async (tx) => {
      const booking = await tx.booking.findFirst({ where: { id, customerId }, include: { slot: slotView } });
      if (!booking) throw notFound("Booking");
      if (booking.status !== "ACTIVE") {
        throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
      }
      const checkedAt = now ?? new Date();
      if (booking.slot.startAt.getTime() - checkedAt.getTime() < CANCELLATION_NOTICE_MS) {
        throw new HttpError(422, "RESCHEDULE_CLOSED", "Bookings can be moved until 24 hours before the appointment.");
      }
      if (targetSlotId === booking.slotId) {
        throw new HttpError(422, "SAME_SLOT", "Choose a different time for this booking.");
      }
      const target = await lockedLiveTarget(tx, targetSlotId);
      if (target.startAt.getTime() <= checkedAt.getTime()) {
        throw new HttpError(422, "SLOT_NOT_BOOKABLE", "This time has already started and can no longer be booked.");
      }
      await ensureNoCustomerOverlap(tx, customerId, target.startAt, target.endAt, id);
      const changed = await tx.booking.updateMany({
        where: { id, customerId, status: "ACTIVE", slotId: booking.slotId },
        data: { slotId: targetSlotId },
      });
      if (changed.count !== 1) {
        throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
      }
      await addBookingEvent(tx, id, "RESCHEDULED", "CUSTOMER", { at: checkedAt, from: booking.slot, to: target });
      return tx.booking.findUniqueOrThrow({ where: { id }, include: { slot: slotView } });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "SLOT_TAKEN", "Another customer has just taken this time.");
    }
    throw err;
  }
}

export async function cancelOwnedBooking(id: number, customerId: number, now = new Date()) {
  const booking = await getOwnedBooking(id, customerId);
  if (!booking) throw notFound("Booking");
  if (booking.status !== "ACTIVE") {
    throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
  }
  if (booking.slot.startAt.getTime() - now.getTime() < CANCELLATION_NOTICE_MS) {
    throw new HttpError(422, "CANCELLATION_CLOSED", "Bookings can be cancelled until 24 hours before the appointment.");
  }

  // Match the slot read for the cutoff too, so a concurrent move cannot be cancelled using stale slot data.
  return getPrisma().$transaction(async (tx) => {
    const changed = await tx.booking.updateMany({
      where: { id, customerId, status: "ACTIVE", slotId: booking.slotId },
      data: { status: "CANCELLED", cancelledBy: "CUSTOMER", cancelledAt: now },
    });
    if (changed.count !== 1) {
      throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
    }
    await addBookingEvent(tx, id, "CANCELLED", "CUSTOMER", { at: now });
    return tx.booking.findUniqueOrThrow({ where: { id }, include: { slot: slotView } });
  });
}

export async function cancelBySpecialist(scheduleId: number, bookingId: number, rawReason: unknown, now = new Date()) {
  const prisma = getPrisma();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
  if (!booking || booking.slot.scheduleId !== scheduleId) throw notFound("Booking");
  if (booking.status !== "ACTIVE") {
    throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
  }
  if (booking.slot.startAt.getTime() <= now.getTime()) {
    throw new HttpError(422, "BOOKING_STARTED", "This booking has already started.");
  }
  const reason = parseCancellationReason(rawReason);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.booking.updateMany({
      where: { id: bookingId, status: "ACTIVE", slotId: booking.slotId },
      data: { status: "CANCELLED", cancelledBy: "STAFF", cancelledAt: now, cancelReason: reason },
    });
    if (changed.count !== 1) {
      throw new HttpError(409, "BOOKING_NOT_ACTIVE", "This booking is no longer active.");
    }
    await addBookingEvent(tx, bookingId, "CANCELLED", "STAFF", { at: now, reason });
    return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  });
}
