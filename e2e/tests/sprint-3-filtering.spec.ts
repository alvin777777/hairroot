import { expect, test, type Page } from "@playwright/test";
import { getPrisma } from "../../server/src/prisma.js";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("T-100 customer filters and books a specialist/date match; specialist finds it by status/date", async ({ page }) => {
  process.env.DATABASE_URL = process.env.E2E_DATABASE_URL ??
    "postgresql://hairroot:hairroot@localhost:5435/hairroot_test?schema=public";
  const prisma = getPrisma();
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: "specialist.somchai@hairroot.test" } });
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer.anan@hairroot.test" } });
  const schedule = await prisma.schedule.findFirstOrThrow({ where: { specialistId: staff.id } });
  let startAt = new Date(Date.now() + 36 * 60 * 60 * 1000);
  startAt.setMinutes(0, 0, 0);
  for (let attempt = 0; attempt < 96; attempt += 1) {
    const endAt = new Date(startAt.getTime() + 30 * 60_000);
    const conflict = await prisma.slot.findFirst({
      where: { scheduleId: schedule.id, removedAt: null, startAt: { lt: endAt }, endAt: { gt: startAt } },
      select: { id: true },
    });
    if (!conflict) break;
    startAt = new Date(startAt.getTime() + 30 * 60_000);
    if (attempt === 95) throw new Error("Could not find a free future interval for the F-12 E2E test.");
  }
  const slot = await prisma.slot.create({ data: {
    scheduleId: schedule.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000),
  } });
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(startAt);
  const topic = `F12 filtering ${slot.id}`;

  await signIn(page, customer.email);
  await page.getByLabel("Specialist").selectOption(String(staff.id));
  await page.getByLabel("From").fill(date);
  await page.getByLabel("To").fill(date);
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("button", { name: new RegExp(`${schedule.name}.*${staff.name}`) }).click();
  await page.getByRole("button", { name: new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(startAt) }).click();
  await page.getByLabel("What would you like to discuss?").fill(topic);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByTestId("booking-detail")).toContainText(topic);
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, staff.email);
  await page.getByLabel("Service").selectOption(String(schedule.id));
  await page.getByLabel("Status").selectOption("ACTIVE");
  await page.getByLabel("From").fill(date);
  await page.getByLabel("To").fill(date);
  await page.getByRole("button", { name: "Apply" }).click();
  const historyRow = page.getByTestId("schedule-booking").filter({ hasText: topic });
  await expect(historyRow).toBeVisible();
  await expect(historyRow).toContainText(customer.name);
});
