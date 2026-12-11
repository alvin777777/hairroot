import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Event = {
  type: string; actor: string | null; at: string; reason: string | null;
  from: { startAt: string; endAt: string } | null; to: { startAt: string; endAt: string } | null;
};

describe("F-14 booking history", () => {
  let scheduleId: number;
  let otherScheduleId: number;
  let c1: string;
  let c2: string;
  let s1: string;
  let s2: string;
  let c1Id: number;

  beforeEach(async () => {
    await resetDb();
    const staff = await createUser("STAFF", "history-s1@example.test", "Dr. History");
    const otherStaff = await createUser("STAFF", "history-s2@example.test", "Dr. Other");
    c1Id = (await createUser("CUSTOMER", "history-c1@example.test", "Customer One")).id;
    await createUser("CUSTOMER", "history-c2@example.test", "Customer Two");
    scheduleId = (await getPrisma().schedule.create({ data: { name: "History clinic", specialistId: staff.id } })).id;
    otherScheduleId = (await getPrisma().schedule.create({ data: { name: "Other clinic", specialistId: otherStaff.id } })).id;
    [c1, c2, s1, s2] = await Promise.all([
      loginAs("history-c1@example.test"), loginAs("history-c2@example.test"),
      loginAs("history-s1@example.test"), loginAs("history-s2@example.test"),
    ]);
  });

  const slotAt = (startAt: Date, schedule = scheduleId) => getPrisma().slot.create({ data: {
    scheduleId: schedule, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000),
  } });
  const inDays = (days: number, hour = 0) => new Date(Date.now() + days * DAY + hour * HOUR);
  const book = (slotId: number, cookie = c1) =>
    api().post("/api/bookings").set("Cookie", cookie).send({ slotId, topic: "History visit" });
  const customerHistory = (id: number | string, cookie = c1) =>
    api().get(`/api/bookings/${id}/history`).set("Cookie", cookie);
  const staffHistory = (id: number | string, cookie = s1, schedule = scheduleId) =>
    api().get(`/api/schedules/${schedule}/bookings/${id}/history`).set("Cookie", cookie);
  const eventCount = () => getPrisma().bookingEvent.count();
  const iso = (date: Date) => date.toISOString();

  it("T-102 every change writes exactly one event with type, actor, times and reason (AC-83)", async () => {
    const a1 = await slotAt(inDays(3));
    const a2 = await slotAt(inDays(4));
    const bookedA = await book(a1.id);
    expect(bookedA.status).toBe(201);
    const a = bookedA.body.booking.id;
    expect((await api().post(`/api/bookings/${a}/reschedule`).set("Cookie", c1).send({ slotId: a2.id })).status).toBe(200);
    expect((await api().post(`/api/bookings/${a}/cancel`).set("Cookie", c1)).status).toBe(200);

    const historyA = await customerHistory(a);
    expect(historyA.status).toBe(200);
    expect(historyA.body.events).toHaveLength(3);
    expect(historyA.body.events[0]).toMatchObject({ type: "CREATED", actor: "CUSTOMER", from: null, to: { startAt: iso(a1.startAt), endAt: iso(a1.endAt) }, reason: null });
    expect(historyA.body.events[1]).toMatchObject({
      type: "RESCHEDULED", actor: "CUSTOMER",
      from: { startAt: iso(a1.startAt), endAt: iso(a1.endAt) }, to: { startAt: iso(a2.startAt), endAt: iso(a2.endAt) },
    });
    expect(historyA.body.events[2]).toMatchObject({ type: "CANCELLED", actor: "CUSTOMER", reason: null });

    const b1 = await slotAt(inDays(5));
    const b = (await book(b1.id)).body.booking.id;
    expect((await api().post(`/api/schedules/${scheduleId}/bookings/${b}/cancel`).set("Cookie", s1).send({ reason: "Doctor unavailable" })).status).toBe(200);
    const historyB = await customerHistory(b);
    expect(historyB.body.events.map((e: Event) => e.type)).toEqual(["CREATED", "CANCELLED"]);
    expect(historyB.body.events[1]).toMatchObject({ actor: "STAFF", reason: "Doctor unavailable" });

    const c1Slot = await slotAt(inDays(6));
    const c = (await book(c1Slot.id)).body.booking.id;
    await getPrisma().slot.update({ where: { id: c1Slot.id }, data: { startAt: new Date(Date.now() - HOUR), endAt: new Date(Date.now() - HOUR / 2) } });
    expect((await api().post(`/api/schedules/${scheduleId}/bookings/${c}/outcome`).set("Cookie", s1).send({ outcome: "COMPLETED" })).status).toBe(200);
    const historyC = await staffHistory(c);
    expect(historyC.body.events.map((e: Event) => [e.type, e.actor])).toEqual([["CREATED", "CUSTOMER"], ["COMPLETED", "STAFF"]]);

    const dSlot = await slotAt(inDays(7));
    const d = (await book(dSlot.id)).body.booking.id;
    await getPrisma().slot.update({ where: { id: dSlot.id }, data: { startAt: new Date(Date.now() - 2 * HOUR), endAt: new Date(Date.now() - 1.5 * HOUR) } });
    expect((await api().post(`/api/schedules/${scheduleId}/bookings/${d}/outcome`).set("Cookie", s1).send({ outcome: "NO_SHOW" })).status).toBe(200);
    expect((await staffHistory(d)).body.events.map((e: Event) => e.type)).toEqual(["CREATED", "NO_SHOW"]);

    expect(await eventCount()).toBe(3 + 2 + 2 + 2);
  });

  it("T-103 rejected changes add no event (AC-84)", async () => {
    const soon = await slotAt(new Date(Date.now() + 2 * HOUR));
    const soonBooking = (await book(soon.id)).body.booking.id;
    const far = await slotAt(inDays(3));
    const farBooking = (await book(far.id)).body.booking.id;
    const taken = await slotAt(inDays(4));
    expect((await book(taken.id, c2)).status).toBe(201);
    const future = await slotAt(inDays(5));
    const futureBooking = (await book(future.id)).body.booking.id;
    const before = await eventCount();

    expect((await api().post(`/api/bookings/${soonBooking}/cancel`).set("Cookie", c1)).status).toBe(422);
    expect((await api().post(`/api/bookings/${farBooking}/reschedule`).set("Cookie", c1).send({ slotId: taken.id })).status).toBe(409);
    expect((await api().post(`/api/schedules/${scheduleId}/bookings/${futureBooking}/outcome`).set("Cookie", s1).send({ outcome: "COMPLETED" })).status).toBe(422);
    expect((await api().post(`/api/schedules/${scheduleId}/bookings/${farBooking}/cancel`).set("Cookie", s1).send({ reason: "no" })).status).toBe(400);
    expect((await book(taken.id)).status).toBe(409);

    expect(await eventCount()).toBe(before);
  });

  it("T-104 a failed event insert rolls back the cancellation (AC-84)", async () => {
    const slot = await slotAt(inDays(3));
    const id = (await book(slot.id)).body.booking.id;
    const prisma = getPrisma();
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION t104_fail_event() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'T-104 forced event failure'; END $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER t104_fail_event BEFORE INSERT ON "BookingEvent" FOR EACH ROW EXECUTE FUNCTION t104_fail_event()`);
    try {
      const res = await api().post(`/api/bookings/${id}/cancel`).set("Cookie", c1);
      expect(res.status).toBe(500);
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS t104_fail_event ON "BookingEvent"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS t104_fail_event()`);
    }
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id } });
    expect(stored.status).toBe("ACTIVE");
    expect(stored.cancelledAt).toBeNull();
    expect((await customerHistory(id)).body.events.map((e: Event) => e.type)).toEqual(["CREATED"]);
  });

  it("T-105 owner and assigned specialist read in order; others are refused; no names or IDs (AC-85)", async () => {
    const slot = await slotAt(inDays(3));
    const id = (await book(slot.id)).body.booking.id;
    await api().post(`/api/bookings/${id}/cancel`).set("Cookie", c1);

    const owner = await customerHistory(id);
    expect(owner.status).toBe(200);
    expect(owner.body.events.map((e: Event) => e.type)).toEqual(["CREATED", "CANCELLED"]);
    expect((await customerHistory(id, c2)).status).toBe(404);
    const assigned = await staffHistory(id);
    expect(assigned.status).toBe(200);
    expect(assigned.body).toEqual(owner.body);
    expect((await staffHistory(id, s2)).status).toBe(403);
    expect((await staffHistory(id, s2, otherScheduleId)).status).toBe(404);
    expect((await api().get(`/api/bookings/${id}/history`)).status).toBe(401);
    expect((await api().get(`/api/schedules/${scheduleId}/bookings/${id}/history`)).status).toBe(401);
    expect((await customerHistory(id, s1)).status).toBe(403);
    expect((await staffHistory(id, c1)).status).toBe(403);
    expect((await customerHistory("abc")).status).toBe(404);
    expect((await staffHistory("abc")).status).toBe(404);
    expect((await customerHistory(999999)).status).toBe(404);

    const body = JSON.stringify(owner.body);
    for (const leaked of ["Customer One", "Dr. History", "customerId", "specialistId", "bookingId", "userId", `"id"`]) {
      expect(body).not.toContain(leaked);
    }
    expect(Object.keys(owner.body.events[0]).sort()).toEqual(["actor", "at", "from", "reason", "to", "type"]);
    expect(c1Id).toBeGreaterThan(0);
  });

  it("T-107 history keeps the original times after the slot is removed (AC-87)", async () => {
    const slot = await slotAt(inDays(3));
    const id = (await book(slot.id)).body.booking.id;
    await api().post(`/api/schedules/${scheduleId}/bookings/${id}/cancel`).set("Cookie", s1).send({ reason: "Clinic closed" });
    expect((await api().delete(`/api/schedules/${scheduleId}/slots/${slot.id}`).set("Cookie", s1)).status).toBe(204);
    await getPrisma().slot.update({ where: { id: slot.id }, data: { startAt: inDays(9), endAt: inDays(9, 1) } });

    const res = await customerHistory(id);
    expect(res.status).toBe(200);
    expect(res.body.events[0].to).toEqual({ startAt: iso(slot.startAt), endAt: iso(slot.endAt) });
    expect(res.body.events[1]).toMatchObject({ type: "CANCELLED", actor: "STAFF", reason: "Clinic closed" });
  });
});
