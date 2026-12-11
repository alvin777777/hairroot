import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

// Keep the fixtures safely in the future even when the course repo is tested
// after its original December 2026 window. Day 10 is three days from today;
// day 6 remains in the past for the future-slot filter assertion.
const anchor = new Date(Date.now() + 3 * 24 * 60 * 60_000);
const anchorDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
}).format(anchor);
const [anchorYear, anchorMonth, anchorDay] = anchorDate.split("-").map(Number);
const dateFor = (day: number) => new Date(Date.UTC(anchorYear, anchorMonth - 1, anchorDay + day - 10)).toISOString().slice(0, 10);
const at = (day: number, hour = 10, minute = 0) => new Date(`${dateFor(day)}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+07:00`);

describe("F-12 filtering", () => {
  let customer: string;
  let specialist: string;
  let otherSpecialist: string;
  let customerId: number;
  let specialistId: number;
  let otherSpecialistId: number;
  let scheduleId: number;
  let otherScheduleId: number;

  async function addSlot(scheduleId: number, day: number, hour = 10, minute = 0) {
    const startAt = at(day, hour, minute);
    return getPrisma().slot.create({ data: { scheduleId, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000) } });
  }

  beforeEach(async () => {
    await resetDb();
    const customerUser = await createUser("CUSTOMER", "filter-customer@example.test", "Filter Customer");
    const specialistUser = await createUser("STAFF", "filter-specialist@example.test", "Dr. Filter");
    const otherUser = await createUser("STAFF", "filter-other@example.test", "Dr. Other");
    const unassigned = await createUser("STAFF", "filter-unassigned@example.test", "Dr. Unassigned");
    customerId = customerUser.id;
    specialistId = specialistUser.id;
    otherSpecialistId = otherUser.id;
    scheduleId = (await getPrisma().schedule.create({ data: { name: "Consultation", specialistId } })).id;
    otherScheduleId = (await getPrisma().schedule.create({ data: { name: "Follow-up", specialistId: otherSpecialistId } })).id;
    void unassigned;
    customer = await loginAs(customerUser.email);
    specialist = await loginAs(specialistUser.email);
    otherSpecialist = await loginAs(otherUser.email);
  });

  it("T-94 filters future free slots by assigned specialist and date, preserving no-filter IDs", async () => {
    const atFrom = await addSlot(scheduleId, 10, 0, 0);
    const atTo = await addSlot(scheduleId, 12, 23, 30);
    const afterTo = await addSlot(scheduleId, 13, 0, 0);
    const other = await addSlot(otherScheduleId, 11);
    const booked = await addSlot(scheduleId, 11, 11);
    const past = await addSlot(scheduleId, 6, 9);
    await getPrisma().booking.create({ data: { slotId: booked.id, customerId, topic: "private topic" } });

    const all = await api().get("/api/slots/available").set("Cookie", customer);
    expect(all.status).toBe(200);
    expect(all.body.slots.map((slot: { id: number }) => slot.id)).toEqual([atFrom.id, other.id, booked.id, atTo.id, afterTo.id].filter((id) => id !== booked.id));
    expect(all.body.slots[0]).toHaveProperty("specialistId", specialistId);
    const filtered = await api().get(`/api/slots/available?specialistId=${specialistId}&from=${dateFor(10)}&to=${dateFor(12)}`).set("Cookie", customer);
    expect(filtered.status).toBe(200);
    expect(filtered.body.slots.map((slot: { id: number }) => slot.id)).toEqual([atFrom.id, atTo.id]);
    expect(JSON.stringify(filtered.body)).not.toContain("private topic");
    expect(JSON.stringify(filtered.body)).not.toContain("customerId");
    expect(past.id).not.toBe(filtered.body.slots[0].id);
  });

  it("T-95 treats Bangkok date bounds as inclusive calendar days", async () => {
    const fromMidnight = await addSlot(scheduleId, 10, 0, 0);
    const toLastMinute = await addSlot(scheduleId, 12, 23, 59);
    const nextMidnight = await addSlot(otherScheduleId, 13, 0, 0);
    const res = await api().get(`/api/slots/available?from=${dateFor(10)}&to=${dateFor(12)}`).set("Cookie", customer);
    expect(res.status).toBe(200);
    expect(res.body.slots.map((slot: { id: number }) => slot.id)).toEqual([fromMidnight.id, toLastMinute.id]);
    expect(res.body.slots.map((slot: { id: number }) => slot.id)).not.toContain(nextMidnight.id);
  });

  it("T-96 lists a specialist's own bookings by status and date, including removed-slot history", async () => {
    const activeSlot = await addSlot(scheduleId, 10);
    const cancelledSlot = await addSlot(scheduleId, 11);
    const completedSlot = await addSlot(scheduleId, 12);
    const noShowSlot = await addSlot(scheduleId, 13);
    const removedSlot = await addSlot(scheduleId, 14);
    const otherSlot = await addSlot(otherScheduleId, 10, 12);
    const active = await getPrisma().booking.create({ data: { slotId: activeSlot.id, customerId, topic: "Active topic" } });
    const cancelled = await getPrisma().booking.create({ data: { slotId: cancelledSlot.id, customerId, topic: "Cancelled topic", status: "CANCELLED", cancelledBy: "STAFF", cancelReason: "Clinic unavailable" } });
    const completed = await getPrisma().booking.create({ data: { slotId: completedSlot.id, customerId, topic: "Completed topic", status: "COMPLETED", outcomeAt: at(12, 11) } });
    const noShow = await getPrisma().booking.create({ data: { slotId: noShowSlot.id, customerId, topic: "No-show topic", status: "NO_SHOW", outcomeAt: at(13, 11) } });
    await getPrisma().slot.update({ where: { id: removedSlot.id }, data: { removedAt: new Date() } });
    const removed = await getPrisma().booking.create({ data: { slotId: removedSlot.id, customerId, topic: "Removed history", status: "CANCELLED", cancelledBy: "CUSTOMER" } });
    await getPrisma().booking.create({ data: { slotId: otherSlot.id, customerId, topic: "Other schedule" } });

    const all = await api().get(`/api/schedules/${scheduleId}/bookings`).set("Cookie", specialist);
    expect(all.status).toBe(200);
    expect(all.body.bookings.map((booking: { id: number }) => booking.id)).toEqual([active.id, cancelled.id, completed.id, noShow.id, removed.id]);
    expect(all.body.bookings.at(-1)).toMatchObject({ topic: "Removed history", slot: { id: removedSlot.id }, status: "CANCELLED" });
    for (const status of ["ACTIVE", "CANCELLED", "COMPLETED", "NO_SHOW"]) {
      const filtered = await api().get(`/api/schedules/${scheduleId}/bookings?status=${status}`).set("Cookie", specialist);
      expect(filtered.status).toBe(200);
      expect(filtered.body.bookings.every((booking: { status: string }) => booking.status === status)).toBe(true);
    }
    const dateRange = await api().get(`/api/schedules/${scheduleId}/bookings?from=${dateFor(10)}&to=${dateFor(11)}`).set("Cookie", specialist);
    expect(dateRange.body.bookings.map((booking: { id: number }) => booking.id)).toEqual([active.id, cancelled.id]);
    const otherDenied = await api().get(`/api/schedules/${scheduleId}/bookings`).set("Cookie", otherSpecialist);
    expect(otherDenied.status).toBe(403);
  });

  it("T-97 validates filter fields, authentication and specialist response shape", async () => {
    for (const [url, field] of [
      ["/api/slots/available?from=2026-02-30", "from"],
      ["/api/slots/available?from=2026-12-12&to=2026-12-10", "from"],
      ["/api/slots/available?from=2025-12-01&to=2026-12-02", "from"],
      ["/api/slots/available?specialistId=abc", "specialistId"],
      [`/api/schedules/${scheduleId}/bookings?status=DONE`, "status"],
    ]) {
      const response = await api().get(url).set("Cookie", url.includes("/api/schedules/") ? specialist : customer);
      expect(response.status).toBe(400);
      expect(response.body.fields).toHaveProperty(field);
    }
    expect((await api().get(`/api/schedules/${scheduleId}/bookings?from=2026-02-30`).set("Cookie", specialist)).body.fields).toHaveProperty("from");
    expect((await api().get(`/api/schedules/nope/bookings`).set("Cookie", specialist)).status).toBe(404);
    expect((await api().get(`/api/schedules/${scheduleId}/bookings`)).status).toBe(401);
    expect((await api().get("/api/slots/available")).status).toBe(401);
    expect((await api().get("/api/specialists")).status).toBe(401);
    const specialists = await api().get("/api/specialists").set("Cookie", customer);
    expect(specialists.status).toBe(200);
    expect(specialists.body.specialists).toEqual([{ id: specialistId, name: "Dr. Filter" }, { id: otherSpecialistId, name: "Dr. Other" }]);
    expect(Object.keys(specialists.body.specialists[0]).sort()).toEqual(["id", "name"]);
    const unknownSpecialist = await api().get("/api/slots/available?specialistId=2147483647").set("Cookie", customer);
    expect(unknownSpecialist.status).toBe(200);
    expect(unknownSpecialist.body.slots).toEqual([]);
  });
});
