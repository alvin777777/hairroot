// Empty means same origin, as in the production container. Local development sets it in client/.env.
const API_URL = import.meta.env.VITE_API_URL ?? "";

export type Role = "CUSTOMER" | "STAFF";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  fields: Record<string, string>;
  constructor(status: number, body: { error?: string; code?: string; fields?: Record<string, string> } | null) {
    super(body?.error ?? "The request could not be completed.");
    this.status = status;
    this.code = body?.code;
    this.fields = body?.fields ?? {};
  }
}

export const UNAUTHENTICATED_EVENT = "hairroot:unauthenticated";
const SILENT_401 = new Set(["/api/auth/login", "/api/auth/me"]);

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !SILENT_401.has(path)) window.dispatchEvent(new Event(UNAUTHENTICATED_EVENT));
    throw new ApiError(res.status, body);
  }
  return body as T;
}

export const getVersion = () => apiFetch<{ commit: string | null }>("/api/version");

export const login = (email: string, password: string) =>
  apiFetch<{ user: User }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
export const logout = () => apiFetch<void>("/api/auth/logout", { method: "POST" });
export const getMe = () => apiFetch<{ user: User }>("/api/auth/me");

export interface Schedule {
  id: number;
  name: string;
}

export const getMySchedules = () => apiFetch<{ schedules: Schedule[] }>("/api/schedules/mine");
export const createSlot = (scheduleId: number, startAt: string, endAt: string) =>
  apiFetch(`/api/schedules/${scheduleId}/slots`, { method: "POST", body: JSON.stringify({ startAt, endAt }) });
export interface SeriesResult {
  created: { id: number; startAt: string; endAt: string }[];
  skipped: { startAt: string; endAt: string; code: "SLOT_IN_PAST" | "SLOT_OVERLAP" }[];
}
export const createSlotSeries = (scheduleId: number, startAt: string, endAt: string, weeks: number) =>
  apiFetch<SeriesResult>(`/api/schedules/${scheduleId}/slots/series`, {
    method: "POST", body: JSON.stringify({ startAt, endAt, weeks }),
  });
export const updateSlot = (scheduleId: number, slotId: number, startAt: string, endAt: string) =>
  apiFetch<{ slot: { id: number; scheduleId: number; startAt: string; endAt: string } }>(
    `/api/schedules/${scheduleId}/slots/${slotId}`, { method: "PATCH", body: JSON.stringify({ startAt, endAt }) }
  );
export const removeSlot = (scheduleId: number, slotId: number) =>
  apiFetch<void>(`/api/schedules/${scheduleId}/slots/${slotId}`, { method: "DELETE" });

export interface SlotView {
  id: number;
  startAt: string;
  endAt: string;
  scheduleName: string;
  specialistName: string;
  specialistId: number;
}

export interface SlotFilters {
  specialistId?: number;
  from?: string;
  to?: string;
}

export interface SpecialistOption {
  id: number;
  name: string;
}

export type BookingStatus = "ACTIVE" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
export interface ScheduleBooking {
  id: number;
  status: BookingStatus;
  topic: string;
  customer: { id: number; name: string };
  slot: { id: number; startAt: string; endAt: string };
  cancelledBy: "CUSTOMER" | "STAFF" | null;
  cancelReason: string | null;
  outcomeAt: string | null;
}

export interface BookingFilters {
  status?: BookingStatus;
  from?: string;
  to?: string;
}

export interface Booking {
  id: number;
  status: string;
  topic: string;
  createdAt: string;
  cancelledBy?: "CUSTOMER" | "STAFF" | null;
  cancelReason?: string | null;
  outcomeAt?: string | null;
  slot: SlotView;
}

export const BOOKING_OVERLAP_MESSAGE = "You already have a booking at this time. Choose a different time or cancel the other booking first.";

function queryString(params: object) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") query.set(key, String(value));
  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
}

export const getAvailableSlots = (filters: SlotFilters = {}) =>
  apiFetch<{ slots: SlotView[] }>(`/api/slots/available${queryString(filters)}`);
export const getSpecialists = () => apiFetch<{ specialists: SpecialistOption[] }>("/api/specialists");
export const getScheduleBookings = (scheduleId: number, filters: BookingFilters = {}) =>
  apiFetch<{ bookings: ScheduleBooking[] }>(`/api/schedules/${scheduleId}/bookings${queryString(filters)}`);
export interface PopularityDay {
  date: string;
  bookings: number;
}
export const getBookingPopularity = () =>
  apiFetch<{ days: PopularityDay[]; totalBookings: number }>("/api/public/popularity");
