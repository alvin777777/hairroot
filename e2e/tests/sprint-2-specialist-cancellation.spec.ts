import { expect, test, type Page } from "@playwright/test";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("T-85 specialist cancels a booking with a reason the customer can read", async ({ page }) => {
  const future = new Date(Date.now() + 40 * 86_400_000);
  const localDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(future);
  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short",
  }).format(future);
  const time = "16:10";

  await signIn(page, "specialist.somchai@hairroot.test");
  await expect(page).toHaveURL(/\/schedule$/);
  await page.getByLabel("Service").selectOption({ label: "Hair transplant consultation" });
  await page.getByLabel("Date").fill(localDate);
  await page.getByLabel(/Start time/).fill(time);
  await page.getByLabel("Duration").selectOption("30");
  await page.getByRole("button", { name: "Add time" }).click();
  await expect(page.getByText("Time added.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, "customer.anan@hairroot.test");
  await page.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  await page.getByRole("group", { name: "Choose a day" }).getByRole("button", { name: dayLabel, exact: true }).click();
  await page.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: time, exact: true }).click();
  await page.getByLabel("What would you like to discuss?").fill("Clinic cancellation E2E");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page).toHaveURL(/\/bookings\/\d+$/);
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, "specialist.somchai@hairroot.test");
  await page.getByLabel("Service").selectOption({ label: "Hair transplant consultation" });
  const scheduleDay = page.locator("section").filter({ has: page.getByRole("heading", { name: dayLabel, exact: true }) });
  const row = scheduleDay.getByTestId("schedule-slot").filter({ hasText: "Clinic cancellation E2E" });
  await expect(row.getByRole("button", { name: "Cancel booking" })).toBeVisible({ timeout: 5_000 });
  await row.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByLabel("Reason").fill("Doctor unavailable");
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Booking cancelled. The customer can see your reason.")).toBeVisible();
  await expect(scheduleDay.getByTestId("schedule-slot").filter({ hasText: time })).toContainText("Available");
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, "customer.anan@hairroot.test");
  await page.getByRole("link", { name: "My bookings" }).click();
  const booking = page.getByTestId("booking").filter({ hasText: "Clinic cancellation E2E" });
  await expect(booking).toContainText("Cancelled by the clinic");
  await booking.click();
  await expect(page.getByTestId("booking-detail")).toContainText("Cancelled by the clinic");
  await expect(page.getByTestId("booking-detail")).toContainText("Doctor unavailable");
});
