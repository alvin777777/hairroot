import { expect, test, type Page } from "@playwright/test";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("T-61 overlapping slots on different schedules cannot both be booked by one customer", async ({ page }) => {
  const future = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
  const localDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(future);
  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short",
  }).format(future);
  const minute = Math.floor(Math.random() * 15);
  const firstTime = `09:${String(minute).padStart(2, "0")}`;
  const secondTime = `09:${String(minute + 15).padStart(2, "0")}`;
  const originalTopic = `First overlap E2E ${Date.now()}`;
  const rejectedTopic = `Second overlap E2E ${Date.now()}`;

  await signIn(page, "specialist.somchai@hairroot.test");
  await expect(page).toHaveURL(/\/schedule$/);
  for (const [service, time] of [
    ["Hair transplant consultation", firstTime],
    ["Post-procedure follow-up", secondTime],
  ]) {
    await page.getByLabel("Service").selectOption({ label: service });
    await page.getByLabel("Date").fill(localDate);
    await page.getByLabel(/Start time/).fill(time);
    await page.getByLabel("Duration").selectOption("30");
    await page.getByRole("button", { name: "Add time" }).click();
    await expect(page.getByText("Time added.", { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, "customer.anan@hairroot.test");
  await expect(page).toHaveURL(/\/slots$/);
  await page.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  await page.getByRole("group", { name: "Choose a day" }).getByRole("button", { name: dayLabel, exact: true }).click();
  await page.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: firstTime, exact: true }).click();
  await page.getByLabel("What would you like to discuss?").fill(originalTopic);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page).toHaveURL(/\/bookings\/\d+$/);

  await page.getByRole("link", { name: "Book", exact: true }).click();
  await page.getByRole("button", { name: /Post-procedure follow-up.*Somchai/ }).click();
  await page.getByRole("group", { name: "Choose a day" }).getByRole("button", { name: dayLabel, exact: true }).click();
  await page.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: secondTime, exact: true }).click();
  await page.getByLabel("What would you like to discuss?").fill(rejectedTopic);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("alert")).toContainText("You already have a booking at this time.");
  await expect(page).toHaveURL(/\/slots$/);

  await page.getByRole("link", { name: "My bookings" }).click();
  await page.reload();
  await expect(page.getByTestId("booking").filter({ hasText: originalTopic })).toBeVisible();
  await expect(page.getByTestId("booking").filter({ hasText: rejectedTopic })).toHaveCount(0);
});
