import { expect, test, type Page } from "@playwright/test";
import { getPrisma } from "../../server/src/prisma.js";
import { E2E_DEMO_PASSWORD } from "../demo-password.js";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(E2E_DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-user")).toBeVisible();
}

const bangkokDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const bangkokTime = (date: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(date);

test("T-109 customer sees Booked, Moved and Cancelled by the clinic in the booking history", async ({ page }) => {
  process.env.DATABASE_URL = process.env.E2E_DATABASE_URL ??
    "postgresql://hairroot:hairroot@localhost:5435/hairroot_test?schema=public";
  const prisma = getPrisma();
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: "specialist.somchai@hairroot.test" } });
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer.anan@hairroot.test" } });
  const schedule = await prisma.schedule.findFirstOrThrow({ where: { specialistId: staff.id }, orderBy: { id: "asc" } });

  // Two free 30-minute slots 20 and 21 days ahead, where the seed has nothing and the customer has no booking.
  const free: Date[] = [];
  for (const days of [20, 21]) {
    let startAt = new Date(Date.now() + days * 86_400_000);
    startAt.setUTCHours(8, 0, 0, 0);
    for (let attempt = 0; ; attempt += 1) {
      const endAt = new Date(startAt.getTime() + 30 * 60_000);
      const clash = await prisma.slot.findFirst({ where: { removedAt: null, startAt: { lt: endAt }, endAt: { gt: startAt }, OR: [{ scheduleId: schedule.id }, { bookings: { some: { customerId: customer.id, status: "ACTIVE" } } }] }, select: { id: true } });
      if (!clash) break;
      if (attempt === 40) throw new Error("No free interval for T-109.");
      startAt = endAt;
    }
    free.push(startAt);
  }
  const [a, b] = await Promise.all(free.map((startAt) => prisma.slot.create({ data: { scheduleId: schedule.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60_000) } })));
  const topic = `F14 history ${a.id}`;

  await signIn(page, customer.email);
  await page.goto("/slots");
  await page.getByLabel("Specialist").selectOption(String(staff.id));
  await page.getByLabel("From").fill(bangkokDate(a.startAt));
  await page.getByLabel("To").fill(bangkokDate(a.startAt));
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("button", { name: new RegExp(`${schedule.name}.*${staff.name}`) }).click();
  await page.getByRole("button", { name: bangkokTime(a.startAt), exact: true }).click();
  await page.getByLabel("What would you like to discuss?").fill(topic);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByTestId("booking-detail")).toContainText(topic);

  await page.getByRole("button", { name: "Change time" }).click();
  await page.getByLabel("Available time").selectOption(String(b.id));
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Confirm change" }).click();
  await expect(page.getByText(/Booking moved to/)).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, staff.email);
  await page.goto("/schedule");
  await page.getByLabel("Service").selectOption(String(schedule.id));
  const row = page.getByTestId("schedule-slot").filter({ hasText: topic });
  await row.getByRole("button", { name: "Cancel booking" }).click();
  await row.getByLabel("Reason").fill("Doctor unavailable");
  await row.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Booking cancelled. The customer can see your reason.")).toBeVisible();
  const bookingRow = page.getByTestId("schedule-booking").filter({ hasText: topic });
  await bookingRow.getByRole("button", { name: "History" }).click();
  await expect(bookingRow.getByRole("list", { name: "History" }).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Log out" }).click();

  await signIn(page, customer.email);
  await page.goto("/bookings");
  await page.getByTestId("booking").filter({ hasText: topic }).click();
  const items = page.getByRole("list", { name: "History" }).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText(`Booked for`);
  await expect(items.nth(0)).toContainText(bangkokTime(a.startAt));
  await expect(items.nth(1)).toContainText(`Moved from`);
  await expect(items.nth(1)).toContainText(bangkokTime(b.startAt));
  await expect(items.nth(2)).toContainText("Cancelled by the clinic: Doctor unavailable");
});
