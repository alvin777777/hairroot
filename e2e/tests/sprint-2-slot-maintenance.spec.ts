import { expect, test, type Page } from "@playwright/test";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("T-69 specialist edits then removes a free slot and the customer no longer sees it", async ({ page }) => {
  const future = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
  const localDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(future);
  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short",
  }).format(future);
  const minute = String(Math.floor(Math.random() * 20)).padStart(2, "0");
  const originalTime = `11:${minute}`;
  const changedTime = `12:${minute}`;

  await signIn(page, "specialist.somchai@hairroot.test");
  await expect(page).toHaveURL(/\/schedule$/);
  await page.getByLabel("Service").selectOption({ label: "Hair transplant consultation" });
  await page.getByLabel("Date").fill(localDate);
  await page.getByLabel(/Start time/).fill(originalTime);
  await page.getByLabel("Duration").selectOption("30");
  await page.getByRole("button", { name: "Add time" }).click();
  await expect(page.getByText("Time added.", { exact: true })).toBeVisible();

  const scheduleDay = page.locator("section").filter({ has: page.getByRole("heading", { name: dayLabel, exact: true }) });
  const originalRow = scheduleDay.getByTestId("schedule-slot").filter({ hasText: originalTime });
  await expect(originalRow.getByRole("button", { name: "Edit" })).toBeVisible();
  await originalRow.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Edit date").fill(localDate);
  await page.getByLabel("Edit start time").fill(changedTime);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Time updated.", { exact: true })).toBeVisible();
  const changedRow = scheduleDay.getByTestId("schedule-slot").filter({ hasText: changedTime });
  await expect(changedRow).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await changedRow.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Time removed.", { exact: true })).toBeVisible();
  await expect(changedRow).toHaveCount(0);
  await page.reload();
  await expect(scheduleDay.getByTestId("schedule-slot").filter({ hasText: changedTime })).toHaveCount(0);

  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page, "customer.anan@hairroot.test");
  await expect(page).toHaveURL(/\/slots$/);
  await page.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  const customerDay = page.getByRole("group", { name: "Choose a day" }).getByRole("button", { name: dayLabel, exact: true });
  if (await customerDay.count()) {
    await customerDay.click();
    await expect(page.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: changedTime, exact: true })).toHaveCount(0);
  }
});
