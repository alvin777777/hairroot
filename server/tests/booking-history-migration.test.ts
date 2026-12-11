import { execSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";

// T-106 (AC-86): bring a separate PostgreSQL schema to the F-13 migration, add existing bookings,
// then apply only the F-14 migration and check the backfilled events.
const F14_MIGRATION = "20261211000000_booking_history";
const SCHEMA = "t106_backfill";
const prismaDir = fileURLToPath(new URL("../prisma/", import.meta.url));
const baseUrl = process.env.DATABASE_URL!;
const url = baseUrl.replace(/schema=[^&]+/, `schema=${SCHEMA}`);
const work = mkdtempSync(join(tmpdir(), "hairroot-t106-"));
const db = new PrismaClient({ datasources: { db: { url } } });

function deploy(migrations: string[]) {
  rmSync(join(work, "migrations"), { recursive: true, force: true });
  mkdirSync(join(work, "migrations"), { recursive: true });
  cpSync(join(prismaDir, "schema.prisma"), join(work, "schema.prisma"));
  cpSync(join(prismaDir, "migrations", "migration_lock.toml"), join(work, "migrations", "migration_lock.toml"));
  for (const name of migrations) cpSync(join(prismaDir, "migrations", name), join(work, "migrations", name), { recursive: true });
  execSync(`npx prisma migrate deploy --schema "${join(work, "schema.prisma")}"`, { stdio: "pipe", env: { ...process.env, DATABASE_URL: url } });
}

afterAll(async () => {
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
  await db.$disconnect();
  rmSync(work, { recursive: true, force: true });
});

describe("T-106 F-14 migration backfill", () => {
  it("adds one CREATED per booking and one CANCELLED per cancelled booking (AC-86)", async () => {
    const all = readdirSync(join(prismaDir, "migrations")).filter((name) => /^\d{14}_/.test(name)).sort();
    expect(all).toContain(F14_MIGRATION);
    await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    deploy(all.filter((name) => name < F14_MIGRATION));

    const q = (sql: string) => db.$executeRawUnsafe(sql);
    await q(`INSERT INTO "User" (id, email, name, "passwordHash", role) VALUES
      (1, 's@t.test', 'S', 'x', 'STAFF'), (2, 'c@t.test', 'C', 'x', 'CUSTOMER')`);
    await q(`INSERT INTO "Schedule" (id, name, "specialistId") VALUES (1, 'Clinic', 1)`);
    await q(`INSERT INTO "Slot" (id, "scheduleId", "startAt", "endAt") VALUES
      (1, 1, '2030-01-01 02:00', '2030-01-01 02:30'), (2, 1, '2030-01-02 02:00', '2030-01-02 02:30'),
      (3, 1, '2030-01-03 02:00', '2030-01-03 02:30'), (4, 1, '2030-01-04 02:00', '2030-01-04 02:30')`);
    await q(`INSERT INTO "Booking" (id, "slotId", "customerId", topic, status, "createdAt", "cancelledBy", "cancelledAt", "cancelReason") VALUES
      (1, 1, 2, 'active', 'ACTIVE', '2029-12-01 00:00', NULL, NULL, NULL),
      (2, 2, 2, 'by customer', 'CANCELLED', '2029-12-02 00:00', 'CUSTOMER', '2029-12-03 00:00', NULL),
      (3, 3, 2, 'by clinic', 'CANCELLED', '2029-12-04 00:00', 'STAFF', '2029-12-05 00:00', 'Doctor unavailable'),
      (4, 4, 2, 'legacy', 'CANCELLED', '2029-12-06 00:00', NULL, NULL, NULL)`);

    deploy(all.filter((name) => name <= F14_MIGRATION));

    const events = await db.$queryRawUnsafe<{ bookingId: number; type: string; actor: string | null; at: Date; toStartAt: Date | null; toEndAt: Date | null; reason: string | null }[]>(
      `SELECT "bookingId", type::text, actor::text, at, "toStartAt", "toEndAt", reason FROM "BookingEvent" ORDER BY "bookingId", at, id`);
    expect(events.map((e) => [e.bookingId, e.type, e.actor, e.reason])).toEqual([
      [1, "CREATED", "CUSTOMER", null],
      [2, "CREATED", "CUSTOMER", null],
      [2, "CANCELLED", "CUSTOMER", null],
      [3, "CREATED", "CUSTOMER", null],
      [3, "CANCELLED", "STAFF", "Doctor unavailable"],
      [4, "CREATED", "CUSTOMER", null],
      [4, "CANCELLED", null, null],
    ]);
    expect(events[0]).toMatchObject({ at: new Date("2029-12-01T00:00:00Z"), toStartAt: new Date("2030-01-01T02:00:00Z"), toEndAt: new Date("2030-01-01T02:30:00Z") });
    expect(events[2].at).toEqual(new Date("2029-12-03T00:00:00Z"));
    expect(events[6].at).toEqual(new Date("2029-12-06T00:00:00Z"));
  }, 120_000);
});
