import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import BookingDetail from "../src/pages/BookingDetail.js";
import SchedulePage from "../src/pages/SchedulePage.js";

const pending = () => new Promise<never>(() => {});
const failing = () => Promise.reject(new Error("Server unavailable"));
beforeEach(() => { vi.spyOn(api, "getBookingHistory").mockResolvedValue({ events: [] }); });
// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

const active: api.Booking = {
  id: 7, status: "ACTIVE", topic: "Hairline review", createdAt: "2030-01-01T00:00:00.000Z",
  slot: { id: 11, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z", scheduleName: "Consultation", specialistName: "Dr. One", specialistId: 1 },
};

async function openPicker() {
  vi.spyOn(api, "getBooking").mockResolvedValue({ booking: active });
  render(<MemoryRouter initialEntries={["/bookings/7"]}><Routes><Route path="/bookings/:id" element={<BookingDetail />} /></Routes></MemoryRouter>);
  await userEvent.setup().click(await screen.findByRole("button", { name: "Change time" }));
  return screen.getByRole("region", { name: "Change booking time" });
}

const freeSlot: api.ScheduleSlot = { id: 21, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z", booking: null };
const bookedSlot: api.ScheduleSlot = {
  id: 22, startAt: "2030-12-02T02:00:00.000Z", endAt: "2030-12-02T02:30:00.000Z",
  booking: { id: 9, status: "ACTIVE", topic: "Scalp check", customer: { id: 3, name: "C1" } },
} as api.ScheduleSlot;

function renderSchedule(slots: api.ScheduleSlot[] = [freeSlot, bookedSlot]) {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
  const load = vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots });
  render(<SchedulePage />);
  return load;
}

describe("T-115 Sprint 2 data views show loading, empty and error states (AC-94)", () => {
  it("change-time picker: loading", async () => {
    vi.spyOn(api, "getAvailableSlots").mockImplementation(pending);
    const picker = await openPicker();
    expect(within(picker).getByRole("status")).toHaveTextContent("Loading available times");
    expect(within(picker).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(picker).queryByText("No other times are available.")).not.toBeInTheDocument();
  });

  it("change-time picker: empty (only the current time is open)", async () => {
    vi.spyOn(api, "getAvailableSlots").mockResolvedValue({ slots: [{ ...active.slot }] });
    const picker = await openPicker();
    expect(await within(picker).findByText("No other times are available.")).toBeVisible();
    expect(within(picker).queryByRole("status")).not.toBeInTheDocument();
    expect(within(picker).queryByLabelText("Available time")).not.toBeInTheDocument();
  });

  it("change-time picker: error, with a retry that loads the times", async () => {
    vi.spyOn(api, "getAvailableSlots")
      .mockImplementationOnce(failing)
      .mockResolvedValue({ slots: [{ id: 12, startAt: "2030-12-02T02:00:00.000Z", endAt: "2030-12-02T02:30:00.000Z", scheduleName: "Follow-up", specialistName: "Dr. Two", specialistId: 2 }] });
    const picker = await openPicker();
    expect(await within(picker).findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(within(picker).queryByRole("status")).not.toBeInTheDocument();
    await userEvent.setup().click(within(picker).getByRole("button", { name: "Try again" }));
    expect(await within(picker).findByLabelText("Available time")).toBeVisible();
    expect(within(picker).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("My schedule edit form: saving state, then the error under the row", async () => {
    renderSchedule();
    let reject!: (err: Error) => void;
    vi.spyOn(api, "updateSlot").mockImplementation(() => new Promise((_resolve, r) => { reject = r; }));
    const user = userEvent.setup();
    const row = (await screen.findAllByTestId("schedule-slot"))[0];
    await user.click(within(row).getByRole("button", { name: "Edit" }));
    await user.click(within(row).getByRole("button", { name: "Save changes" }));
    expect(within(row).getByRole("button", { name: "Saving…" })).toBeDisabled();
    reject(new Error("Server unavailable"));
    expect(await within(row).findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(within(row).getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

  it("My schedule series form: saving state, then the error", async () => {
    renderSchedule();
    let reject!: (err: Error) => void;
    vi.spyOn(api, "createSlotSeries").mockImplementation(() => new Promise((_resolve, r) => { reject = r; }));
    const user = userEvent.setup();
    await screen.findAllByTestId("schedule-slot");
    await user.type(screen.getByLabelText("Date"), "2030-12-10");
    await user.type(screen.getByLabelText("Start time (Bangkok)"), "10:00");
    await user.click(screen.getByLabelText("Repeat weekly"));
    await user.click(screen.getByRole("button", { name: "Add 4 weekly times" }));
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    reject(new Error("Server unavailable"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  });

  it("My schedule series form: empty result explains that nothing was added", async () => {
    renderSchedule();
    vi.spyOn(api, "createSlotSeries").mockResolvedValue({
      created: [],
      skipped: [{ startAt: "2030-12-10T03:00:00.000Z", endAt: "2030-12-10T03:30:00.000Z", code: "SLOT_OVERLAP" }],
    });
    const user = userEvent.setup();
    await screen.findAllByTestId("schedule-slot");
    await user.type(screen.getByLabelText("Date"), "2030-12-10");
    await user.type(screen.getByLabelText("Start time (Bangkok)"), "10:00");
    await user.click(screen.getByLabelText("Repeat weekly"));
    await user.clear(screen.getByLabelText("Number of weeks"));
    await user.type(screen.getByLabelText("Number of weeks"), "2");
    await user.click(screen.getByRole("button", { name: "Add 2 weekly times" }));
    expect(await screen.findByText("Added 0 of 2 times.")).toBeVisible();
    expect(screen.getByText("No times were added. See the skipped dates below.")).toBeVisible();
    expect(within(screen.getByRole("list", { name: "Skipped weekly times" })).getByText(/Overlaps another slot/)).toBeVisible();
  });

  it("My schedule cancel form: saving state, then the error", async () => {
    renderSchedule();
    let reject!: (err: Error) => void;
    vi.spyOn(api, "cancelStaffBooking").mockImplementation(() => new Promise((_resolve, r) => { reject = r; }));
    const user = userEvent.setup();
    const row = (await screen.findAllByTestId("schedule-slot"))[1];
    await user.click(within(row).getByRole("button", { name: "Cancel booking" }));
    await user.type(within(row).getByLabelText("Reason"), "Doctor unavailable");
    await user.click(within(row).getByRole("button", { name: "Confirm cancellation" }));
    expect(within(row).getByRole("button", { name: "Cancelling…" })).toBeDisabled();
    reject(new Error("Server unavailable"));
    expect(await within(row).findByRole("alert")).toHaveTextContent("Server unavailable");
  });
});
