import { Router } from "express";
import { asStaff, currentUser } from "../middleware/auth.js";
import { getPrisma } from "../prisma.js";
import { forbidden, notFound } from "../services/httpError.js";
import { cancelBySpecialist } from "../services/bookings.js";
import { recordOutcome } from "../services/outcomes.js";
import { createSlot, createWeeklySeries, editSlot, parseSeriesInput, parseSlotTimes, removeSlot } from "../services/slots.js";
import { listScheduleBookings } from "../services/bookings.js";
import { listBookingEvents } from "../services/history.js";
import { scheduleSummary } from "../services/summary.js";
import { parseBookingFilterStatus, parseDateFilter } from "../services/filters.js";

export const schedulesRouter = Router();

// BR-05: a specialist can act only on a schedule assigned to them.
async function assignedSchedule(rawId: string, specialistId: number) {
  const id = Number(rawId);
  const schedule = Number.isInteger(id) && id > 0 ? await getPrisma().schedule.findUnique({ where: { id } }) : null;
  if (!schedule) throw notFound("Schedule");
  if (schedule.specialistId !== specialistId) throw forbidden();
  return schedule;
}

function parseSlotId(rawId: string) {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) throw notFound("Slot");
  return id;
}

function parseBookingId(rawId: string) {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) throw notFound("Booking");
  return id;
}

schedulesRouter.get("/mine", ...asStaff, async (req, res, next) => {
  try {
    const schedules = await getPrisma().schedule.findMany({
      where: { specialistId: currentUser(req).id },
      select: { id: true, name: true },
      orderBy: { id: "asc" },
    });
    res.json({ schedules });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.patch("/:id/slots/:slotId", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const slot = await editSlot(schedule.id, parseSlotId(req.params.slotId), req.body);
    res.json({ slot: { id: slot.id, scheduleId: slot.scheduleId, startAt: slot.startAt, endAt: slot.endAt } });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.delete("/:id/slots/:slotId", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    await removeSlot(schedule.id, parseSlotId(req.params.slotId));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

schedulesRouter.post("/:id/bookings/:bookingId/cancel", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const bookingId = parseBookingId(req.params.bookingId);
    const booking = await cancelBySpecialist(schedule.id, bookingId, req.body?.reason);
    res.json({ booking: {
      id: booking.id, status: booking.status, slotId: booking.slotId,
      cancelledBy: booking.cancelledBy, cancelledAt: booking.cancelledAt, cancelReason: booking.cancelReason,
    } });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.post("/:id/bookings/:bookingId/outcome", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const booking = await recordOutcome(schedule.id, parseBookingId(req.params.bookingId), req.body?.outcome);
    res.json({ booking: { id: booking.id, status: booking.status, slotId: booking.slotId, outcomeAt: booking.outcomeAt } });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.post("/:id/slots/series", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const { startAt, endAt, weeks } = parseSeriesInput(req.body);
    res.json(await createWeeklySeries(schedule.id, startAt, endAt, weeks));
  } catch (err) {
    next(err);
  }
});

schedulesRouter.post("/:id/slots", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const { startAt, endAt } = parseSlotTimes(req.body);
    const slot = await createSlot(schedule.id, startAt, endAt);
    res.status(201).json({ slot: { id: slot.id, scheduleId: slot.scheduleId, startAt: slot.startAt, endAt: slot.endAt } });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.get("/:id/slots", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const slots = await getPrisma().slot.findMany({
      where: { scheduleId: schedule.id, removedAt: null },
      orderBy: { startAt: "asc" },
      include: { bookings: { where: { status: { in: ["ACTIVE", "COMPLETED", "NO_SHOW"] } }, include: { customer: true } } },
    });
    res.json({
      slots: slots.map((slot) => {
        const booking = slot.bookings[0];
        return {
          id: slot.id,
          startAt: slot.startAt,
          endAt: slot.endAt,
          booking: booking
            ? { id: booking.id, status: booking.status, topic: booking.topic, customer: { id: booking.customer.id, name: booking.customer.name } }
            : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.get("/:id/bookings", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const filters = { ...parseDateFilter(req.query), status: parseBookingFilterStatus(req.query.status) };
    const bookings = await listScheduleBookings(schedule.id, filters);
    res.json({ bookings: bookings.map((booking) => ({
      id: booking.id,
      status: booking.status,
      topic: booking.topic,
      customer: booking.customer,
      slot: { id: booking.slot.id, startAt: booking.slot.startAt, endAt: booking.slot.endAt },
      cancelledBy: booking.cancelledBy,
      cancelReason: booking.cancelReason,
      outcomeAt: booking.outcomeAt,
    })) });
  } catch (err) {
    next(err);
  }
});

// F-14 (AC-85): the specialist assigned to the schedule that holds the booking's current slot.
schedulesRouter.get("/:id/bookings/:bookingId/history", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const bookingId = parseBookingId(req.params.bookingId);
    const booking = await getPrisma().booking.findUnique({ where: { id: bookingId }, select: { id: true, slot: { select: { scheduleId: true } } } });
    if (!booking || booking.slot.scheduleId !== schedule.id) throw notFound("Booking");
    res.json({ events: await listBookingEvents(booking.id) });
  } catch (err) {
    next(err);
  }
});

// F-15 (BR-15): only the specialist assigned to this schedule; no cross-schedule totals.
schedulesRouter.get("/:id/summary", ...asStaff, async (req, res, next) => {
  try {
    const schedule = await assignedSchedule(req.params.id, currentUser(req).id);
    const filters = parseDateFilter(req.query);
    const echo = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);
    res.json({ summary: {
      scheduleId: schedule.id, from: filters.from ? echo(req.query.from) : null, to: filters.toExclusive ? echo(req.query.to) : null,
      ...(await scheduleSummary(schedule.id, filters)),
    } });
  } catch (err) {
    next(err);
  }
});
