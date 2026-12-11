import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import MyBookings from "../src/pages/MyBookings.js";
import SchedulePage from "../src/pages/SchedulePage.js";
import SlotsPage from "../src/pages/SlotsPage.js";

const pending = () => new Promise<never>(() => {});
const failing = () => Promise.reject(new Error("Server unavailable"));
const show = (ui: JSX.Element) => render(<MemoryRouter>{ui}</MemoryRouter>);
// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("T-26 data screen states (AC-26)", () => {
  it("slot list shows loading, empty, and error states", async () => {
    const spy = vi.spyOn(api, "getAvailableSlots").mockImplementation(pending);
    vi.spyOn(api, "getSpecialists").mockResolvedValue({ specialists: [] });
    const first = show(<SlotsPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading available times");
    first.unmount();

    spy.mockResolvedValue({ slots: [] });
    const second = show(<SlotsPage />);
    expect(await screen.findByText(/No times are available/)).toBeInTheDocument();
    second.unmount();

    spy.mockImplementation(failing);
    show(<SlotsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  });

  it("booking list shows loading, empty, and error states", async () => {
    const spy = vi.spyOn(api, "getMyBookings").mockImplementation(pending);
    const first = show(<MyBookings />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your bookings");
    first.unmount();

    spy.mockResolvedValue({ bookings: [] });
    const second = show(<MyBookings />);
    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument();
    second.unmount();

    spy.mockImplementation(failing);
    show(<MyBookings />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  });

  it("schedule screen shows loading, empty, and error states", async () => {
    const schedules = vi.spyOn(api, "getMySchedules").mockImplementation(pending);
    const slots = vi.spyOn(api, "getScheduleSlots");
    vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
    const first = show(<SchedulePage />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading schedules");
    first.unmount();

    schedules.mockResolvedValue({ schedules: [{ id: 1, name: "Consultation" }] });
    slots.mockResolvedValue({ slots: [] });
    const second = show(<SchedulePage />);
    expect(await screen.findByText(/No slots on this schedule yet/)).toBeInTheDocument();
    second.unmount();

    slots.mockImplementation(failing);
    show(<SchedulePage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  });
});

describe("Lab 7 BR-03 duration options", () => {
  it("offers only new-slot durations from 30 through 120 minutes", async () => {
    vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 1, name: "Consultation" }] });
    vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [] });

    show(<SchedulePage />);
    const duration = await screen.findByLabelText("Duration");
    expect(duration).toHaveValue("30");
    expect(screen.queryByRole("option", { name: "15 minutes" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "30 minutes" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "120 minutes" })).toBeInTheDocument();
  });
});
