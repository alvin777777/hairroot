import { Prisma } from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { HttpError, notFound, validation } from "./httpError.js";

export const MIN_SLOT_MINUTES = 30;
export const MAX_SLOT_MINUTES = 120;

// BR-03. A pure function so its boundaries can be unit tested.
export function validateSlotRule(startAt: Date, endAt: Date, now: Date): "PAST" | "DURATION" | null {
  if (startAt.getTime() <= now.getTime()) return "PAST";
  const minutes = (endAt.getTime() - startAt.getTime()) / 60_000;
  if (minutes < MIN_SLOT_MINUTES || minutes > MAX_SLOT_MINUTES) return "DURATION";
  return null;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseSlotTimes(body: { startAt?: unknown; endAt?: unknown } | undefined) {
  const startAt = parseDate(body?.startAt);
  const endAt = parseDate(body?.endAt);
  const fields: Record<string, string> = {};
  if (!startAt) fields.startAt = "Enter a valid start time.";
  if (!endAt) fields.endAt = "Enter a valid end time.";
  if (!startAt || !endAt) throw validation(fields);
  return { startAt, endAt };
}

const overlapError = () => new HttpError(409, "SLOT_OVERLAP", "This time overlaps another slot on the schedule.");

function isOverlapViolation(err: unknown): boolean {
  return err instanceof Error && (err.message.includes("slot_no_overlap") || err.message.includes("23P01"));
}

export async function createSlot(scheduleId: number, startAt: Date, endAt: Date, now = new Date()) {
  const failure = validateSlotRule(startAt, endAt, now);
  if (failure === "PAST") throw new HttpError(422, "SLOT_IN_PAST", "A slot must start in the future.");
  if (failure === "DURATION") {
    throw validation({ endAt: `A slot must last ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.` });
  }

  const prisma = getPrisma();
  // This check gives the normal case a clear answer. The exclusion constraint decides competing requests.
  const clash = await prisma.slot.findFirst({
    where: { scheduleId, removedAt: null, startAt: { lt: endAt }, endAt: { gt: startAt } },
    select: { id: true },
  });
  if (clash) throw overlapError();

  try {
    return await prisma.slot.create({ data: { scheduleId, startAt, endAt } });
  } catch (err) {
    if (isOverlapViolation(err)) throw overlapError();
    throw err;
  }
}

export function parseSeriesInput(body: { startAt?: unknown; endAt?: unknown; weeks?: unknown } | undefined) {
  const { startAt, endAt } = parseSlotTimes(body);
  const weeks = body?.weeks;
  const fields: Record<string, string> = {};
  if (typeof weeks !== "number" || !Number.isInteger(weeks) || weeks < 2 || weeks > 12) {
    fields.weeks = "Choose 2 to 12 weeks.";
  }
  const minutes = (endAt.getTime() - startAt.getTime()) / 60_000;
  if (minutes < MIN_SLOT_MINUTES || minutes > MAX_SLOT_MINUTES) {
    fields.endAt = `A slot must last ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.`;
  }
  if (Object.keys(fields).length > 0) throw validation(fields);
  return { startAt, endAt, weeks: weeks as number };
}

export async function createWeeklySeries(scheduleId: number, startAt: Date, endAt: Date, weeks: number) {
  const created: { id: number; startAt: Date; endAt: Date }[] = [];
  const skipped: { startAt: Date; endAt: Date; code: "SLOT_IN_PAST" | "SLOT_OVERLAP" }[] = [];
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  for (let week = 0; week < weeks; week++) {
    const occurrenceStart = new Date(startAt.getTime() + week * weekMs);
    const occurrenceEnd = new Date(endAt.getTime() + week * weekMs);
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const slot = await createSlot(scheduleId, occurrenceStart, occurrenceEnd);
        created.push({ id: slot.id, startAt: slot.startAt, endAt: slot.endAt });
        break;
      } catch (err) {
        if (err instanceof HttpError && (err.code === "SLOT_IN_PAST" || err.code === "SLOT_OVERLAP")) {
          skipped.push({ startAt: occurrenceStart, endAt: occurrenceEnd, code: err.code });
          break;
        }
        // Two series can each insert a different week first, then deadlock on the other's
        // exclusion check. PostgreSQL aborts one statement; retry that occurrence alone.
        if (err instanceof Error && (err.message.includes("40P01") || err.message.includes("deadlock detected")) && attempt < 7) {
          await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 10));
          continue;
        }
        throw err;
      }
    }
  }
  return { created, skipped };
}

async function withLockedSlot<T>(
  scheduleId: number,
  slotId: number,
  change: (tx: Prisma.TransactionClient, slot: {
    id: number;
    startAt: Date;
    bookings: { status: "ACTIVE" | "CANCELLED" | "COMPLETED" | "NO_SHOW" }[];
  }) => Promise<T>,
) {
  return getPrisma().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Slot" WHERE id = ${slotId} FOR UPDATE`;
    const slot = await tx.slot.findFirst({
      where: { id: slotId, scheduleId, removedAt: null },
      select: { id: true, startAt: true, bookings: { select: { status: true } } },
    });
    if (!slot) throw notFound("Slot");
    if (slot.startAt.getTime() <= Date.now()) {
      throw new HttpError(422, "SLOT_STARTED", "This time has already started and cannot be changed.");
    }
    if (slot.bookings.some((booking) => booking.status === "ACTIVE")) {
      throw new HttpError(409, "SLOT_BOOKED", "This time is booked. Cancel the booking first.");
    }
    return change(tx, slot);
  });
}

export async function editSlot(scheduleId: number, slotId: number, body: { startAt?: unknown; endAt?: unknown } | undefined) {
  try {
    return await withLockedSlot(scheduleId, slotId, async (tx, slot) => {
      if (slot.bookings.length > 0) {
        throw new HttpError(409, "SLOT_HAS_HISTORY", "Remove this time and add a new one instead.");
      }
      const { startAt, endAt } = parseSlotTimes(body);
      const failure = validateSlotRule(startAt, endAt, new Date());
      if (failure === "PAST") throw new HttpError(422, "SLOT_IN_PAST", "A slot must start in the future.");
      if (failure === "DURATION") {
        throw validation({ endAt: `A slot must last ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.` });
      }
      const clash = await tx.slot.findFirst({
        where: { scheduleId, id: { not: slotId }, removedAt: null, startAt: { lt: endAt }, endAt: { gt: startAt } },
        select: { id: true },
      });
      if (clash) throw overlapError();
      return tx.slot.update({ where: { id: slotId }, data: { startAt, endAt } });
    });
  } catch (err) {
    if (isOverlapViolation(err)) throw overlapError();
    throw err;
  }
}

export async function removeSlot(scheduleId: number, slotId: number) {
  await withLockedSlot(scheduleId, slotId, async (tx) => {
    await tx.slot.update({ where: { id: slotId }, data: { removedAt: new Date() } });
  });
}
