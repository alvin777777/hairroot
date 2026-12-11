import { getPrisma } from "../prisma.js";
import type { DateFilter } from "./filters.js";

// F-15 (FR-17): every booking counts once, by its current status and its current slot.
export async function scheduleSummary(scheduleId: number, filters: DateFilter) {
  const prisma = getPrisma();
  const startAt = {
    ...(filters.from ? { gte: filters.from } : {}),
    ...(filters.toExclusive ? { lt: filters.toExclusive } : {}),
  };
  const [slots, groups] = await Promise.all([
    prisma.slot.count({ where: { scheduleId, removedAt: null, startAt } }),
    prisma.booking.groupBy({ by: ["status"], where: { slot: { scheduleId, startAt } }, _count: { _all: true } }),
  ]);
  const count = (status: string) => groups.find((group) => group.status === status)?._count._all ?? 0;
  const booked = count("ACTIVE");
  const completed = count("COMPLETED");
  const noShow = count("NO_SHOW");
  return {
    slots,
    booked,
    cancelled: count("CANCELLED"),
    completed,
    noShow,
    utilisation: slots === 0 ? null : Math.round(((booked + completed + noShow) / slots) * 1000) / 1000,
  };
}
