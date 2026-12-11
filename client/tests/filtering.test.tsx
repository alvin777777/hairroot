import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";
import SlotsPage from "../src/pages/SlotsPage.js";

const available: api.SlotView[] = [{
  id: 10, specialistId: 1, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z",
  scheduleName: "Consultation", specialistName: "Dr. One",
}];

// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("F-12 filtering UI", () => {
  it("T-98 applies customer filters to the server and clears them", async () => {
    const getSlots = vi.spyOn(api, "getAvailableSlots").mockResolvedValue({ slots: available });
    vi.spyOn(api, "getSpecialists").mockResolvedValue({ specialists: [{ id: 1, name: "Dr. One" }] });
    const user = userEvent.setup();
    render(<MemoryRouter><SlotsPage /></MemoryRouter>);
    await screen.findByText("Consultation");
    await user.selectOptions(screen.getByLabelText("Specialist"), "1");
    await user.type(screen.getByLabelText("From"), "2030-12-01");
    await user.type(screen.getByLabelText("To"), "2030-12-03");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Consultation");
    expect(getSlots).toHaveBeenLastCalledWith({ specialistId: 1, from: "2030-12-01", to: "2030-12-03" });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(getSlots).toHaveBeenLastCalledWith({});
  });

  it("T-98 shows the filtered empty state", async () => {
    const getSlots = vi.spyOn(api, "getAvailableSlots").mockResolvedValueOnce({ slots: available }).mockResolvedValueOnce({ slots: [] });
    vi.spyOn(api, "getSpecialists").mockResolvedValue({ specialists: [] });
    const user = userEvent.setup();
    render(<MemoryRouter><SlotsPage /></MemoryRouter>);
    await screen.findByText("Consultation");
    await user.type(screen.getByLabelText("From"), "2030-12-02");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("No times match these filters.")).toBeVisible();
    expect(getSlots).toHaveBeenLastCalledWith({ from: "2030-12-02" });
  });

  it("T-98 shows server validation under the matching filter field", async () => {
    const getSlots = vi.spyOn(api, "getAvailableSlots")
      .mockResolvedValueOnce({ slots: available })
      .mockRejectedValueOnce(new api.ApiError(400, { fields: { from: "From date must be on or before To date." } }));
    vi.spyOn(api, "getSpecialists").mockResolvedValue({ specialists: [] });
    const user = userEvent.setup();
    render(<MemoryRouter><SlotsPage /></MemoryRouter>);
    await screen.findByText("Consultation");
    await user.type(screen.getByLabelText("From"), "2030-12-02");
    await user.type(screen.getByLabelText("To"), "2030-12-01");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("From date must be on or before To date.")).toBeVisible();
    expect(screen.getByText("Fix the highlighted filters to load available times.")).toBeVisible();
    expect(screen.queryByText("Loading available times…")).not.toBeInTheDocument();
    expect(screen.queryByText("No times match these filters.")).not.toBeInTheDocument();
    expect(getSlots).toHaveBeenLastCalledWith({ from: "2030-12-02", to: "2030-12-01" });
  });

  it("T-99 filters and displays schedule booking history with cancellation reason", async () => {
    vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
    vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [] });
    const getBookings = vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [{
      id: 21, status: "CANCELLED", topic: "Follow-up", customer: { id: 7, name: "Customer One" },
      slot: { id: 31, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z" },
      cancelledBy: "STAFF", cancelReason: "Clinic unavailable", outcomeAt: null,
    }] });
    const user = userEvent.setup();
    render(<SchedulePage />);
    expect(await screen.findByText("Clinic cancellation reason: Clinic unavailable")).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Status"), "CANCELLED");
    await user.type(screen.getByLabelText("From"), "2030-12-01");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(getBookings).toHaveBeenLastCalledWith(5, { status: "CANCELLED", from: "2030-12-01" });
  });

  it("T-99 clears the booking loading state and explains invalid date filters", async () => {
    vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
    vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [] });
    const getBookings = vi.spyOn(api, "getScheduleBookings")
      .mockResolvedValueOnce({ bookings: [] })
      .mockRejectedValueOnce(new api.ApiError(400, { fields: { from: "From date must be on or before To date." } }));
    const user = userEvent.setup();
    render(<SchedulePage />);
    await screen.findByText("No bookings match these filters.");
    await user.type(screen.getByLabelText("From"), "2030-12-03");
    await user.type(screen.getByLabelText("To"), "2030-12-01");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("From date must be on or before To date.")).toBeVisible();
    expect(screen.getByText("Fix the highlighted filters to load bookings.")).toBeVisible();
    expect(screen.queryByText("Loading bookings…")).not.toBeInTheDocument();
    expect(screen.queryByText("No bookings match these filters.")).not.toBeInTheDocument();
    expect(getBookings).toHaveBeenLastCalledWith(5, { from: "2030-12-03", to: "2030-12-01" });
  });
});
