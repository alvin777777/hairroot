import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import BookingDetail from "../src/pages/BookingDetail.js";
import SchedulePage from "../src/pages/SchedulePage.js";

const pending = () => new Promise<never>(() => {});
const failing = () => Promise.reject(new Error("Server unavailable"));
// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

const first = { startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z" };
const second = { startAt: "2030-12-02T03:00:00.000Z", endAt: "2030-12-02T03:30:00.000Z" };
const event = (type: api.BookingEventType, extra: Partial<api.BookingEvent> = {}): api.BookingEvent => ({
  type, actor: "CUSTOMER", at: "2030-11-20T01:00:00.000Z", from: null, to: null, reason: null, ...extra,
});
const allEvents: api.BookingEvent[] = [
  event("CREATED", { to: first }),
  event("RESCHEDULED", { from: first, to: second, at: "2030-11-21T01:00:00.000Z" }),
  event("CANCELLED", { at: "2030-11-22T01:00:00.000Z" }),
  event("CANCELLED", { actor: "STAFF", reason: "Doctor unavailable", at: "2030-11-23T01:00:00.000Z" }),
  event("CANCELLED", { actor: null, at: "2030-11-24T01:00:00.000Z" }),
  event("COMPLETED", { actor: "STAFF", at: "2030-11-25T01:00:00.000Z" }),
  event("NO_SHOW", { actor: "STAFF", at: "2030-11-26T01:00:00.000Z" }),
];

const booking: api.Booking = {
  id: 7, status: "CANCELLED", topic: "Hairline review", createdAt: "2030-01-01T00:00:00.000Z",
  slot: { id: 11, ...second, scheduleName: "Consultation", specialistName: "Dr. One", specialistId: 1 },
};

function renderDetail() {
  vi.spyOn(api, "getBooking").mockResolvedValue({ booking });
  render(<MemoryRouter initialEntries={["/bookings/7"]}><Routes><Route path="/bookings/:id" element={<BookingDetail />} /></Routes></MemoryRouter>);
}

describe("T-108 booking history UI (AC-88)", () => {
  it("customer detail shows every event as a sentence, oldest first, with its Bangkok time", async () => {
    const history = vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: allEvents });
    renderDetail();
    const list = await screen.findByRole("list", { name: "History" });
    const items = within(list).getAllByRole("listitem").map((item) => item.textContent);
    expect(history).toHaveBeenCalledWith("7");
    expect(items).toEqual([
      expect.stringContaining(`Booked for ${api.formatRange(first.startAt, first.endAt)}`),
      expect.stringContaining(`Moved from ${api.formatRange(first.startAt, first.endAt)} to ${api.formatRange(second.startAt, second.endAt)}`),
      expect.stringContaining("Cancelled by you"),
      expect.stringContaining("Cancelled by the clinic: Doctor unavailable"),
      expect.stringMatching(/Cancelled$/),
      expect.stringContaining("Marked completed"),
      expect.stringContaining("Marked no-show"),
    ]);
    expect(items[0]).toContain(`${api.formatDay("2030-11-20T01:00:00.000Z")}, ${api.formatTime("2030-11-20T01:00:00.000Z")}`);
  });

  it("customer detail History: loading", async () => {
    vi.spyOn(api, "getBookingHistory").mockImplementation(pending);
    renderDetail();
    const section = await screen.findByRole("region", { name: "History" });
    expect(within(section).getByRole("status")).toHaveTextContent("Loading history");
  });

  it("customer detail History: empty", async () => {
    vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: [] });
    renderDetail();
    const section = await screen.findByRole("region", { name: "History" });
    expect(await within(section).findByText("No history recorded for this booking.")).toBeVisible();
  });

  it("customer detail History: error", async () => {
    vi.spyOn(api, "getBookingHistory").mockImplementation(failing);
    renderDetail();
    const section = await screen.findByRole("region", { name: "History" });
    expect(await within(section).findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(within(section).queryByRole("status")).not.toBeInTheDocument();
  });

  it("specialist Bookings row opens the same history inline, worded for the clinic", async () => {
    vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
    vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [] });
    vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [{
      id: 7, status: "CANCELLED", topic: "Hairline", customer: { id: 3, name: "C1" },
      slot: { id: 11, ...second }, cancelledBy: "CUSTOMER", cancelReason: null, outcomeAt: null,
    }] });
    const history = vi.spyOn(api, "getScheduleBookingHistory")
      .mockImplementationOnce(failing)
      .mockResolvedValue({ events: [allEvents[0], allEvents[2]] });
    const user = userEvent.setup();
    render(<SchedulePage />);
    const row = await screen.findByTestId("schedule-booking");
    await user.click(within(row).getByRole("button", { name: "History" }));
    expect(await within(row).findByRole("alert")).toHaveTextContent("Server unavailable");
    await user.click(within(row).getByRole("button", { name: "Hide history" }));
    await user.click(within(row).getByRole("button", { name: "History" }));
    const list = await within(row).findByRole("list", { name: "History" });
    expect(history).toHaveBeenLastCalledWith(5, 7);
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      expect.stringContaining(`Booked for ${api.formatRange(first.startAt, first.endAt)}`),
      expect.stringContaining("Cancelled by the customer"),
    ]);
  });
});
