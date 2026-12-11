// HairRoot D2 live evidence capture (v0.3.0-rc1).
// Opens a visible Chromium with three separate sessions (S1, C1, S2). The script fills only the
// email; YOU type each password and click Sign in. The script never reads or fills the password field.
// Every screenshot gets a banner with the live URL, Bangkok time and the signed-in role, and is a
// full-page capture so the footer "Version ..." is included. API checks are shown in an on-page panel.
//
// Run:  node capture.mjs           (from this folder)
// Output: ../d2-shots/*.png and ../d2-shots/log.json

import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(HERE, "../hairroot/e2e/package.json"));
const { chromium } = require("playwright");

const LIVE = "https://hairroot-368003298307.asia-southeast1.run.app";
// D2_BASE/D2_OUT/D2_DEPLOY_AT/D2_HEADLESS exist only for a local dry run of this script.
const BASE = process.env.D2_BASE ?? LIVE;
const OUT = resolve(HERE, process.env.D2_OUT ?? "../d2-shots");
const DEPLOY_AT = process.env.D2_DEPLOY_AT ?? "2026-12-03T12:45:41Z"; // PR #92 merge = start of the candidate deploy
// Local dry run only: the throwaway local test password may be filled. Never on the live site.
const LOCAL_PASSWORD = BASE.startsWith("http://localhost") ? process.env.D2_LOCAL_PASSWORD : undefined;
const SERVICE = "Hair transplant consultation";
const S1 = "specialist.somchai@hairroot.test";
const S2 = "specialist.nida@hairroot.test";
const C1 = "customer.anan@hairroot.test";
mkdirSync(OUT, { recursive: true });

const log = [];
const tag = new Date().toISOString().slice(11, 16).replace(":", "");

const bkk = (d = new Date()) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(d) + " (Bangkok)";
const bkkDate = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const bkkTime = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
const dayLabel = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short" }).format(d);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log(`[${bkk()}] ${m}`);

async function banner(page, text, color = "#0b5ed7") {
  await page.evaluate(([t, c]) => {
    document.getElementById("d2-banner")?.remove();
    const b = document.createElement("div");
    b.id = "d2-banner";
    b.textContent = t;
    Object.assign(b.style, { position: "fixed", top: "0", left: "0", right: "0", zIndex: "99999", background: c, color: "#fff",
      font: "600 14px/1.4 -apple-system, system-ui, sans-serif", padding: "6px 12px", whiteSpace: "pre-wrap" });
    document.body.appendChild(b);
    document.body.style.paddingTop = b.offsetHeight + "px";
  }, [text, color]);
}

async function panel(page, title, request, status, body) {
  await page.evaluate(([ti, rq, st, bd]) => {
    document.getElementById("d2-panel")?.remove();
    const p = document.createElement("div");
    p.id = "d2-panel";
    p.innerHTML = `<div style="font-weight:700;margin-bottom:4px"></div><pre style="margin:0;white-space:pre-wrap"></pre>`;
    p.firstChild.textContent = ti;
    p.lastChild.textContent = `${rq}\n→ HTTP ${st}\n${JSON.stringify(bd, null, 2)}`;
    Object.assign(p.style, { margin: "12px", padding: "10px 12px", border: "3px solid #dc3545", borderRadius: "6px",
      background: "#fff8e1", color: "#000", font: "13px/1.4 ui-monospace, Menlo, monospace" });
    (document.querySelector("main") ?? document.body).prepend(p);
  }, [title, request, status, body]);
}

async function shot(page, file, who, label, extra = {}) {
  await page.getByTestId("app-version").waitFor({ timeout: 10_000 }).catch(() => {});
  const now = new Date();
  await banner(page, `LIVE ${page.url()}   ·   ${bkk(now)}   ·   signed in as ${who}   ·   ${label}`);
  const path = resolve(OUT, `${file}.png`);
  await page.screenshot({ path, fullPage: true });
  const footer = await page.getByTestId("app-version").textContent().catch(() => null);
  log.push({ file: `${file}.png`, time: bkk(now), iso: now.toISOString(), url: page.url(), who, label, footer, ...extra });
  writeFileSync(resolve(OUT, "log.json"), JSON.stringify(log, null, 2));
  say(`saved ${file}.png  (${footer ?? "no footer"})`);
  await page.evaluate(() => { document.getElementById("d2-banner")?.remove(); document.getElementById("d2-panel")?.remove(); document.body.style.paddingTop = ""; });
}

