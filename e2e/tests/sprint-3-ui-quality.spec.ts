import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { getPrisma } from "../../server/src/prisma.js";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

// T-116 (R-01, AC-95, NFR-09): at 375 x 812 the core journeys have no horizontal page scroll.
// A long unbroken topic is used on purpose: it reproduces defect S3-D01 (schedule page 1973 px wide on live).
test.use({ viewport: { width: 375, height: 812 } });

const shots = fileURLToPath(new URL("../test-results/r01-t116/", import.meta.url));
mkdirSync(shots, { recursive: true });

async function expectNoHorizontalScroll(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("status").filter({ hasText: /^Loading/ })).toHaveCount(0);
  const size = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  await page.screenshot({ path: `${shots}${name}.png`, fullPage: true });
  expect(size.scrollWidth, `${name}: scrollWidth ${size.scrollWidth} > innerWidth ${size.innerWidth}`).toBeLessThanOrEqual(size.innerWidth);
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-user")).toBeVisible();
}

test("T-116 core journeys have no horizontal page scroll at 375 px", async ({ page }) => {
  process.env.DATABASE_URL = process.env.E2E_DATABASE_URL ??
    "postgresql://hairroot:hairroot@localhost:5435/hairroot_test?schema=public";
  const prisma = getPrisma();
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: "specialist.somchai@hairroot.test" } });
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer.anan@hairroot.test" } });
  const schedule = await prisma.schedule.findFirstOrThrow({ where: { specialistId: staff.id } });

  // A free 30-minute slot at least two days ahead, so the booking stays changeable.
  let startAt = new Date(Date.now() + 60 * 60 * 60 * 1000);
  startAt.setMinutes(0, 0, 0);
  for (let attempt = 0; ; attempt += 1) {
    const endAt = new Date(startAt.getTime() + 30 * 60_000);
    const conflict = await prisma.slot.findFirst({
      where: { scheduleId: schedule.id, removedAt: null, startAt: { lt: endAt }, endAt: { gt: startAt } },
      select: { id: true },
    });
    if (!conflict) break;
    if (attempt === 95) throw new Error("No free interval for T-116.");
    startAt = endAt;
  }
  const slot = await prisma.slot.create({ data: { scheduleId: schedule.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000) } });
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(startAt);
  const longTopic = `R01-${slot.id}-${"x".repeat(150)}`;

  await page.goto("/login");
  await expectNoHorizontalScroll(page, "01-login");

  await signIn(page, customer.email);
  await page.goto("/");
  await expectNoHorizontalScroll(page, "02-home");

  await page.goto("/slots");
  await page.getByLabel("Specialist").selectOption(String(staff.id));
  await page.getByLabel("From").fill(date);
  await page.getByLabel("To").fill(date);
  await page.getByRole("button", { name: "Apply" }).click();
  await expectNoHorizontalScroll(page, "03-find-a-time-filtered");

  await page.getByRole("button", { name: new RegExp(`${schedule.name}.*${staff.name}`) }).click();
  await page.getByRole("button", { name: new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(startAt) }).click();
  await page.getByLabel("What would you like to discuss?").fill(longTopic);
  await expectNoHorizontalScroll(page, "04-booking-form");

  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByTestId("booking-detail")).toContainText(longTopic);
  await page.getByRole("button", { name: "Change time" }).click();
  // F-14: the detail page includes History (AC-95 "booking detail with history").
  await expect(page.getByRole("list", { name: "History" }).getByRole("listitem")).toContainText([/Booked for/]);
  await expectNoHorizontalScroll(page, "05-booking-detail-with-history");

  await page.goto("/bookings");
  await expect(page.getByText(longTopic)).toBeVisible();
  await expectNoHorizontalScroll(page, "06-my-bookings");

  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page, staff.email);
  await page.goto("/schedule");
  await page.getByLabel("Service").selectOption(String(schedule.id));
  await expect(page.getByTestId("schedule-booking").filter({ hasText: longTopic })).toBeVisible();
  // F-15: My schedule with Bookings and Summary (AC-95).
  await expect(page.getByRole("region", { name: "Summary" }).getByText("Utilisation", { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page, "07-my-schedule-bookings-summary");
});
