import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("F-09 specialist slot maintenance", () => {
  let scheduleId: number;
  let otherScheduleId: number;
  let staff: string;
  let otherStaff: string;
  let customer: string;
  let base: number;

  beforeEach(async () => {
    await resetDb();
    const first = await createUser("STAFF", "maintenance-staff@example.test");
    const second = await createUser("STAFF", "maintenance-other@example.test");
    await createUser("CUSTOMER", "maintenance-customer@example.test");
    scheduleId = (await getPrisma().schedule.create({ data: { name: "Consultation", specialistId: first.id } })).id;
    otherScheduleId = (await getPrisma().schedule.create({ data: { name: "Other", specialistId: second.id } })).id;
    staff = await loginAs("maintenance-staff@example.test");
    otherStaff = await loginAs("maintenance-other@example.test");
    customer = await loginAs("maintenance-customer@example.test");
    base = Date.now() + 72 * HOUR;
  });

  const at = (minute: number, startBase = base) => new Date(startBase + minute * MINUTE);
  async function slot(minute: number, duration = 30, schedule = scheduleId, startBase = base) {
    return getPrisma().slot.create({ data: {
      scheduleId: schedule, startAt: at(minute, startBase), endAt: at(minute + duration, startBase),
    } });
  }
  const times = (start: Date, end: Date) => ({ startAt: start.toISOString(), endAt: end.toISOString() });
  const patch = (id: number | string, body: Record<string, unknown>, cookie = staff, schedule = scheduleId) =>
    api().patch(`/api/schedules/${schedule}/slots/${id}`).set("Cookie", cookie).send(body);
  const remove = (id: number | string, cookie = staff, schedule = scheduleId) =>
    api().delete(`/api/schedules/${schedule}/slots/${id}`).set("Cookie", cookie);
  const book = (slotId: number) => api().post("/api/bookings").set("Cookie", customer).send({ slotId, topic: "Slot maintenance" });
  const move = (id: number, slotId: number) => api().post(`/api/bookings/${id}/reschedule`).set("Cookie", customer).send({ slotId });

  it("T-62 edits one future free slot and changes the available time without changing its ID", async () => {
    const original = await slot(0);
    const changed = times(at(120), at(165));
    const result = await patch(original.id, changed);
    expect(result.status).toBe(200);
    expect(result.body.slot).toMatchObject({ id: original.id, scheduleId, ...changed });
    const available = await api().get("/api/slots/available").set("Cookie", customer);
    expect(available.body.slots.find((item: { id: number }) => item.id === original.id)).toMatchObject(changed);
    expect((await getPrisma().slot.findUniqueOrThrow({ where: { id: original.id } })).startAt.toISOString()).toBe(changed.startAt);
  });

  it("T-63 rejects invalid edits but accepts adjacent and self-overlapping edits", async () => {
    const original = await slot(0);
    await slot(120);
    for (const [body, status, code] of [
      [times(new Date(Date.now() - HOUR), new Date(Date.now() - 30 * MINUTE)), 422, "SLOT_IN_PAST"],
      [times(at(60), at(89)), 400, "VALIDATION_ERROR"],
      [times(at(60), at(181)), 400, "VALIDATION_ERROR"],
      [times(at(130), at(160)), 409, "SLOT_OVERLAP"],
    ] as const) {
      const result = await patch(original.id, body);
      expect([result.status, result.body.code]).toEqual([status, code]);
      expect((await getPrisma().slot.findUniqueOrThrow({ where: { id: original.id } })).startAt.getTime()).toBe(original.startAt.getTime());
    }
    expect((await patch(original.id, times(at(10), at(40)))).status).toBe(200);
    expect((await patch(original.id, times(at(90), at(120)))).status).toBe(200);
  });

  it("T-64 soft-removes a free slot, hides it, and allows replacement at the same time", async () => {
    const target = await slot(0);
    const current = await slot(240);
    const bookingId = (await book(current.id)).body.booking.id as number;
    expect((await remove(target.id)).status).toBe(204);
    const schedule = await api().get(`/api/schedules/${scheduleId}/slots`).set("Cookie", staff);
    expect(schedule.body.slots.map((item: { id: number }) => item.id)).not.toContain(target.id);
    const available = await api().get("/api/slots/available").set("Cookie", customer);
    expect(available.body.slots.map((item: { id: number }) => item.id)).not.toContain(target.id);
    expect((await book(target.id)).status).toBe(404);
    expect((await move(bookingId, target.id)).status).toBe(404);
    const replacement = await api().post(`/api/schedules/${scheduleId}/slots`).set("Cookie", staff)
      .send(times(target.startAt, target.endAt));
    expect(replacement.status).toBe(201);
    expect(replacement.body.slot.id).not.toBe(target.id);
  });

  it("T-65 preserves active and cancelled booking rules and rejects started slots", async () => {
    const activeSlot = await slot(0);
    const active = await book(activeSlot.id);
    expect(active.status).toBe(201);
    for (const result of [await patch(activeSlot.id, times(at(30), at(60))), await remove(activeSlot.id)]) {
      expect([result.status, result.body.code]).toEqual([409, "SLOT_BOOKED"]);
    }

    const historical = await slot(120);
    const cancelled = await book(historical.id);
    expect(cancelled.status).toBe(201);
    const cancelledId = cancelled.body.booking.id as number;
    expect((await api().post(`/api/bookings/${cancelledId}/cancel`).set("Cookie", customer).send({})).status).toBe(200);
    const edit = await patch(historical.id, times(at(180), at(210)));
    expect([edit.status, edit.body.code]).toEqual([409, "SLOT_HAS_HISTORY"]);
    expect((await remove(historical.id)).status).toBe(204);
    const detail = await api().get(`/api/bookings/${cancelledId}`).set("Cookie", customer);
    expect(detail.status).toBe(200);
    expect(detail.body.booking.slot.startAt).toBe(historical.startAt.toISOString());

    const started = await slot(0, 30, scheduleId, Date.now() - HOUR);
    for (const result of [await patch(started.id, times(at(300), at(330))), await remove(started.id)]) {
      expect([result.status, result.body.code]).toEqual([422, "SLOT_STARTED"]);
    }
  });

  it("T-66 enforces role, assignment, schedule/slot pairing and removed-slot concealment", async () => {
    const target = await slot(0);
    const foreign = await slot(0, 30, otherScheduleId);
    const body = times(at(60), at(90));
    for (const [request, status] of [
      [api().patch(`/api/schedules/${scheduleId}/slots/${target.id}`).send(body), 401],
      [api().delete(`/api/schedules/${scheduleId}/slots/${target.id}`), 401],
      [patch(target.id, body, customer), 403], [remove(target.id, customer), 403],
      [patch(target.id, body, otherStaff), 403], [remove(target.id, otherStaff), 403],
      [patch(foreign.id, body), 404], [remove(foreign.id), 404],
      [patch("abc", body), 404], [remove("abc"), 404],
    ] as const) expect((await request).status).toBe(status);
    expect((await getPrisma().slot.findUniqueOrThrow({ where: { id: target.id } })).startAt.getTime()).toBe(target.startAt.getTime());
    expect((await remove(target.id)).status).toBe(204);
    expect((await patch(target.id, body)).status).toBe(404);
    expect((await remove(target.id)).status).toBe(404);
  });

  it("T-67 serializes book/remove, book/edit and move/remove races across ten fresh windows", async () => {
    for (let round = 0; round < 10; round++) {
      const day = base + round * 4 * DAY;
      const x = await slot(0, 30, scheduleId, day);
      const [bookingA, removalA] = await Promise.all([book(x.id), remove(x.id)]);
      expect([[201, 409], [404, 204]]).toContainEqual([bookingA.status, removalA.status]);

      const y = await slot(0, 30, scheduleId, day + DAY);
      const editedTimes = times(new Date(y.startAt.getTime() + HOUR), new Date(y.endAt.getTime() + HOUR));
      const [bookingB, editB] = await Promise.all([book(y.id), patch(y.id, editedTimes)]);
      expect([[201, 409], [201, 200]]).toContainEqual([bookingB.status, editB.status]);
      if (editB.status === 200) {
        expect(bookingB.body.booking.slot.startAt).toBe(editedTimes.startAt);
      }

      const current = await slot(0, 30, scheduleId, day + 2 * DAY);
      const destination = await slot(0, 30, scheduleId, day + 3 * DAY);
      const bookingId = (await book(current.id)).body.booking.id as number;
      const [moveC, removalC] = await Promise.all([move(bookingId, destination.id), remove(destination.id)]);
      expect([[200, 409], [404, 204]]).toContainEqual([moveC.status, removalC.status]);
      const schedule = await api().get(`/api/schedules/${scheduleId}/slots`).set("Cookie", staff);
      const destinationLive = schedule.body.slots.some((item: { id: number }) => item.id === destination.id);
      if (!destinationLive) expect(await getPrisma().booking.count({ where: { slotId: destination.id, status: "ACTIVE" } })).toBe(0);
    }
  }, 120_000);
});
