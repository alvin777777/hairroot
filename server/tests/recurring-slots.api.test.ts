import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs, resetDb } from "./helpers.js";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const MINUTE = 60_000;

describe("F-10 weekly recurring slots", () => {
  let scheduleId: number;
  let staff: string;
  let otherStaff: string;
  let customer: string;
  let first: Date;

  beforeEach(async () => {
    await resetDb();
    const s1 = await createUser("STAFF", "series-staff@example.test");
    await createUser("STAFF", "series-other@example.test");
    await createUser("CUSTOMER", "series-customer@example.test");
    scheduleId = (await getPrisma().schedule.create({ data: { name: "Series consultation", specialistId: s1.id } })).id;
    staff = await loginAs("series-staff@example.test");
    otherStaff = await loginAs("series-other@example.test");
    customer = await loginAs("series-customer@example.test");
    first = new Date(Date.now() + 14 * DAY);
    first.setUTCHours(3, 0, 0, 0); // 10:00 Asia/Bangkok.
  });

  const at = (week: number, minutes = 0) => new Date(first.getTime() + week * WEEK + minutes * MINUTE);
  const body = (weeks = 4, duration = 60) => ({
    startAt: at(0).toISOString(), endAt: at(0, duration).toISOString(), weeks,
  });
  const series = (data: Record<string, unknown>, cookie = staff, schedule = scheduleId) =>
    api().post(`/api/schedules/${schedule}/slots/series`).set("Cookie", cookie).send(data);

  it("T-70 creates four weekly Bangkok occurrences visible to customers", async () => {
    const result = await series(body());
    expect(result.status).toBe(200);
    expect(result.body.skipped).toEqual([]);
    expect(result.body.created).toHaveLength(4);
    for (let week = 0; week < 4; week++) {
      expect(result.body.created[week]).toMatchObject({
        startAt: at(week).toISOString(), endAt: at(week, 60).toISOString(),
      });
      expect(result.body.created[week].id).toEqual(expect.any(Number));
    }
    const available = await api().get("/api/slots/available").set("Cookie", customer);
    for (const created of result.body.created) {
      expect(available.body.slots.map((slot: { id: number }) => slot.id)).toContain(created.id);
    }
  });

  it("T-71 skips one overlap but accepts adjacent and removed-slot occurrences", async () => {
    await getPrisma().slot.create({ data: { scheduleId, startAt: at(1, 30), endAt: at(1, 90) } });
    await getPrisma().slot.create({ data: { scheduleId, startAt: at(2, -30), endAt: at(2) } });
    await getPrisma().slot.create({ data: { scheduleId, startAt: at(3), endAt: at(3, 60), removedAt: new Date() } });
    const result = await series(body());
    expect(result.status).toBe(200);
    expect(result.body.created.map((slot: { startAt: string }) => slot.startAt)).toEqual([at(0), at(2), at(3)].map((date) => date.toISOString()));
    expect(result.body.skipped).toEqual([{ startAt: at(1).toISOString(), endAt: at(1, 60).toISOString(), code: "SLOT_OVERLAP" }]);
  });

  it("T-72 skips a past first occurrence and creates later weeks", async () => {
    first = new Date(Date.now() - DAY);
    first.setUTCHours(3, 0, 0, 0);
    const result = await series(body(3));
    expect(result.status).toBe(200);
    expect(result.body.skipped).toEqual([{ startAt: at(0).toISOString(), endAt: at(0, 60).toISOString(), code: "SLOT_IN_PAST" }]);
    expect(result.body.created.map((slot: { startAt: string }) => slot.startAt)).toEqual([at(1), at(2)].map((date) => date.toISOString()));
  });

  it("T-73 rejects malformed series requests without creating any slot", async () => {
    for (const [data, field] of [
      [body(4, 29), "endAt"], [body(4, 121), "endAt"],
      [body(1), "weeks"], [body(13), "weeks"], [body(2.5), "weeks"],
      [{ ...body(), weeks: "4" }, "weeks"], [{ startAt: at(0).toISOString(), endAt: at(0, 60).toISOString() }, "weeks"],
      [{ ...body(), startAt: "invalid" }, "startAt"],
    ] as const) {
      const result = await series(data);
      expect([result.status, result.body.code]).toEqual([400, "VALIDATION_ERROR"]);
      expect(result.body.fields[field]).toEqual(expect.any(String));
      expect(await getPrisma().slot.count()).toBe(0);
    }
  });

  it("T-74 enforces authentication, assigned specialist and schedule ID", async () => {
    for (const [request, status] of [
      [api().post(`/api/schedules/${scheduleId}/slots/series`).send(body()), 401],
      [series(body(), customer), 403], [series(body(), otherStaff), 403],
      [api().post("/api/schedules/abc/slots/series").set("Cookie", staff).send(body()), 404],
    ] as const) expect((await request).status).toBe(status);
    expect(await getPrisma().slot.count()).toBe(0);
  });

  it("T-75 resolves ten parallel three-week series without duplicate live slots", async () => {
    for (let round = 0; round < 10; round++) {
      first = new Date(Date.now() + (14 + round * 28) * DAY);
      first.setUTCHours(3, 0, 0, 0);
      const [a, b] = await Promise.all([series(body(3)), series(body(3))]);
      expect([a.status, b.status]).toEqual([200, 200]);
      for (const week of [0, 1, 2]) {
        const time = at(week).toISOString();
        const created = [...a.body.created, ...b.body.created].filter((slot: { startAt: string }) => slot.startAt === time);
        const skipped = [...a.body.skipped, ...b.body.skipped].filter((slot: { startAt: string }) => slot.startAt === time);
        expect(created).toHaveLength(1);
        expect(skipped).toEqual([{ startAt: time, endAt: at(week, 60).toISOString(), code: "SLOT_OVERLAP" }]);
      }
    }
    expect(await getPrisma().slot.count({ where: { removedAt: null } })).toBe(30);
  }, 120_000);
});
