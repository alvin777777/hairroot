import os from "node:os";
import { performance } from "node:perf_hooks";
import { getPrisma } from "../src/prisma.js";
import { api, createUser, loginAs } from "../tests/helpers.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "postgresql://hairroot:hairroot@localhost:5435/hairroot_test?schema=public";
if (!new URL(databaseUrl).pathname.includes("hairroot_test")) {
  throw new Error("Refusing to run the measurement unless TEST_DATABASE_URL points to hairroot_test.");
}
process.env.DATABASE_URL = databaseUrl;

const prisma = getPrisma();
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const staffEmail = `f12-measure-staff-${runId}@example.test`;
const customerEmail = `f12-measure-customer-${runId}@example.test`;
const start = new Date(Date.now() + 2 * 86_400_000);
start.setMinutes(0, 0, 0);

try {
  const staff = await createUser("STAFF", staffEmail, "F12 Measurement Specialist");
  await createUser("CUSTOMER", customerEmail, "F12 Measurement Customer");
  const schedule = await prisma.schedule.create({ data: { name: `F12 measurement ${runId}`, specialistId: staff.id } });
  const slots = Array.from({ length: 1_000 }, (_, index) => {
    const startAt = new Date(start.getTime() + index * 30 * 60_000);
    return { scheduleId: schedule.id, startAt, endAt: new Date(startAt.getTime() + 15 * 60_000) };
  });
  await prisma.slot.createMany({ data: slots });
  const cookie = await loginAs(customerEmail);
  const from = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(start);
  const rangeEnd = new Date(start.getTime() + 24 * 86_400_000);
  const to = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(rangeEnd);
  const endpoint = `/api/slots/available?specialistId=${staff.id}&from=${from}&to=${to}`;

  for (let index = 0; index < 10; index += 1) {
    const response = await api().get(endpoint).set("Cookie", cookie);
    if (response.status !== 200 || response.body.slots.length !== 1_000) throw new Error(`Warm-up ${index + 1} returned status ${response.status} and ${response.body.slots.length} slots.`);
  }
  const durations: number[] = [];
  for (let index = 0; index < 100; index += 1) {
    const before = performance.now();
    const response = await api().get(endpoint).set("Cookie", cookie);
    durations.push(performance.now() - before);
    if (response.status !== 200 || response.body.slots.length !== 1_000) throw new Error(`Request ${index + 1} returned status ${response.status} and ${response.body.slots.length} slots.`);
  }
  durations.sort((a, b) => a - b);
  const percentile = (p: number) => durations[Math.ceil(p * durations.length) - 1];
  console.log(JSON.stringify({
    test: "F-12 T-101",
    measuredAt: new Date().toISOString(),
    machine: { platform: process.platform, arch: process.arch, release: os.release(), cpus: os.cpus().length },
    slots: 1_000,
    warmupRequests: 10,
    measuredRequests: 100,
    p50Ms: Number(percentile(0.50).toFixed(2)),
    p95Ms: Number(percentile(0.95).toFixed(2)),
    targetP95Ms: 500,
    passed: percentile(0.95) <= 500,
  }, null, 2));
} finally {
  const schedule = await prisma.schedule.findFirst({ where: { name: `F12 measurement ${runId}` }, select: { id: true } });
  if (schedule) await prisma.schedule.delete({ where: { id: schedule.id } });
  await prisma.user.deleteMany({ where: { email: { in: [staffEmail, customerEmail] } } });
  await prisma.$disconnect();
}
