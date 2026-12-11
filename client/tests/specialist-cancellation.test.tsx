import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";
import BookingDetail from "../src/pages/BookingDetail.js";

const future = {
  id: 11, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T03:00:00.000Z",
  booking: { id: 7, topic: "Hairline", customer: { id: 3, name: "Customer" } },
};
const started = {
  id: 12, startAt: "2020-12-01T02:00:00.000Z", endAt: "2020-12-01T03:00:00.000Z",
  booking: { id: 8, topic: "Old visit", customer: { id: 3, name: "Customer" } },
};

function schedule(nextSlots?: api.ScheduleSlot[]) {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
  const load = vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: nextSlots ?? [future, started] });
  if (nextSlots) load.mockResolvedValueOnce({ slots: [future, started] });
  render(<SchedulePage />);
  return load;
}

// F-14: the booking detail also loads History; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: [] }); });
// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("T-84 specialist cancellation UI", () => {
  it("offers cancellation only for an upcoming booking and shows its saved success", async () => {
    const load = schedule([{ ...future, booking: null }, started]);
    const activeRow: api.ScheduleBooking = {
      id: 7, status: "ACTIVE", topic: "Hairline", customer: { id: 3, name: "Customer" },
      slot: { id: 11, startAt: future.startAt, endAt: future.endAt },
      cancelledBy: null, cancelReason: null, outcomeAt: null,
    };
    const bookings = vi.spyOn(api, "getScheduleBookings")
      .mockResolvedValueOnce({ bookings: [activeRow] })
      .mockResolvedValueOnce({ bookings: [{ ...activeRow, status: "CANCELLED", cancelledBy: "STAFF", cancelReason: "Doctor unavailable" }] });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ booking: { id: 7, status: "CANCELLED", slotId: 11, cancelledBy: "STAFF", cancelledAt: "2030-01-01T00:00:00Z", cancelReason: "Doctor unavailable" } }),
    } as Response);
    const user = userEvent.setup();
    const rows = await screen.findAllByTestId("schedule-slot");
    expect(within(await screen.findByTestId("schedule-booking")).getByText("Active")).toBeVisible();
    expect(within(rows[1]).queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();
    await user.click(within(rows[0]).getByRole("button", { name: "Cancel booking" }));
    await user.type(screen.getByLabelText("Reason"), "Doctor unavailable");
    await user.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining("/schedules/5/bookings/7/cancel"), expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText("Booking cancelled. The customer can see your reason.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
    expect(bookings).toHaveBeenCalledTimes(2);
    expect(within(screen.getByTestId("schedule-booking")).getByText("Cancelled")).toBeVisible();
    expect(await screen.findByText("Available")).toBeVisible();
  });

  it("keeps reason validation under the field, then reloads on a conflict", async () => {
    const load = schedule();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ code: "VALIDATION_ERROR", fields: { reason: "Enter 3 to 200 characters." } }) } as Response)
      .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ code: "BOOKING_NOT_ACTIVE", error: "This booking is no longer active." }) } as Response);
    const user = userEvent.setup();
    const row = (await screen.findAllByTestId("schedule-slot"))[0];
    await user.click(within(row).getByRole("button", { name: "Cancel booking" }));
    await user.type(screen.getByLabelText("Reason"), "ab");
    await user.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(await screen.findByText("Enter 3 to 200 characters.")).toBeVisible();
    await user.clear(screen.getByLabelText("Reason"));
    await user.type(screen.getByLabelText("Reason"), "Doctor unavailable");
    await user.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(await screen.findByText("This booking is no longer active.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shows the clinic reason in customer detail and removes change actions", async () => {
    const cancelled = {
      id: 7, status: "CANCELLED", topic: "Hairline", createdAt: "2030-01-01T00:00:00Z",
      cancelledBy: "STAFF", cancelReason: "Doctor unavailable", cancelledAt: "2030-01-02T00:00:00Z",
      slot: { id: 11, startAt: future.startAt, endAt: future.endAt, scheduleName: "Consultation", specialistName: "Dr. One", specialistId: 1 },
    } as api.Booking;
    vi.spyOn(api, "getBooking").mockResolvedValue({ booking: cancelled });
    render(<MemoryRouter initialEntries={["/bookings/7"]}><Routes><Route path="/bookings/:id" element={<BookingDetail />} /></Routes></MemoryRouter>);
    expect(await screen.findByText("Cancelled by the clinic")).toBeVisible();
    expect(screen.getByText("Reason:")).toBeVisible();
    expect(screen.getByText("Doctor unavailable")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Change time" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();
  });
});
