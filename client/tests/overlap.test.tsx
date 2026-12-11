import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import BookingDetail from "../src/pages/BookingDetail.js";
import SlotsPage from "../src/pages/SlotsPage.js";

const message = "You already have a booking at this time. Choose a different time or cancel the other booking first.";
const first: api.SlotView = {
  id: 11, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z",
  scheduleName: "Consultation", specialistName: "Dr. One", specialistId: 1,
};
const alternative: api.SlotView = {
  id: 12, startAt: "2030-12-02T02:00:00.000Z", endAt: "2030-12-02T02:30:00.000Z",
  scheduleName: "Follow-up", specialistName: "Dr. Two", specialistId: 2,
};
const booking: api.Booking = { id: 7, status: "ACTIVE", topic: "Hairline review", createdAt: "2030-01-01T00:00:00.000Z", slot: first };

// F-14: the booking detail also loads History; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: [] }); });
afterEach(() => vi.restoreAllMocks());

describe("T-60 overlap feedback", () => {
  it("keeps the typed topic and clears the selection on the booking page", async () => {
    const available = vi.spyOn(api, "getAvailableSlots").mockResolvedValue({ slots: [alternative] });
    vi.spyOn(api, "getSpecialists").mockResolvedValue({ specialists: [] });
    vi.spyOn(api, "createBooking").mockRejectedValue(new api.ApiError(409, {
      code: "BOOKING_OVERLAP", error: "You already have a booking at this time.",
    }));
    const user = userEvent.setup();
    render(<MemoryRouter><SlotsPage /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /Follow-up.*Dr\. Two/ }));
    await user.click(within(screen.getByRole("group", { name: "Choose a time" })).getByRole("button", { name: "09:00" }));
    await user.type(screen.getByLabelText(/discuss/i), "Keep this topic");
    await user.click(screen.getByRole("button", { name: "Confirm booking" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(available).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Confirm booking" })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "Choose a time" })).getByRole("button", { name: "09:00" }));
    expect(screen.getByLabelText(/discuss/i)).toHaveValue("Keep this topic");
  });

  it("keeps the original booking time and picker open after a failed move", async () => {
    vi.spyOn(api, "getBooking").mockResolvedValue({ booking });
    vi.spyOn(api, "getAvailableSlots").mockResolvedValue({ slots: [alternative] });
    vi.spyOn(api, "rescheduleBooking").mockRejectedValue(new api.ApiError(409, {
      code: "BOOKING_OVERLAP", error: "You already have a booking at this time.",
    }));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/bookings/7"]}><Routes><Route path="/bookings/:id" element={<BookingDetail />} /></Routes></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Change time" }));
    await user.selectOptions(await screen.findByRole("combobox", { name: "Available time" }), "12");
    await user.click(screen.getByRole("button", { name: "Confirm change" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByTestId("booking-detail")).toHaveTextContent("Dr. One");
    expect(screen.getByRole("combobox", { name: "Available time" })).toBeVisible();
  });
});
