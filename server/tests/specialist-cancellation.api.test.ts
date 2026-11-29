import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe("F-11 specialist cancellation", () => {
  let firstSchedule: number;
  let secondSchedule: number;
  let staff: string;
  let otherStaff: string;
  let customer: string;
  let secondCustomer: string;

  beforeEach(async () => {
    await resetDb();
    const s1 = await createUser("STAFF", "clinic-staff@example.test");
    const s2 = await createUser("STAFF", "clinic-other@example.test");
    await createUser("CUSTOMER", "clinic-customer@example.test");
    await createUser("CUSTOMER", "clinic-customer2@example.test");
    firstSchedule = (await getPrisma().schedule.create({ data: { name: "First clinic", specialistId: s1.id } })).id;
    secondSchedule = (await getPrisma().schedule.create({ data: { name: "Second clinic", specialistId: s2.id } })).id;
    staff = await loginAs("clinic-staff@example.test");
    otherStaff = await loginAs("clinic-other@example.test");
    customer = await loginAs("clinic-customer@example.test");
    secondCustomer = await loginAs("clinic-customer2@example.test");
  });

  async function slot(startAt: Date, scheduleId = firstSchedule) {
    return getPrisma().slot.create({ data: { scheduleId, startAt, endAt: new Date(startAt.getTime() + HOUR) } });
  }
  async function booking(startAt: Date, scheduleId = firstSchedule) {
    const target = await slot(startAt, scheduleId);
    const result = await api().post("/api/bookings").set("Cookie", customer)
      .send({ slotId: target.id, topic: "Clinic visit" });
    expect(result.status).toBe(201);
    return { id: result.body.booking.id as number, slotId: target.id };
  }
  const cancel = (id: number | string, reason: unknown, cookie = staff, schedule = firstSchedule) =>
    api().post(`/api/schedules/${schedule}/bookings/${id}/cancel`).set("Cookie", cookie).send({ reason });
  const customerCancel = (id: number) => api().post(`/api/bookings/${id}/cancel`).set("Cookie", customer).send({});
  const move = (id: number, slotId: number) => api().post(`/api/bookings/${id}/reschedule`).set("Cookie", customer).send({ slotId });

  it("T-78 records staff, time and trimmed reason while reopening the slot", async () => {
    const { id, slotId } = await booking(new Date(Date.now() + 3 * DAY));
    const result = await cancel(id, "  Doctor unavailable  ");
    expect(result.status).toBe(200);
    expect(result.body.booking).toMatchObject({ id, slotId, status: "CANCELLED", cancelledBy: "STAFF", cancelReason: "Doctor unavailable" });
    expect(new Date(result.body.booking.cancelledAt).getTime()).toBeGreaterThan(0);
    expect(await getPrisma().booking.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "CANCELLED", cancelReason: "Doctor unavailable" });
    const detail = await api().get(`/api/bookings/${id}`).set("Cookie", customer);
    const list = await api().get("/api/bookings/mine").set("Cookie", customer);
    expect(detail.body.booking).toMatchObject({ cancelledBy: "STAFF", cancelReason: "Doctor unavailable" });
    expect(list.body.bookings.find((item: { id: number }) => item.id === id)).toMatchObject({ cancelledBy: "STAFF", cancelReason: "Doctor unavailable" });
    const available = await api().get("/api/slots/available").set("Cookie", secondCustomer);
    expect(available.body.slots.map((item: { id: number }) => item.id)).toContain(slotId);
    const schedule = await api().get(`/api/schedules/${firstSchedule}/slots`).set("Cookie", staff);
    expect(schedule.body.slots.find((item: { id: number }) => item.id === slotId).booking).toBeNull();
  });

  it("T-79 validates 3–200 code points, trimming and the no-emoji rule", async () => {
    const reasons = [[undefined, 400], ["", 400], ["ab", 400], ["abc", 200], ["a".repeat(200), 200], ["a".repeat(201), 400], ["ok 🙂", 400]] as const;
    for (let index = 0; index < reasons.length; index++) {
      const [reason, status] = reasons[index];
      const { id } = await booking(new Date(Date.now() + 3 * DAY + index * 2 * HOUR));
      const result = await cancel(id, reason);
      expect(result.status).toBe(status);
      if (status === 400) {
        expect(result.body).toMatchObject({ code: "VALIDATION_ERROR", fields: { reason: expect.any(String) } });
        expect((await getPrisma().booking.findUniqueOrThrow({ where: { id } })).status).toBe("ACTIVE");
      } else expect(result.body.booking.cancelReason).toBe(reason);
    }
  });

  it("T-80 permits one-hour notice, rejects started and already cancelled bookings", async () => {
    const soon = await booking(new Date(Date.now() + HOUR));
    expect((await cancel(soon.id, "Doctor unavailable")).status).toBe(200);
    const started = await slot(new Date(Date.now() - HOUR));
    const customerId = (await getPrisma().user.findUniqueOrThrow({ where: { email: "clinic-customer@example.test" } })).id;
    const old = await getPrisma().booking.create({ data: { slotId: started.id, customerId, topic: "Old visit" } });
    const startedResult = await cancel(old.id, "Doctor unavailable");
    expect([startedResult.status, startedResult.body.code]).toEqual([422, "BOOKING_STARTED"]);
    const cancelled = await booking(new Date(Date.now() + 4 * DAY));
    expect((await customerCancel(cancelled.id)).status).toBe(200);
    const repeat = await cancel(cancelled.id, "Doctor unavailable");
    expect([repeat.status, repeat.body.code]).toEqual([409, "BOOKING_NOT_ACTIVE"]);
  });

  it("T-81 enforces role, schedule ownership and IDs without changing the row", async () => {
    const { id } = await booking(new Date(Date.now() + 3 * DAY));
    const path = `/api/schedules/${firstSchedule}/bookings/${id}/cancel`;
    const reason = { reason: "Doctor unavailable" };
    expect((await api().post(path).send(reason)).status).toBe(401);
    expect((await cancel(id, reason.reason, customer)).status).toBe(403);
    expect((await cancel(id, reason.reason, otherStaff)).status).toBe(403);
    expect((await cancel(id, reason.reason, otherStaff, secondSchedule)).status).toBe(404);
    expect((await cancel("abc", reason.reason)).status).toBe(404);
    expect((await getPrisma().booking.findUniqueOrThrow({ where: { id } })).status).toBe("ACTIVE");
  });

  it("T-82 resolves customer-cancel and customer-move races over ten fresh bookings", async () => {
    let moveWinner404 = 0;
    let moveWinner409 = 0;
    for (let round = 0; round < 10; round++) {
      const base = Date.now() + (3 + round * 4) * DAY;
      const a = await booking(new Date(base));
      const [staffA, customerA] = await Promise.all([cancel(a.id, "Doctor unavailable"), customerCancel(a.id)]);
      expect([staffA.status, customerA.status].sort()).toEqual([200, 409]);
      const rowA = await getPrisma().booking.findUniqueOrThrow({ where: { id: a.id } });
      expect(rowA.status).toBe("CANCELLED");
      expect(rowA).toMatchObject({ cancelledBy: staffA.status === 200 ? "STAFF" : "CUSTOMER" });

      const b = await booking(new Date(base + DAY));
      const destination = await slot(new Date(base + DAY + 3 * HOUR), secondSchedule);
      const [staffB, customerB] = round % 2 === 0
        ? await Promise.all([cancel(b.id, "Doctor unavailable"), move(b.id, destination.id)])
        : await (async () => {
          const moving = Promise.resolve(move(b.id, destination.id));
          await new Promise((resolve) => setTimeout(resolve, 20));
          const [m, s] = await Promise.all([moving, cancel(b.id, "Doctor unavailable")]);
          return [s, m] as const;
        })();
      const rowB = await getPrisma().booking.findUniqueOrThrow({ where: { id: b.id } });
      if (staffB.status === 200) {
        expect(customerB.status).toBe(409);
        expect(rowB).toMatchObject({ status: "CANCELLED", slotId: b.slotId, cancelledBy: "STAFF", cancelReason: "Doctor unavailable" });
      } else {
        expect(customerB.status).toBe(200);
        expect([404, 409]).toContain(staffB.status);
        if (staffB.status === 404) moveWinner404++;
        if (staffB.status === 409) moveWinner409++;
        expect(rowB).toMatchObject({ status: "ACTIVE", slotId: destination.id, cancelledBy: null, cancelledAt: null, cancelReason: null });
      }
    }
    console.info(`T-82(b) move-winner specialist responses: 404=${moveWinner404}, 409=${moveWinner409}`);
  }, 120_000);

  it("T-83 records CUSTOMER and time on the existing customer cancellation path", async () => {
    const { id } = await booking(new Date(Date.now() + 3 * DAY));
    const response = await customerCancel(id);
    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({ cancelledBy: "CUSTOMER", cancelReason: null });
    const stored = await getPrisma().booking.findUniqueOrThrow({ where: { id } });
    expect(stored).toMatchObject({ cancelledBy: "CUSTOMER", cancelReason: null });
    expect(stored.cancelledAt?.getTime()).toBeGreaterThan(0);
  });
});
