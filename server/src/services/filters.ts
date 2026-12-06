import { validation } from "./httpError.js";

export type BookingFilterStatus = "ACTIVE" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
export const BOOKING_FILTER_STATUSES: BookingFilterStatus[] = ["ACTIVE", "CANCELLED", "COMPLETED", "NO_SHOW"];

export interface DateFilter {
  from?: Date;
  toExclusive?: Date;
}

function queryString(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === "string" ? value : "";
}

function parseBangkokDate(value: string, field: "from" | "to"): { day: string; midnight: Date } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw validation({ [field]: "Enter a valid date in YYYY-MM-DD format." });
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw validation({ [field]: "Enter a real calendar date." });
  }
  return { day: value, midnight: new Date(`${value}T00:00:00+07:00`) };
}

function nextDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export function parseDateFilter(query: { from?: unknown; to?: unknown }): DateFilter {
  const rawFrom = queryString(query.from);
  const rawTo = queryString(query.to);
  const from = rawFrom === undefined ? undefined : parseBangkokDate(rawFrom, "from");
  const to = rawTo === undefined ? undefined : parseBangkokDate(rawTo, "to");
  if (from && to) {
    if (from.day > to.day) throw validation({ from: "From date must be on or before To date." });
    const daysInclusive = (Date.parse(`${to.day}T00:00:00Z`) - Date.parse(`${from.day}T00:00:00Z`)) / 86_400_000 + 1;
    if (daysInclusive > 366) throw validation({ from: "Date range cannot exceed 366 days." });
  }
  return {
    ...(from ? { from: from.midnight } : {}),
    ...(to ? { toExclusive: new Date(`${nextDay(to.day)}T00:00:00+07:00`) } : {}),
  };
}

export function parseSpecialistId(value: unknown): number | undefined {
  const raw = queryString(value);
  if (raw === undefined || raw === "") return undefined;
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw validation({ specialistId: "Choose a valid specialist." });
  }
  return Number(raw);
}

export function parseBookingFilterStatus(value: unknown): BookingFilterStatus | undefined {
  const raw = queryString(value);
  if (raw === undefined || raw === "") return undefined;
  if (!BOOKING_FILTER_STATUSES.includes(raw as BookingFilterStatus)) {
    throw validation({ status: "Choose a valid booking status." });
  }
  return raw as BookingFilterStatus;
}
