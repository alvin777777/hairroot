import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("F-08 active booking overlap protection", () => {
  let customerId: number;
  let schedules: number[];
  let alice: string;
  let bob: string;
  let base: number;

  beforeEach(async () => {
    await resetDb();
    const specialist = await createUser("STAFF", "overlap-staff@example.test");
    customerId = (await createUser("CUSTOMER", "overlap-alice@example.test")).id;
    await createUser("CUSTOMER", "overlap-bob@example.test");
    schedules = [];
    for (const name of ["S", "T", "U"]) {
      schedules.push((await getPrisma().schedule.create({ data: { name, specialistId: specialist.id } })).id);
    }
    alice = await loginAs("overlap-alice@example.test");
    bob = await loginAs("overlap-bob@example.test");
    base = Date.now() + 72 * HOUR;
  });

  async function slot(schedule: number, offsetMinutes: number, durationMinutes: number, startBase = base) {
    const startAt = new Date(startBase + offsetMinutes * MINUTE);
    return getPrisma().slot.create({ data: {
      scheduleId: schedules[schedule], startAt, endAt: new Date(startAt.getTime() + durationMinutes * MINUTE),
    } });
  }
  const book = (slotId: number, cookie = alice) =>
    api().post("/api/bookings").set("Cookie", cookie).send({ slotId, topic: "Overlap check" });
  const move = (id: number, slotId: number) =>
    api().post(`/api/bookings/${id}/reschedule`).set("Cookie", alice).send({ slotId });
  const cancel = (id: number) =>
    api().post(`/api/bookings/${id}/cancel`).set("Cookie", alice).send({});

  it("T-54 rejects partial, contained, covering and identical overlap across schedules", async () => {
    const held = await slot(0, 0, 60);
    expect((await book(held.id)).status).toBe(201);
    for (const [start, duration] of [[30, 60], [15, 30], [-30, 120], [0, 60]]) {
      const target = await slot(1, start, duration);
      const result = await book(target.id);
      expect([result.status, result.body.code]).toEqual([409, "BOOKING_OVERLAP"]);
      expect(await getPrisma().booking.count({ where: { customerId, status: "ACTIVE" } })).toBe(1);
      await getPrisma().slot.delete({ where: { id: target.id } });
    }
  });

  it("T-55 allows adjacent times, another customer, and a slot freed by cancellation", async () => {
    const held = await slot(0, 0, 60);
    const after = await slot(0, 60, 30);
    const before = await slot(0, -30, 30);
    const otherCustomer = await slot(1, 15, 30);
    const afterCancel = await slot(2, 15, 30);
    const first = await book(held.id);
    expect(first.status).toBe(201);
    expect((await book(after.id)).status).toBe(201);
    expect((await book(before.id)).status).toBe(201);
    expect((await book(otherCustomer.id, bob)).status).toBe(201);
    expect((await cancel(first.body.booking.id)).status).toBe(200);
    expect((await book(afterCancel.id)).status).toBe(201);
  });

  it("T-56 excludes the moving booking but checks the customer's other active bookings", async () => {
    const a = await slot(0, 0, 60);
    const b = await slot(0, 240, 60);
    const target = await slot(1, 30, 60);
    const aId = (await book(a.id)).body.booking.id as number;
    const bId = (await book(b.id)).body.booking.id as number;
    const rejected = await move(bId, target.id);
    expect([rejected.status, rejected.body.code]).toEqual([409, "BOOKING_OVERLAP"]);
    expect((await getPrisma().booking.findUniqueOrThrow({ where: { id: bId } })).slotId).toBe(b.id);
    const moved = await move(aId, target.id);
    expect(moved.status).toBe(200);
    expect(moved.body.booking.slot.id).toBe(target.id);
  });

  it("T-57 serializes booking+booking and booking+move races for one customer over ten fresh time windows", async () => {
    for (let round = 0; round < 10; round++) {
      const day = base + round * 3 * DAY;
      const x = await slot(0, 120, 60, day);
      const y = await slot(1, 150, 60, day);
      const pairA = await Promise.all([book(x.id), book(y.id)]);
      expect(pairA.filter((r) => r.status === 201)).toHaveLength(1);
      expect(pairA.filter((r) => r.status === 409 && r.body.code === "BOOKING_OVERLAP")).toHaveLength(1);

      const nextDay = day + DAY;
      const a = await slot(0, 0, 60, nextDay);
      const x2 = await slot(0, 120, 60, nextDay);
      const y2 = await slot(1, 150, 60, nextDay);
      const aId = (await book(a.id)).body.booking.id as number;
      const pairB = await Promise.all([book(x2.id), move(aId, y2.id)]);
      expect(pairB.filter((r) => r.status >= 200 && r.status < 300)).toHaveLength(1);
      expect(pairB.filter((r) => r.status === 409 && r.body.code === "BOOKING_OVERLAP")).toHaveLength(1);
      const active = await getPrisma().booking.findMany({ where: { customerId, status: "ACTIVE" }, include: { slot: true } });
      for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
        expect(active[i].slot.startAt < active[j].slot.endAt && active[i].slot.endAt > active[j].slot.startAt).toBe(false);
      }
    }
  }, 60_000);

  it("T-58 keeps legacy overlapping rows readable, movable away and cancellable", async () => {
    const a = await slot(0, 0, 60);
    const b = await slot(1, 30, 60);
    const free = await slot(2, 180, 30);
    const first = await getPrisma().booking.create({ data: { customerId, slotId: a.id, topic: "Legacy A" } });
    const second = await getPrisma().booking.create({ data: { customerId, slotId: b.id, topic: "Legacy B" } });
    expect((await api().get("/api/bookings/mine").set("Cookie", alice)).body.bookings).toHaveLength(2);
    expect((await api().get(`/api/bookings/${first.id}`).set("Cookie", alice)).status).toBe(200);
    expect((await api().get(`/api/bookings/${second.id}`).set("Cookie", alice)).status).toBe(200);
    expect((await move(first.id, free.id)).status).toBe(200);
    expect((await cancel(second.id)).status).toBe(200);
  });

  it("T-59 checks an expired slot before overlap and own overlap before a taken target", async () => {
    const pastA = await slot(0, 0, 60, Date.now() - 45 * MINUTE);
    const pastTarget = await slot(1, 30, 30, pastA.startAt.getTime());
    await getPrisma().booking.create({ data: { customerId, slotId: pastA.id, topic: "Past active" } });
    const expired = await book(pastTarget.id);
    expect([expired.status, expired.body.code]).toEqual([422, "SLOT_NOT_BOOKABLE"]);

    const futureA = await slot(0, 0, 60);
    const taken = await slot(1, 30, 60);
    expect((await book(futureA.id)).status).toBe(201);
    expect((await book(taken.id, bob)).status).toBe(201);
    const overlap = await book(taken.id);
    expect([overlap.status, overlap.body.code]).toEqual([409, "BOOKING_OVERLAP"]);
  });
});
