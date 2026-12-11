import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/api.js";
import SchedulePage from "../src/pages/SchedulePage.js";

function setup() {
  vi.spyOn(api, "getMySchedules").mockResolvedValue({ schedules: [{ id: 5, name: "Consultation" }] });
  vi.spyOn(api, "getScheduleSlots").mockResolvedValue({ slots: [] });
  render(<SchedulePage />);
}

// F-15: My schedule also loads the Summary; these tests are about other behaviour.
beforeEach(() => { vi.spyOn(api, "getScheduleSummary").mockResolvedValue({ summary: { scheduleId: 5, from: null, to: null, slots: 0, booked: 0, cancelled: 0, completed: 0, noShow: 0, utilisation: null } }); });
afterEach(() => vi.restoreAllMocks());

describe("T-76 weekly series form", () => {
  it("shows the created/skipped summary after a partial success", async () => {
    setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({
        created: [
          { id: 1, startAt: "2030-12-01T03:00:00.000Z", endAt: "2030-12-01T04:00:00.000Z" },
          { id: 2, startAt: "2030-12-15T03:00:00.000Z", endAt: "2030-12-15T04:00:00.000Z" },
          { id: 3, startAt: "2030-12-22T03:00:00.000Z", endAt: "2030-12-22T04:00:00.000Z" },
        ],
        skipped: [{ startAt: "2030-12-08T03:00:00.000Z", endAt: "2030-12-08T04:00:00.000Z", code: "SLOT_OVERLAP" }],
      }),
    } as Response);
    const user = userEvent.setup();
    await screen.findByLabelText("Service");
    await user.click(screen.getByRole("checkbox", { name: "Repeat weekly" }));
    await user.clear(screen.getByLabelText("Number of weeks"));
    await user.type(screen.getByLabelText("Number of weeks"), "4");
    await user.type(screen.getByLabelText("Date"), "2030-12-01");
    await user.type(screen.getByLabelText("Start time (Bangkok)"), "10:00");
    await user.click(screen.getByRole("button", { name: "Add 4 weekly times" }));
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining("/schedules/5/slots/series"), expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText("Added 3 of 4 times.")).toBeVisible();
    expect(screen.getByText(/Overlaps another slot/)).toBeVisible();
  });

  it("shows a 400 weeks error below its field without an added summary", async () => {
    setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false, status: 400,
      json: async () => ({ code: "VALIDATION_ERROR", error: "Invalid weeks", fields: { weeks: "Choose 2 to 12 weeks." } }),
    } as Response);
    const user = userEvent.setup();
    await screen.findByLabelText("Service");
    await user.click(screen.getByRole("checkbox", { name: "Repeat weekly" }));
    await user.type(screen.getByLabelText("Date"), "2030-12-01");
    await user.type(screen.getByLabelText("Start time (Bangkok)"), "10:00");
    await user.click(screen.getByRole("button", { name: "Add 4 weekly times" }));
    expect(await screen.findByText("Choose 2 to 12 weeks.")).toBeVisible();
    expect(screen.queryByText(/Added \d+ of \d+ times/)).not.toBeInTheDocument();
  });
});
