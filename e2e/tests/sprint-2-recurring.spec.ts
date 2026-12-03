import { expect, test, type Page } from "@playwright/test";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const day = (date: Date) => new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
}).format(date);
const label = (date: Date) => new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short",
}).format(date);

test("T-77 specialist adds a weekly series and customer sees only created occurrences", async ({ page }) => {
  const start = new Date(Date.now() + 30 * 86_400_000);
  const week2 = new Date(start.getTime() + 7 * 86_400_000);
  const week3 = new Date(start.getTime() + 14 * 86_400_000);

  await signIn(page, "specialist.somchai@hairroot.test");
  await expect(page).toHaveURL(/\/schedule$/);
  await page.getByLabel("Service").selectOption({ label: "Hair transplant consultation" });
  await page.getByLabel("Date").fill(day(week2));
  await page.getByLabel(/Start time/).fill("10:30");
  await page.getByLabel("Duration").selectOption("60");
  await page.getByRole("button", { name: "Add time" }).click();
  await expect(page.getByText("Time added.", { exact: true })).toBeVisible();

  await expect(page.getByRole("checkbox", { name: "Repeat weekly" })).toBeVisible({ timeout: 5_000 });
  await page.getByRole("checkbox", { name: "Repeat weekly" }).check();
  await page.getByLabel("Date").fill(day(start));
  await page.getByLabel(/Start time/).fill("10:00");
  await page.getByLabel("Number of weeks").fill("3");
  await page.getByRole("button", { name: "Add 3 weekly times" }).click();
  await expect(page.getByText("Added 2 of 3 times.")).toBeVisible();
  await expect(page.getByText(/Overlaps another slot/)).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page, "customer.anan@hairroot.test");
  await page.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  const days = page.getByRole("group", { name: "Choose a day" });
  const times = page.getByRole("group", { name: "Choose a time" });
  for (const date of [start, week3]) {
    await days.getByRole("button", { name: label(date), exact: true }).click();
    await expect(times.getByRole("button", { name: "10:00", exact: true })).toBeVisible();
  }
  await days.getByRole("button", { name: label(week2), exact: true }).click();
  await expect(times.getByRole("button", { name: "10:00", exact: true })).toHaveCount(0);
});
