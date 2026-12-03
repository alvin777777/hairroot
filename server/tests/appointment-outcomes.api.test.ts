import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const HOUR = 3_600_000;

describe("F-13 appointment outcomes", () => {
  let firstSchedule: number;
  let secondSchedule: number;
  let staff: string;
  let otherStaff: string;
  let customer: string;
  let customerId: number;

  beforeEach(async () => {
    await resetDb();
    const s1 = await createUser("STAFF", "outcome-staff@example.test");
    await createUser("STAFF", "outcome-other@example.test");
    const c1 = await createUser("CUSTOMER", "outcome-customer@example.test");
    customerId = c1.id;
    firstSchedule = (await getPrisma().schedule.create({ data: { name: "First clinic", specialistId: s1.id } })).id;
    secondSchedule = (await getPrisma().schedule.create({ data: { name: "Second clinic", specialistId: s1.id } })).id;
    staff = await loginAs("outcome-staff@example.test");
    otherStaff = await loginAs("outcome-other@example.test");
    customer = await loginAs("outcome-customer@example.test");
  });

  async function bookAt(startAt: Date, scheduleId = firstSchedule) {
    const slot = await getPrisma().slot.create({ data: {
      scheduleId, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000),
    } });
    const booking = await getPrisma().booking.create({ data: { slotId: slot.id, customerId, topic: "Outcome visit" } });
    return { booking, slot };
  }
  const record = (id: number | string, outcome: unknown, cookie = staff, schedule = firstSchedule) =>
    api().post(`/api/schedules/${schedule}/bookings/${id}/outcome`).set("Cookie", cookie).send({ outcome });

  it("T-86 stores both final outcomes and shows them to staff and the customer", async () => {
    const completed = await bookAt(new Date(Date.now() - 3 * HOUR));
    const noShow = await bookAt(new Date(Date.now() - HOUR));
    for (const [row, status] of [[completed, "COMPLETED"], [noShow, "NO_SHOW"]] as const) {
      const result = await record(row.booking.id, status);
      expect(result.status).toBe(200);
      expect(result.body.booking).toMatchObject({ id: row.booking.id, slotId: row.slot.id, status });
      expect(new Date(result.body.booking.outcomeAt).getTime()).toBeGreaterThan(0);
      const stored = await getPrisma().booking.findUniqueOrThrow({ where: { id: row.booking.id } });
      expect(stored.status).toBe(status);
      expect(stored.outcomeAt?.getTime()).toBeGreaterThan(0);
      const detail = await api().get(`/api/bookings/${row.booking.id}`).set("Cookie", customer);
      expect(detail.body.booking).toMatchObject({ status, outcomeAt: result.body.booking.outcomeAt });
    }
    const list = await api().get("/api/bookings/mine").set("Cookie", customer);
    expect(list.body.bookings.map((b: { status: string }) => b.status).sort()).toEqual(["COMPLETED", "NO_SHOW"]);
    const schedule = await api().get(`/api/schedules/${firstSchedule}/slots`).set("Cookie", staff);
    expect(schedule.body.slots.map((s: { booking: { status: string } }) => s.booking.status).sort()).toEqual(["COMPLETED", "NO_SHOW"]);
  });

  it("T-87 rejects future bookings but accepts a slot starting exactly at injected now", async () => {
    const future = await bookAt(new Date(Date.now() + HOUR));
    const rejected = await record(future.booking.id, "COMPLETED");
    expect([rejected.status, rejected.body.code]).toEqual([422, "BOOKING_NOT_STARTED"]);
    expect((await getPrisma().booking.findUniqueOrThrow({ where: { id: future.booking.id } })).status).toBe("ACTIVE");

    const fixedNow = new Date(Date.now() - 2 * HOUR);
    const exact = await bookAt(fixedNow);
    const { recordOutcome } = await import("../src/services/outcomes.js");
    const stored = await recordOutcome(firstSchedule, exact.booking.id, "COMPLETED", fixedNow);
    expect(stored.status).toBe("COMPLETED");
    expect(stored.outcomeAt?.getTime()).toBe(fixedNow.getTime());
  });

  it("T-88 keeps cancelled and already completed bookings unchanged", async () => {
    const cancelled = await bookAt(new Date(Date.now() - HOUR));
    await getPrisma().booking.update({ where: { id: cancelled.booking.id }, data: { status: "CANCELLED" } });
    const first = await record(cancelled.booking.id, "NO_SHOW");
    expect([first.status, first.body.code]).toEqual([409, "BOOKING_NOT_ACTIVE"]);
    const completed = await bookAt(new Date(Date.now() - 2 * HOUR));
    expect((await record(completed.booking.id, "COMPLETED")).status).toBe(200);
    const repeat = await record(completed.booking.id, "NO_SHOW");
    expect([repeat.status, repeat.body.code]).toEqual([409, "BOOKING_NOT_ACTIVE"]);
    expect((await getPrisma().booking.findUniqueOrThrow({ where: { id: completed.booking.id } })).status).toBe("COMPLETED");
  });

  it("T-89 enforces role, ownership, IDs and outcome validation", async () => {
    const { booking } = await bookAt(new Date(Date.now() - HOUR));
    const path = `/api/schedules/${firstSchedule}/bookings/${booking.id}/outcome`;
    expect((await api().post(path).send({ outcome: "COMPLETED" })).status).toBe(401);
    expect((await record(booking.id, "COMPLETED", customer)).status).toBe(403);
    expect((await record(booking.id, "COMPLETED", otherStaff)).status).toBe(403);
    expect((await record(booking.id, "COMPLETED", staff, secondSchedule)).status).toBe(404);
    expect((await record("abc", "COMPLETED")).status).toBe(404);
    for (const invalid of [undefined, "DONE", "completed"]) {
      const result = await record(booking.id, invalid);
      expect([result.status, result.body.code]).toEqual([400, "VALIDATION_ERROR"]);
      expect(result.body.fields?.outcome).toBeTruthy();
    }
    expect((await getPrisma().booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe("ACTIVE");
  });

  it("T-90 lets exactly one of two competing outcomes win in ten rounds", async () => {
    for (let round = 0; round < 10; round++) {
      const { booking } = await bookAt(new Date(Date.now() - (round + 1) * HOUR));
      const results = await Promise.all([record(booking.id, "COMPLETED"), record(booking.id, "NO_SHOW")]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const winner = results.find((r) => r.status === 200)!;
      expect((await getPrisma().booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(winner.body.booking.status);
    }
  }, 120_000);

  it("T-91 excludes outcomes from the public pulse and keeps started slots uneditable", async () => {
    const started = await bookAt(new Date(Date.now() - HOUR));
    expect((await record(started.booking.id, "COMPLETED")).status).toBe(200);
    const edit = await api().patch(`/api/schedules/${firstSchedule}/slots/${started.slot.id}`).set("Cookie", staff)
      .send({ startAt: new Date(Date.now() + HOUR).toISOString(), endAt: new Date(Date.now() + 2 * HOUR).toISOString() });
    expect([edit.status, edit.body.code]).toEqual([422, "SLOT_STARTED"]);
    const future = await bookAt(new Date(Date.now() + 2 * HOUR));
    await getPrisma().booking.update({ where: { id: future.booking.id }, data: { status: "NO_SHOW" } });
    const popularity = await api().get("/api/public/popularity");
    expect(popularity.status).toBe(200);
    expect(popularity.body.totalBookings).toBe(0);
  });
});