export const createBooking = (slotId: number, topic: string) =>
  apiFetch<{ booking: Booking }>("/api/bookings", { method: "POST", body: JSON.stringify({ slotId, topic }) });

export const getMyBookings = () => apiFetch<{ bookings: Booking[] }>("/api/bookings/mine");
export const getBooking = (id: string) => apiFetch<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}`);
export const cancelBooking = (id: number) =>
  apiFetch<{ booking: Booking }>(`/api/bookings/${id}/cancel`, { method: "POST" });
export const rescheduleBooking = (id: number, slotId: number) =>
  apiFetch<{ booking: Booking }>(`/api/bookings/${id}/reschedule`, { method: "POST", body: JSON.stringify({ slotId }) });

export interface ScheduleSummary {
  scheduleId: number;
  from: string | null;
  to: string | null;
  slots: number;
  booked: number;
  cancelled: number;
  completed: number;
  noShow: number;
  utilisation: number | null;
}
export const getScheduleSummary = (scheduleId: number, range: { from?: string; to?: string } = {}) =>
  apiFetch<{ summary: ScheduleSummary }>(`/api/schedules/${scheduleId}/summary${queryString(range)}`);

export type BookingEventType = "CREATED" | "RESCHEDULED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
export interface BookingEvent {
  type: BookingEventType;
  actor: "CUSTOMER" | "STAFF" | null;
  at: string;
  from: { startAt: string; endAt: string } | null;
  to: { startAt: string; endAt: string } | null;
  reason: string | null;
}
export const getBookingHistory = (id: string) =>
  apiFetch<{ events: BookingEvent[] }>(`/api/bookings/${encodeURIComponent(id)}/history`);
export const getScheduleBookingHistory = (scheduleId: number, bookingId: number) =>
  apiFetch<{ events: BookingEvent[] }>(`/api/schedules/${scheduleId}/bookings/${bookingId}/history`);

export interface ScheduleSlot {
  id: number;
  startAt: string;
  endAt: string;
  booking: { id: number; status?: "ACTIVE" | "COMPLETED" | "NO_SHOW"; topic: string; customer: { id: number; name: string } } | null;
}

export const getScheduleSlots = (scheduleId: number) =>
  apiFetch<{ slots: ScheduleSlot[] }>(`/api/schedules/${scheduleId}/slots`);
export const cancelStaffBooking = (scheduleId: number, bookingId: number, reason: string) =>
  apiFetch<{ booking: { id: number; status: "CANCELLED"; slotId: number; cancelledBy: "STAFF"; cancelledAt: string; cancelReason: string } }>(
    `/api/schedules/${scheduleId}/bookings/${bookingId}/cancel`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );
export const recordBookingOutcome = (scheduleId: number, bookingId: number, outcome: "COMPLETED" | "NO_SHOW") =>
  apiFetch<{ booking: { id: number; status: "COMPLETED" | "NO_SHOW"; slotId: number; outcomeAt: string } }>(
    `/api/schedules/${scheduleId}/bookings/${bookingId}/outcome`,
    { method: "POST", body: JSON.stringify({ outcome }) },
  );

// A date and time from form inputs have no zone. All times in the product are Asia/Bangkok (SRS A-01).
export function bangkokToIso(date: string, time: string): string {
  return date && time ? new Date(`${date}T${time}:00+07:00`).toISOString() : "";
}

export function addMinutes(iso: string, minutes: number): string {
  return iso ? new Date(new Date(iso).getTime() + minutes * 60_000).toISOString() : "";
}

const ZONE = { timeZone: "Asia/Bangkok" } as const;
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { ...ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const DAY = new Intl.DateTimeFormat("en-GB", { ...ZONE, weekday: "short", day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("en-GB", { ...ZONE, hour: "2-digit", minute: "2-digit" });

export const dayKey = (iso: string) => DAY_KEY.format(new Date(iso));
export const formatDay = (iso: string) => DAY.format(new Date(iso));
export const formatTime = (iso: string) => TIME.format(new Date(iso));
export const formatRange = (startAt: string, endAt: string) =>
  `${formatDay(startAt)}, ${formatTime(startAt)} to ${formatTime(endAt)}`;

export function groupByDay<T extends { startAt: string }>(items: T[]): { key: string; label: string; items: T[] }[] {
  const days = new Map<string, { key: string; label: string; items: T[] }>();
  for (const item of items) {
    const key = dayKey(item.startAt);
    if (!days.has(key)) days.set(key, { key, label: formatDay(item.startAt), items: [] });
    days.get(key)!.items.push(item);
  }
  return [...days.values()];
}
