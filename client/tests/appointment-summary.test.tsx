import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";

afterEach(() => vi.restoreAllMocks());

const figures = (extra: Partial<api.ScheduleSummary> = {}): api.ScheduleSummary => ({
  scheduleId: 5, from: null, to: null, slots: 6, booked: 2, cancelled: 2, completed: 1, noShow: 1, utilisation: 0.667, ...extra,
});
const started: api.ScheduleSlot = {
  id: 11, startAt: "2020-12-01T02:00:00.000Z", endAt: "2020-12-01T02:30:00.000Z",
  booking: { id: 7, status: "ACTIVE", topic: "Started visit", customer: { id: 3, name: "C1" } },
};

function renderPage(summary: () => Promise<{ summary: api.ScheduleSummary }>) {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [started] });
  vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
  const spy = vi.spyOn(api, "getScheduleSummary").mockImplementation(summary);
  render(<SchedulePage />);
  return spy;
}
const panel = () => screen.findByRole("region", { name: "Summary" });
const figure = (region: HTMLElement, label: string) => within(region).getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

describe("T-114 appointment summary panel (AC-91, AC-93)", () => {
  it("shows the five figures and utilisation as a percentage", async () => {
    const spy = renderPage(async () => ({ summary: figures() }));
    const region = await panel();
    await within(region).findByText("66.7%");
    expect(spy).toHaveBeenCalledWith(5, {});
    expect([figure(region, "Slots"), figure(region, "Booked"), figure(region, "Cancelled"), figure(region, "Completed"), figure(region, "No-show"), figure(region, "Utilisation")])
      .toEqual(["6", "2", "2", "1", "1", "66.7%"]);
  });

  it("shows No slots in this period when utilisation is null", async () => {
    renderPage(async () => ({ summary: figures({ slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null }) }));
    const region = await panel();
    expect(await within(region).findByText("No slots in this period")).toBeVisible();
    expect(within(region).queryByText(/%$/)).not.toBeInTheDocument();
  });

  it("shows loading, then the error state", async () => {
    let reject!: (err: Error) => void;
    renderPage(() => new Promise((_resolve, r) => { reject = r; }));
    const region = await panel();
    expect(within(region).getByRole("status")).toHaveTextContent("Loading summary");
    reject(new Error("Server unavailable"));
    expect(await within(region).findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(within(region).queryByRole("status")).not.toBeInTheDocument();
  });

  it("uses the Bookings date range and reloads after an outcome is recorded", async () => {
    const spy = renderPage(async () => ({ summary: figures() }));
    spy.mockResolvedValueOnce({ summary: figures() })
      .mockResolvedValueOnce({ summary: figures({ from: "2030-12-01", to: "2030-12-03", slots: 2, booked: 1, completed: 0, noShow: 0, cancelled: 0, utilisation: 0.5 }) })
      .mockResolvedValueOnce({ summary: figures({ from: "2030-12-01", to: "2030-12-03", slots: 2, booked: 0, completed: 1, noShow: 0, cancelled: 0, utilisation: 0.5 }) });
    const user = userEvent.setup();
    const region = await panel();
    await within(region).findByText("66.7%");
    await user.type(screen.getByLabelText("From"), "2030-12-01");
    await user.type(screen.getByLabelText("To"), "2030-12-03");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await within(region).findByText("50.0%")).toBeVisible();
    expect(spy).toHaveBeenLastCalledWith(5, { from: "2030-12-01", to: "2030-12-03" });
    expect(figure(region, "Booked")).toBe("1");

    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(api, "recordBookingOutcome").mockResolvedValue({ booking: { id: 7, status: "COMPLETED", slotId: 11, outcomeAt: "2030-01-01T00:00:00Z" } });
    await user.click(screen.getByRole("button", { name: "Completed" }));
    expect(await screen.findByText("Outcome recorded.")).toBeVisible();
    await vi.waitFor(() => expect(figure(region, "Completed")).toBe("1"));
    expect(figure(region, "Booked")).toBe("0");
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
