import { expect, test, type Page } from "@playwright/test";
import { getPrisma } from "../../server/src/prisma.js";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("T-93 specialist records Completed on a started booking and customer sees it", async ({ page }) => {
  process.env.DATABASE_URL = process.env.E2E_DATABASE_URL ??
    "postgresql://hairroot:hairroot@localhost:5435/hairroot_test?schema=public";
  const prisma = getPrisma();
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: "specialist.somchai@hairroot.test" } });
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer.anan@hairroot.test" } });
  const schedule = await prisma.schedule.findFirstOrThrow({ where: { specialistId: staff.id, name: "Hair transplant consultation" } });
  const startAt = new Date(Date.now() - 2 * 3_600_000);
  const slot = await prisma.slot.create({ data: {
    scheduleId: schedule.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000),
  } });
  await prisma.booking.create({ data: { slotId: slot.id, customerId: customer.id, topic: "Completed outcome E2E" } });

  await signIn(page, staff.email);
  await expect(page).toHaveURL(/\/schedule$/);
  await page.getByLabel("Service").selectOption({ label: "Hair transplant consultation" });
  const row = page.getByTestId("schedule-slot").filter({ hasText: "Completed outcome E2E" });
  await expect(row.getByRole("button", { name: "Completed" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Completed" }).click();
  await expect(page.getByText("Outcome recorded.")).toBeVisible();
  await expect(row).toContainText("Completed");
  await expect(row.getByRole("button", { name: "Completed" })).toHaveCount(0);
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, customer.email);
  await page.getByRole("link", { name: "My bookings" }).click();
  const booking = page.getByTestId("booking").filter({ hasText: "Completed outcome E2E" });
  await expect(booking).toContainText("Completed");
  await booking.click();
  await expect(page.getByTestId("booking-detail")).toContainText("Completed");
});
