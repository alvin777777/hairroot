import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";

const free: api.ScheduleSlot = {
  id: 11, startAt: "2030-12-01T02:00:00.000Z", endAt: "2030-12-01T02:30:00.000Z", booking: null,
};
const booked: api.ScheduleSlot = {
  id: 12, startAt: "2030-12-02T02:00:00.000Z", endAt: "2030-12-02T02:30:00.000Z",
  booking: { id: 7, topic: "Hairline", customer: { id: 3, name: "Customer" } },
};
const past: api.ScheduleSlot = {
  id: 13, startAt: "2020-12-01T02:00:00.000Z", endAt: "2020-12-01T02:30:00.000Z", booking: null,
};

function setup(slots = [free, booked, past]) {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleBookings").mockResolvedValue({ bookings: [] });
  const load = vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots });
  render(<SchedulePage />);
  return load;
}

// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("T-68 specialist slot maintenance UI", () => {
  it("offers actions only on future free slots and confirms removal", async () => {
    const load = setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, status: 204 } as Response);
    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const user = userEvent.setup();
    const rows = await screen.findAllByTestId("schedule-slot");
    expect(within(rows[0]).getByRole("button", { name: "Edit" })).toBeVisible();
    expect(within(rows[0]).getByRole("button", { name: "Remove" })).toBeVisible();
    for (const row of rows.slice(1)) {
      expect(within(row).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
      expect(within(row).queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    }
    await user.click(within(rows[0]).getByRole("button", { name: "Remove" }));
    expect(fetchSpy).not.toHaveBeenCalled();
    await user.click(within(rows[0]).getByRole("button", { name: "Remove" }));
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining("/schedules/5/slots/11"), expect.objectContaining({ method: "DELETE" }));
    expect(await screen.findByText("Time removed.")).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps the edit form open and shows an API conflict", async () => {
    setup([free]);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, status: 409, json: async () => ({ code: "SLOT_BOOKED", error: "This time is booked. Cancel the booking first." }) } as Response);
    const user = userEvent.setup();
    const row = await screen.findByTestId("schedule-slot");
    await user.click(within(row).getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Edit date")).toHaveValue("2030-12-01");
    expect(screen.getByLabelText("Edit start time")).toHaveValue("09:00");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This time is booked. Cancel the booking first.");
    expect(screen.getByLabelText("Edit date")).toBeVisible();
  });
});
