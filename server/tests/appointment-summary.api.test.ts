import type { BookingStatus } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

// Fixed Bangkok dates in December 2031: counts do not depend on "now", so rows are inserted directly.
const at = (day: number, hour = 10) => new Date(`2031-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00+07:00`);

describe("F-15 appointment summary", () => {
  let scheduleId: number;
  let otherScheduleId: number;
  let customerId: number;
  let s1: string;
  let s2: string;
  let c1: string;

  beforeEach(async () => {
    await resetDb();
    const staff = await createUser("STAFF", "summary-s1@example.test");
    const otherStaff = await createUser("STAFF", "summary-s2@example.test");
    customerId = (await createUser("CUSTOMER", "summary-c1@example.test")).id;
    scheduleId = (await getPrisma().schedule.create({ data: { name: "Summary clinic", specialistId: staff.id } })).id;
    otherScheduleId = (await getPrisma().schedule.create({ data: { name: "Other clinic", specialistId: otherStaff.id } })).id;
    [s1, s2, c1] = await Promise.all([loginAs("summary-s1@example.test"), loginAs("summary-s2@example.test"), loginAs("summary-c1@example.test")]);
  });

  async function slot(startAt: Date, options: { schedule?: number; removed?: boolean; status?: BookingStatus } = {}) {
    const row = await getPrisma().slot.create({ data: {
      scheduleId: options.schedule ?? scheduleId, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000),
      removedAt: options.removed ? new Date() : null,
    } });
    if (options.status) {
      await getPrisma().booking.create({ data: {
        slotId: row.id, customerId, topic: "Summary visit", status: options.status,
        ...(options.status === "CANCELLED" ? { cancelledBy: "CUSTOMER", cancelledAt: new Date() } : {}),
      } });
    }
    return row;
  }
  const summary = (query = "", cookie = s1, schedule: number | string = scheduleId) =>
    api().get(`/api/schedules/${schedule}/summary${query}`).set("Cookie", cookie);

  async function knownSchedule() {
    // Days 10–12 hold the first half of the live slots; days 13–15 the second.
    await slot(at(10), { status: "ACTIVE" });
    await slot(at(11), { status: "COMPLETED" });
    await slot(at(12), { status: "CANCELLED" });
    await slot(at(13), { status: "ACTIVE" });
    await slot(at(14), { status: "NO_SHOW" });
    await slot(at(15));
    await slot(at(11, 14), { removed: true, status: "CANCELLED" });
    // S2's schedule, which must never be counted.
    await slot(at(10, 12), { schedule: otherScheduleId, status: "ACTIVE" });
    await slot(at(11, 12), { schedule: otherScheduleId, status: "COMPLETED" });
    await slot(at(12, 12), { schedule: otherScheduleId });
  }

  it("T-110 every figure matches its definition, with and without a range (AC-89, AC-90, AC-92)", async () => {
    await knownSchedule();
    const all = await summary();
    expect(all.status).toBe(200);
    expect(all.body.summary).toEqual({
      scheduleId, from: null, to: null,
      slots: 6, booked: 2, cancelled: 2, completed: 1, noShow: 1, utilisation: 0.667,
    });
    const half = await summary("?from=2031-12-10&to=2031-12-12");
    expect(half.body.summary).toEqual({
      scheduleId, from: "2031-12-10", to: "2031-12-12",
      slots: 3, booked: 1, cancelled: 2, completed: 1, noShow: 0, utilisation: 0.667,
    });
    const fromOnly = await summary("?from=2031-12-13");
    expect(fromOnly.body.summary).toMatchObject({ from: "2031-12-13", to: null, slots: 3, booked: 1, cancelled: 0, completed: 0, noShow: 1, utilisation: 0.667 });
    const other = await summary("", s2, otherScheduleId);
    expect(other.body.summary).toMatchObject({ slots: 3, booked: 1, completed: 1, cancelled: 0, noShow: 0, utilisation: 0.667 });
  });

  it("T-111 a moved booking counts once, on its current slot only (AC-90)", async () => {
    const inside = await slot(new Date(Date.now() + 3 * 86_400_000));
    const outside = await slot(new Date(Date.now() + 40 * 86_400_000));
    const booked = await api().post("/api/bookings").set("Cookie", c1).send({ slotId: inside.id, topic: "Move me" });
    expect(booked.status).toBe(201);
    expect((await api().post(`/api/bookings/${booked.body.booking.id}/reschedule`).set("Cookie", c1).send({ slotId: outside.id })).status).toBe(200);
    const day = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

    const insideRange = await summary(`?from=${day(inside.startAt)}&to=${day(inside.startAt)}`);
    expect(insideRange.body.summary).toMatchObject({ slots: 1, booked: 0, cancelled: 0, utilisation: 0 });
    const outsideRange = await summary(`?from=${day(outside.startAt)}&to=${day(outside.startAt)}`);
    expect(outsideRange.body.summary).toMatchObject({ slots: 1, booked: 1, utilisation: 1 });
    expect((await summary()).body.summary).toMatchObject({ slots: 2, booked: 1, cancelled: 0 });
  });

  it("T-112 a range with no slots gives zero counts and null utilisation (AC-91)", async () => {
    await knownSchedule();
    const res = await summary("?from=2031-11-01&to=2031-11-30");
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      scheduleId, from: "2031-11-01", to: "2031-11-30",
      slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null,
    });
  });

  it("T-113 only the assigned specialist can read it; bad input is rejected (AC-92)", async () => {
    await knownSchedule();
    expect((await summary("", s2)).status).toBe(403);
    expect((await summary("", c1)).status).toBe(403);
    expect((await api().get(`/api/schedules/${scheduleId}/summary`)).status).toBe(401);
    expect((await summary("", s1, "abc")).status).toBe(404);
    expect((await summary("", s1, 999999)).status).toBe(404);
    const reversed = await summary("?from=2031-12-12&to=2031-12-10");
    expect(reversed.status).toBe(400);
    expect(reversed.body.code).toBe("VALIDATION_ERROR");
    expect((await summary("?from=2031-02-30")).status).toBe(400);
  });
});