async function api(page, method, path, body) {
  return page.evaluate(async ([m, p, b]) => {
    const res = await fetch(p, { method: m, credentials: "include",
      headers: b ? { "Content-Type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
    return { status: res.status, body: await res.json().catch(() => null) };
  }, [method, path, body ?? null]);
}

async function login(browser, email, who) {
  const ctx = await browser.newContext({ timezoneId: "Asia/Bangkok", viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await banner(page, `${who}: type the password for ${email} below and click Sign in. The capture script does not read it.`, "#b02a37");
  if (LOCAL_PASSWORD) {
    await page.getByLabel("Password").fill(LOCAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
  } else await page.getByLabel("Password").focus();
  say(`>>> ${who}: type the password in the browser window that says "${who}", then click Sign in.`);
  await page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 15 * 60_000 });
  say(`${who} signed in`);
  return page;
}

async function openSchedule(page) {
  await page.goto(`${BASE}/schedule`);
  await page.getByLabel("Service").selectOption({ label: SERVICE });
  await page.getByTestId("schedule-slot").first().waitFor({ timeout: 15_000 }).catch(() => {});
}

async function addSlot(page, start) {
  await openSchedule(page);
  await page.getByLabel("Date").fill(bkkDate(start));
  await page.getByLabel(/Start time/).fill(bkkTime(start));
  await page.getByLabel("Duration").selectOption("30");
  await page.getByRole("button", { name: "Add time" }).click();
  const ok = page.getByText("Time added.", { exact: true });
  const bad = page.getByRole("alert");
  await ok.or(bad).first().waitFor({ timeout: 15_000 });
  return ok.isVisible();
}

function dayRow(page, start, text) {
  const day = page.locator("section").filter({ has: page.getByRole("heading", { name: dayLabel(start), exact: true }) });
  return day.getByTestId("schedule-slot").filter({ hasText: text });
}

async function outline(locator) {
  await locator.evaluate((el) => { el.style.outline = "4px solid #dc3545"; el.scrollIntoView({ block: "center" }); }).catch(() => {});
}

async function book(page, start, topic) {
  await page.goto(`${BASE}/slots`);
  await page.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  await page.getByRole("group", { name: "Choose a day" }).getByRole("button", { name: dayLabel(start), exact: true }).click();
  await page.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: bkkTime(start), exact: true }).click();
  await page.getByLabel("What would you like to discuss?").fill(topic);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.waitForURL(/\/bookings\/\d+$/, { timeout: 15_000 });
  return Number(page.url().match(/\/bookings\/(\d+)$/)[1]);
}

async function step(name, fn, page) {
  try { await fn(); }
  catch (err) {
    say(`!! ${name} FAILED: ${err.message.split("\n")[0]}`);
    log.push({ file: null, step: name, failed: true, error: err.message.split("\n")[0], time: bkk() });
    if (page) await page.screenshot({ path: resolve(OUT, `FAIL-${name}.png`), fullPage: true }).catch(() => {});
    writeFileSync(resolve(OUT, "log.json"), JSON.stringify(log, null, 2));
  }
}

const browser = await chromium.launch({ headless: process.env.D2_HEADLESS === "1" });
const s1 = await login(browser, S1, "S1 (Dr. Somchai)");
const c1 = await login(browser, C1, "C1 (Anan)");
const s2 = await login(browser, S2, "S2 (Dr. Nida)");

const mine = await api(s1, "GET", "/api/schedules/mine");
const SID = mine.body.schedules.find((s) => s.name === SERVICE).id;
say(`S1 schedule "${SERVICE}" id ${SID}`);

// 07 Persistence: data created before the candidate deploy is still served by the new revision.
await step("07-persistence", async () => {
  const list = await api(c1, "GET", "/api/bookings/mine");
  const old = (list.body.bookings ?? []).filter((b) => b.createdAt < DEPLOY_AT).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (old.length) {
    const b = old[old.length - 1];
    await c1.goto(`${BASE}/bookings/${b.id}`);
    await c1.getByTestId("booking-detail").waitFor();
    const r = await api(c1, "GET", `/api/bookings/${b.id}`);
    await panel(c1, `NFR-06 persistence: booking created ${b.createdAt}, before the v0.3.0-rc1 deploy (${DEPLOY_AT}), still readable`,
      `GET /api/bookings/${b.id}`, r.status, { id: r.body?.booking?.id, status: r.body?.booking?.status, createdAt: r.body?.booking?.createdAt, topic: r.body?.booking?.topic });
    await shot(c1, "07-persistence-booking-before-deploy", "C1 (Anan)", "NFR-06 / M-01 persistence", { bookingId: b.id, createdAt: b.createdAt });
  } else {
    say("C1 has no booking created before the deploy; skipping 07 (report will say so).");
    log.push({ file: null, step: "07-persistence", note: "C1 had no booking created before the deploy", time: bkk() });
  }
}, c1);

// F-13 slot: starts in about 7 minutes so the customer can still book it.
let f13Start = new Date(Math.ceil((Date.now() + 7 * 60_000) / 60_000) * 60_000);
let f13Id = null;
const f13Topic = `D2 live F-13 ${tag}`;

await step("01-sprint1", async () => {
  let ok = false;
  for (let i = 0; i < 4 && !ok; i++) {
    ok = await addSlot(s1, f13Start);
    if (!ok) f13Start = new Date(f13Start.getTime() + 35 * 60_000);
  }
  if (!ok) throw new Error("could not add the F-13 slot (overlap)");
  const row = dayRow(s1, f13Start, `${bkkTime(f13Start)} to`);
  await outline(row);
  await shot(s1, "01a-S1-adds-slot", "S1 (Dr. Somchai)", `Sprint 1: S1 adds a 30-min slot ${bkkTime(f13Start)} today`);

  f13Id = await book(c1, f13Start, f13Topic);
  await c1.getByText("Your booking is confirmed.").waitFor();
  await shot(c1, "01b-C1-books-slot", "C1 (Anan)", `Sprint 1: C1 books it (booking ${f13Id})`);
  await c1.getByRole("link", { name: "My bookings", exact: true }).click();
  const item = c1.getByTestId("booking").filter({ hasText: f13Topic });
  await outline(item);
  await shot(c1, "01c-C1-my-bookings", "C1 (Anan)", "Sprint 1: booking listed in My bookings");
  await item.click();
  await c1.getByTestId("booking-detail").waitFor();
  await shot(c1, "01d-C1-reopens-booking", "C1 (Anan)", "Sprint 1: C1 reopens the saved booking");
}, s1);

await step("04-cancel-422", async () => {
  if (!f13Id) throw new Error("no booking from step 01");
  await c1.goto(`${BASE}/bookings/${f13Id}`);
  await c1.getByTestId("booking-detail").waitFor();
  const r = await api(c1, "POST", `/api/bookings/${f13Id}/cancel`);
  await panel(c1, "F-06 BR rule: customer cancels a booking that starts in under 24 hours (expected 422 CANCELLATION_CLOSED). The UI hides Cancel for this booking; the API is called directly.",
    `POST /api/bookings/${f13Id}/cancel`, r.status, r.body);
  await shot(c1, "04-C1-cancel-inside-24h-422", "C1 (Anan)", "F-06 AC: 422 CANCELLATION_CLOSED", { status: r.status, code: r.body?.code });
}, c1);

await step("06a-outcome-before-start-422", async () => {
  await openSchedule(s1);
  const r = await api(s1, "POST", `/api/schedules/${SID}/bookings/${f13Id}/outcome`, { outcome: "COMPLETED" });
  await panel(s1, `F-13 AC-72: S1 records Completed before the slot starts at ${bkkTime(f13Start)} (expected 422 BOOKING_NOT_STARTED)`,
    `POST /api/schedules/${SID}/bookings/${f13Id}/outcome {"outcome":"COMPLETED"}`, r.status, r.body);
  await outline(dayRow(s1, f13Start, f13Topic));
  await shot(s1, "06a-S1-outcome-before-start-422", "S1 (Dr. Somchai)", "F-13 AC-72: 422 BOOKING_NOT_STARTED", { status: r.status, code: r.body?.code });
}, s1);

// F-07 reschedule, then 403 and F-11 on the moved booking.
let moveId = null;
let oldStart = null;
let newStart = null;
const moveTopic = `D2 live F-07 ${tag}`;
await step("02-F07", async () => {
  for (let d = 30; d < 45 && !newStart; d++) {
    const base = new Date(Date.now() + d * 86_400_000);
    const minute = String(Math.floor(Math.random() * 20)).padStart(2, "0");
    const o = new Date(`${bkkDate(base)}T09:${minute}:00+07:00`);
    const n = new Date(`${bkkDate(base)}T10:${minute}:00+07:00`);
    if ((await addSlot(s1, o)) && (await addSlot(s1, n))) { oldStart = o; newStart = n; }
  }
  if (!newStart) throw new Error("could not add the two F-07 slots");
  moveId = await book(c1, oldStart, moveTopic);
  await c1.getByRole("button", { name: "Change time" }).click();
  const target = c1.locator("#reschedule-slot option").filter({ hasText: `${dayLabel(newStart)}, ${bkkTime(newStart)}` });
  await c1.getByRole("combobox", { name: "Available time" }).selectOption(await target.getAttribute("value"));
  c1.once("dialog", (d) => d.accept());
  await c1.getByRole("button", { name: "Confirm change" }).click();
  await c1.getByText(/Booking moved to/).waitFor();
  await c1.reload();
  await c1.getByTestId("booking-detail").waitFor();
  await shot(c1, "02a-C1-moved-booking-after-reload", "C1 (Anan)", `F-07 AC-40/45: moved ${bkkTime(oldStart)} → ${bkkTime(newStart)} on ${dayLabel(newStart)}, after reload`);
  await openSchedule(s1);
  const oldRow = dayRow(s1, oldStart, `${bkkTime(oldStart)} to`);
  await outline(oldRow);
  await outline(dayRow(s1, newStart, moveTopic));
  await shot(s1, "02b-S1-old-time-available", "S1 (Dr. Somchai)", `F-07: old ${bkkTime(oldStart)} Available, new ${bkkTime(newStart)} Booked`);
}, c1);

await step("05-403", async () => {
  if (!moveId) throw new Error("no booking from step 02");
  await s2.goto(`${BASE}/schedule`);
  const r = await api(s2, "POST", `/api/schedules/${SID}/bookings/${moveId}/cancel`, { reason: "D2 access check by another specialist" });
  await panel(s2, `Backend protection: S2 (Dr. Nida) cancels a booking on S1's schedule ${SID} (expected 403)`,
    `POST /api/schedules/${SID}/bookings/${moveId}/cancel {"reason":"D2 access check by another specialist"}`, r.status, r.body);
  await shot(s2, "05a-S2-cancel-other-schedule-403", "S2 (Dr. Nida)", "F-11 AC-68 / T-81: 403 for another specialist", { status: r.status, code: r.body?.code });
  await c1.goto(`${BASE}/bookings/${moveId}`);
  await c1.getByTestId("booking-detail").waitFor();
  const after = await api(c1, "GET", `/api/bookings/${moveId}`);
  await panel(c1, "Follow-up read by the booking owner: the booking is unchanged", `GET /api/bookings/${moveId}`, after.status,
    { id: after.body?.booking?.id, status: after.body?.booking?.status, cancelledBy: after.body?.booking?.cancelledBy ?? null });
  await shot(c1, "05b-C1-booking-unchanged", "C1 (Anan)", "403 left the booking ACTIVE", { status: after.body?.booking?.status });
}, s2);

await step("03-F11", async () => {
  await openSchedule(s1);
  const row = dayRow(s1, newStart, moveTopic);
  await row.getByRole("button", { name: "Cancel booking" }).click();
  await s1.getByLabel("Reason").fill("Doctor unavailable (D2 demo)");
  await s1.getByRole("button", { name: "Confirm cancellation" }).click();
  await s1.getByText("Booking cancelled. The customer can see your reason.").waitFor();
  await outline(dayRow(s1, newStart, `${bkkTime(newStart)} to`));
  await shot(s1, "03a-S1-cancels-with-reason", "S1 (Dr. Somchai)", "F-11 AC-65: S1 cancels with a reason; slot Available");
  await c1.goto(`${BASE}/bookings/${moveId}`);
  await c1.getByText("Cancelled by the clinic").first().waitFor();
  await shot(c1, "03b-C1-sees-clinic-cancellation", "C1 (Anan)", "F-11 AC-70: Cancelled by the clinic + reason, after reload");
}, s1);

await step("06b-completed", async () => {
  if (!f13Id) throw new Error("no F-13 booking");
  const wait = f13Start.getTime() + 20_000 - Date.now();
  if (wait > 0) say(`waiting ${Math.ceil(wait / 1000)} s until the F-13 slot (${bkkTime(f13Start)}) has started…`);
  while (f13Start.getTime() + 20_000 > Date.now()) await sleep(5_000);
  await openSchedule(s1);
  const row = dayRow(s1, f13Start, f13Topic);
  s1.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Completed" }).click();
  await s1.getByText("Outcome recorded.").waitFor();
  await outline(row);
  await shot(s1, "06b-S1-records-completed", "S1 (Dr. Somchai)", "F-13 AC-71: S1 records Completed on the started booking");
  await c1.goto(`${BASE}/bookings`);
  await c1.reload();
  const item = c1.getByTestId("booking").filter({ hasText: f13Topic });
  await outline(item);
  await shot(c1, "06c-C1-sees-completed-list", "C1 (Anan)", "F-13 AC-76: C1 sees Completed in My bookings");
  await c1.goto(`${BASE}/bookings/${f13Id}`);
  await c1.getByTestId("booking-detail").waitFor();
  await shot(c1, "06d-C1-sees-completed-detail", "C1 (Anan)", "F-13 AC-76: Completed on detail, no actions");
}, s1);

writeFileSync(resolve(OUT, "log.json"), JSON.stringify(log, null, 2));
const failed = log.filter((l) => l.failed);
say(failed.length ? `Done with ${failed.length} failed step(s): ${failed.map((f) => f.step).join(", ")}` : "Done. All steps captured.");
say(`Shots and log.json are in ${OUT}`);
await browser.close();
