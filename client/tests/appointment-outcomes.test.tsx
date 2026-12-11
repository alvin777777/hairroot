import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";
import BookingDetail from "../src/pages/BookingDetail.js";

const started: api.ScheduleSlot = {
  id: 11, startAt: "2020-12-01T02:00:00.000Z", endAt: "2020-12-01T02:30:00.000Z",
  booking: { id: 7, status: "ACTIVE", topic: "Started visit", customer: { id: 3, name: "C1" } },
};
const future: api.ScheduleSlot = {
  id: 12, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z",
  booking: { id: 8, status: "ACTIVE", topic: "Future visit", customer: { id: 3, name: "C1" } },
};
const completed: api.ScheduleSlot = {
  id: 13, startAt: "2020-12-02T02:00:00.000Z", endAt: "2020-12-02T02:30:00.000Z",
  booking: { id: 9, status: "COMPLETED", topic: "Done visit", customer: { id: 3, name: "C1" } },
};

function schedule(after?: api.ScheduleSlot[]) {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
  const load = vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: after ?? [started, future, completed] });
  if (after) load.mockResolvedValueOnce({ slots: [started, future, completed] });
  render(<SchedulePage />);
  return load;
}

// F-14: the booking detail also loads History; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: [] }); });
// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("T-92 appointment outcome UI", () => {
  it("offers both outcomes only for a started active booking and confirms success", async () => {
    const load = schedule([{ ...started, booking: { ...started.booking!, status: "COMPLETED" } }, future, completed]);
    const activeRow: api.ScheduleBooking = {
      id: 7, status: "ACTIVE", topic: "Started visit", customer: { id: 3, name: "C1" },
      slot: { id: 11, startAt: started.startAt, endAt: started.endAt },
      cancelledBy: null, cancelReason: null, outcomeAt: null,
    };
    const bookings = vi.spyOn(api, "getScheduleBookings")
      .mockResolvedValueOnce({ bookings: [activeRow] })
      .mockResolvedValueOnce({ bookings: [{ ...activeRow, status: "COMPLETED" }] });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ booking: { id: 7, status: "COMPLETED", slotId: 11, outcomeAt: "2026-12-03T00:00:00Z" } }),
    } as Response);
    const user = userEvent.setup();
    const rows = await screen.findAllByTestId("schedule-slot");
    expect(within(await screen.findByTestId("schedule-booking")).getByText("Active")).toBeVisible();
    const startedRow = rows.find((row) => row.textContent?.includes("Started visit"))!;
    expect(within(startedRow).getByRole("button", { name: "Completed" })).toBeVisible();
    expect(within(startedRow).getByRole("button", { name: "No-show" })).toBeVisible();
    for (const row of rows.filter((item) => item !== startedRow)) {
      expect(within(row).queryByRole("button", { name: "Completed" })).not.toBeInTheDocument();
    }
    await user.click(within(startedRow).getByRole("button", { name: "Completed" }));
    expect(confirm).toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining("/schedules/5/bookings/7/outcome"), expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText("Outcome recorded.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
    expect(bookings).toHaveBeenCalledTimes(2);
    expect(within(screen.getByTestId("schedule-booking")).getByText("Completed")).toBeVisible();
    expect(within((await screen.findAllByTestId("schedule-slot"))[0]).getByText("Completed")).toBeVisible();
  });

  it("refreshes Bookings after recording No-show", async () => {
    const load = schedule([{ ...started, booking: { ...started.booking!, status: "NO_SHOW" } }, future, completed]);
    const activeRow: api.ScheduleBooking = {
      id: 7, status: "ACTIVE", topic: "Started visit", customer: { id: 3, name: "C1" },
      slot: { id: 11, startAt: started.startAt, endAt: started.endAt },
      cancelledBy: null, cancelReason: null, outcomeAt: null,
    };
    const bookings = vi.spyOn(api, "getScheduleBookings")
      .mockResolvedValueOnce({ bookings: [activeRow] })
      .mockResolvedValueOnce({ bookings: [{ ...activeRow, status: "NO_SHOW" }] });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true, status: 200, json: async () => ({ booking: { id: 7, status: "NO_SHOW" } }),
    } as Response);
    const user = userEvent.setup();
    expect(within(await screen.findByTestId("schedule-booking")).getByText("Active")).toBeVisible();
    const row = (await screen.findAllByTestId("schedule-slot")).find((item) => item.textContent?.includes("Started visit"))!;
    await user.click(within(row).getByRole("button", { name: "No-show" }));
    expect(await screen.findByText("Outcome recorded.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
    expect(bookings).toHaveBeenCalledTimes(2);
    expect(within(screen.getByTestId("schedule-booking")).getByText("No-show")).toBeVisible();
  });

  it("reloads the schedule and shows the message when another outcome won", async () => {
    const load = schedule();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, status: 409,
      json: async () => ({ code: "BOOKING_NOT_ACTIVE", error: "This booking is no longer active." }) } as Response);
    const user = userEvent.setup();
    const row = (await screen.findAllByTestId("schedule-slot")).find((item) => item.textContent?.includes("Started visit"))!;
    await user.click(within(row).getByRole("button", { name: "No-show" }));
    expect(await screen.findByText("This booking is no longer active.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shows No-show on customer detail without change actions", async () => {
    vi.spyOn(api, "getBooking").mockResolvedValue({ booking: {
      id: 7, status: "NO_SHOW", topic: "Started visit", createdAt: "2020-12-01T01:00:00Z",
      outcomeAt: "2020-12-01T02:30:00Z",
      slot: { id: 11, startAt: started.startAt, endAt: started.endAt, scheduleName: "Consultation", specialistName: "Dr. One", specialistId: 1 },
    } as api.Booking });
    render(<MemoryRouter initialEntries={["/bookings/7"]}><Routes><Route path="/bookings/:id" element={<BookingDetail />} /></Routes></MemoryRouter>);
    expect(await screen.findByText("No-show")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Change time" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();
  });
});
