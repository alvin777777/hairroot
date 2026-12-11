import { Router } from "express";
import { asCustomer, currentUser } from "../middleware/auth.js";
import { cancelOwnedBooking, createBooking, getOwnedBooking, listAvailableSlots, listBookings, parseBookingInput, parseRescheduleInput, rescheduleOwnedBooking } from "../services/bookings.js";
import { notFound } from "../services/httpError.js";
import { parseDateFilter, parseSpecialistId } from "../services/filters.js";
import { getPrisma } from "../prisma.js";
import { listBookingEvents } from "../services/history.js";

export const slotsRouter = Router();
export const bookingsRouter = Router();
export const specialistsRouter = Router();

type SlotRow = Awaited<ReturnType<typeof listAvailableSlots>>[number];

export function serializeSlot(slot: SlotRow) {
  return {
    id: slot.id,
    startAt: slot.startAt,
    endAt: slot.endAt,
    scheduleName: slot.schedule.name,
    specialistName: slot.schedule.specialist.name,
    specialistId: slot.schedule.specialist.id,
  };
}

type BookingRow = Awaited<ReturnType<typeof createBooking>>;

function serializeBooking(booking: BookingRow) {
  return {
    id: booking.id,
    status: booking.status,
    topic: booking.topic,
    createdAt: booking.createdAt,
    cancelledBy: booking.cancelledBy,
    cancelReason: booking.cancelReason,
    outcomeAt: booking.outcomeAt,
    slot: serializeSlot(booking.slot),
  };
}

slotsRouter.get("/available", ...asCustomer, async (req, res, next) => {
  try {
    const filters = { ...parseDateFilter(req.query), specialistId: parseSpecialistId(req.query.specialistId) };
    res.json({ slots: (await listAvailableSlots(filters)).map(serializeSlot) });
  } catch (err) {
    next(err);
  }
});

specialistsRouter.get("/", ...asCustomer, async (_req, res, next) => {
  try {
    const specialists = await getPrisma().user.findMany({
      where: { role: "STAFF", schedules: { some: {} } },
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
    res.json({ specialists });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/", ...asCustomer, async (req, res, next) => {
  try {
    // BR-07: the owner always comes from the session, whatever the body contains.
    const { slotId, topic } = parseBookingInput(req.body);
    const booking = await createBooking(currentUser(req).id, slotId, topic);
    res.status(201).json({ booking: serializeBooking(booking) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get("/mine", ...asCustomer, async (req, res, next) => {
  try {
    res.json({ bookings: (await listBookings(currentUser(req).id)).map(serializeBooking) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/:id/cancel", ...asCustomer, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw notFound("Booking");
    const booking = await cancelOwnedBooking(id, currentUser(req).id);
    res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/:id/reschedule", ...asCustomer, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) throw notFound("Booking");
    const slotId = parseRescheduleInput(req.body);
    const booking = await rescheduleOwnedBooking(id, currentUser(req).id, slotId);
    res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    next(err);
  }
});

// F-14 (AC-85): only the owner; another customer's booking is a 404 (BR-06).
bookingsRouter.get("/:id/history", ...asCustomer, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const booking = Number.isSafeInteger(id) && id > 0 && id <= 2_147_483_647 ? await getOwnedBooking(id, currentUser(req).id) : null;
    if (!booking) throw notFound("Booking");
    res.json({ events: await listBookingEvents(booking.id) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get("/:id", ...asCustomer, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const booking = Number.isInteger(id) && id > 0 ? await getOwnedBooking(id, currentUser(req).id) : null;
    if (!booking) throw notFound("Booking");
    res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    next(err);
  }
});
