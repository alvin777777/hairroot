// HairRoot Final Delivery live evidence capture (v1.0.0).
// Opens a visible Chromium with three separate sessions (S1, C1, S2). The script fills only the
// email; YOU type each password and click Sign in. The script never reads or fills the password field.
// Every screenshot gets a banner with the live URL, Bangkok time and the signed-in role, and is a
// full-page capture so the footer "Version ..." is included. API checks are shown in an on-page panel.
//
// Run:  node capture.mjs           (from this folder)
// Output: ../final-shots/*.png and ../final-shots/log.json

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
const OUT = resolve(HERE, process.env.D2_OUT ?? "../final-shots");
const DEPLOY_AT = process.env.D2_DEPLOY_AT ?? "2026-12-11T17:41:29Z"; // PR #101 merge = start of the v1.0.0 deploy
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
const S1_ID = (await api(s1, "GET", "/api/auth/me")).body.user.id;
say(`S1 schedule "${SERVICE}" id ${SID}`);

async function summaryPanel(page, label) {
  const r = await api(page, "GET", `/api/schedules/${SID}/summary`);
  const region = page.getByRole("region", { name: "Summary" });
  await region.getByText("Utilisation", { exact: true }).waitFor({ timeout: 15_000 });
  await outline(region);
  return r;
}

// 00 M-01 / NFR-06: a booking created before the v1.0.0 deploy is still served by the new revision.
await step("00-persistence", async () => {
  const list = await api(c1, "GET", "/api/bookings/mine");
  const old = (list.body.bookings ?? []).filter((b) => b.createdAt < DEPLOY_AT).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (!old.length) throw new Error("C1 has no booking created before the v1.0.0 deploy");
  const b = old[0];
  await c1.goto(`${BASE}/bookings/${b.id}`);
  await c1.getByTestId("booking-detail").waitFor();
  await c1.getByRole("region", { name: "History" }).waitFor();
  const r = await api(c1, "GET", `/api/bookings/${b.id}`);
  await panel(c1, `NFR-06 / M-01: booking created ${b.createdAt}, before the v1.0.0 deploy (${DEPLOY_AT}), still readable after the redeploy. Its History is the F-14 backfill.`,
    `GET /api/bookings/${b.id}`, r.status, { id: r.body?.booking?.id, status: r.body?.booking?.status, createdAt: r.body?.booking?.createdAt, topic: r.body?.booking?.topic });
  await shot(c1, "00-C1-persistence-before-deploy", "C1 (Anan)", "NFR-06 / M-01 persistence on v1.0.0", { bookingId: b.id, createdAt: b.createdAt });
}, c1);

// L7-D01: remove the Lab 7 check slot 115 through F-09, if it is still there and free.
await step("00b-L7-D01", async () => {
  for (const s of mine.body.schedules) {
    const slots = (await api(s1, "GET", `/api/schedules/${s.id}/slots`)).body.slots ?? [];
    const lab7 = slots.find((x) => x.id === 115);
    if (!lab7) continue;
    if (lab7.booking) throw new Error("slot 115 has a booking; leaving it");
    await openSchedule(s1);
    const r = await api(s1, "DELETE", `/api/schedules/${s.id}/slots/115`);
    await panel(s1, `L7-D01: S1 removes the Lab 7 check slot 115 (${lab7.startAt}) with F-09`, `DELETE /api/schedules/${s.id}/slots/115`, r.status, r.body ?? "(no body)");
    await shot(s1, "00b-S1-removes-lab7-slot-115", "S1 (Dr. Somchai)", "L7-D01 resolved: slot 115 removed", { status: r.status });
    return;
  }
  say("slot 115 is no longer on S1's schedules");
  log.push({ file: null, step: "00b-L7-D01", note: "slot 115 not found on S1's schedules (already removed)", time: bkk() });
}, s1);

// Journey 3 setup first, because its slot must start a few minutes from now.
let f13Start = new Date(Math.ceil((Date.now() + 8 * 60_000) / 60_000) * 60_000);
let f13Id = null;
const f13Topic = `Final live F-13 ${tag}`;
await step("03a-book-soon", async () => {
  let ok = false;
  for (let i = 0; i < 4 && !ok; i++) {
    ok = await addSlot(s1, f13Start);
    if (!ok) f13Start = new Date(f13Start.getTime() + 35 * 60_000);
  }
  if (!ok) throw new Error("could not add the F-13 slot");
  f13Id = await book(c1, f13Start, f13Topic);
  say(`booked ${f13Id} at ${bkkTime(f13Start)}`);
}, s1);

// Journey 1: weekly series (F-10, F-03) -> customer filters by specialist and date (F-12) -> books (F-04) -> reload.
let w1 = null;
let w2 = null;
let j1Id = null;
const j1Topic = `Final live journey ${tag}`;
await step("01-series-filter-book", async () => {
  for (let d = 30; d < 45 && !w1; d++) {
    const base = new Date(Date.now() + d * 86_400_000);
    const minute = String(Math.floor(Math.random() * 20) + 20).padStart(2, "0");
    const start = new Date(`${bkkDate(base)}T15:${minute}:00+07:00`);
    await openSchedule(s1);
    await s1.getByLabel("Date").fill(bkkDate(start));
    await s1.getByLabel(/Start time/).fill(bkkTime(start));
    await s1.getByLabel("Duration").selectOption("30");
    await s1.getByLabel("Repeat weekly").check();
    await s1.getByLabel("Number of weeks").fill("2");
    await s1.getByRole("button", { name: "Add 2 weekly times" }).click();
    const notice = s1.getByText(/Added \d of 2 times\./);
    await notice.waitFor({ timeout: 15_000 });
    if ((await notice.textContent()).includes("Added 2 of 2")) { w1 = start; w2 = new Date(start.getTime() + 7 * 86_400_000); }
  }
  if (!w1) throw new Error("could not add a 2-week series");
  await outline(dayRow(s1, w1, `${bkkTime(w1)} to`));
  await shot(s1, "01a-S1-adds-weekly-series", "S1 (Dr. Somchai)", `F-10 / F-03: weekly series of 2 at ${bkkTime(w1)} from ${dayLabel(w1)}`);

  await c1.goto(`${BASE}/slots`);
  await c1.getByLabel("Specialist").selectOption(String(S1_ID));
  await c1.getByLabel("From").fill(bkkDate(w1));
  await c1.getByLabel("To").fill(bkkDate(w1));
  await c1.getByRole("button", { name: "Apply" }).click();
  await c1.getByRole("button", { name: /Hair transplant consultation.*Somchai/ }).click();
  await shot(c1, "01b-C1-filters-specialist-date", "C1 (Anan)", `F-12 AC-77/78: filtered to Dr. Somchai on ${bkkDate(w1)}`);
  await c1.getByRole("group", { name: "Choose a time" }).getByRole("button", { name: bkkTime(w1), exact: true }).click();
  await c1.getByLabel("What would you like to discuss?").fill(j1Topic);
  await c1.getByRole("button", { name: "Confirm booking" }).click();
  await c1.waitForURL(/\/bookings\/\d+$/, { timeout: 15_000 });
  j1Id = Number(c1.url().match(/\/bookings\/(\d+)$/)[1]);
  await c1.goto(`${BASE}/bookings/${j1Id}`);
  await c1.getByTestId("booking-detail").waitFor();
  await shot(c1, "01c-C1-booked-after-reload", "C1 (Anan)", `F-04: booking ${j1Id} read back after reload`, { bookingId: j1Id });
}, c1);

// Journey 2: move (F-07) -> clinic cancels with reason (F-11) -> history (F-14) for both roles.
await step("02-move-cancel-history", async () => {
  if (!j1Id) throw new Error("no booking from journey 1");
  await c1.goto(`${BASE}/bookings/${j1Id}`);
  await c1.getByRole("button", { name: "Change time" }).click();
  const target = c1.locator("#reschedule-slot option").filter({ hasText: `${dayLabel(w2)}, ${bkkTime(w2)}` });
  await c1.getByRole("combobox", { name: "Available time" }).selectOption(await target.first().getAttribute("value"));
  c1.once("dialog", (d) => d.accept());
  await c1.getByRole("button", { name: "Confirm change" }).click();
  await c1.getByText(/Booking moved to/).waitFor();
  await shot(c1, "02a-C1-moves-booking", "C1 (Anan)", `F-07: moved to the second week, ${dayLabel(w2)} ${bkkTime(w2)}`);

  await openSchedule(s1);
  const row = dayRow(s1, w2, j1Topic);
  await row.getByRole("button", { name: "Cancel booking" }).click();
  await s1.getByLabel("Reason").fill("Doctor unavailable (final demo)");
  await s1.getByRole("button", { name: "Confirm cancellation" }).click();
  await s1.getByText("Booking cancelled. The customer can see your reason.").waitFor();
  const bookingRow = s1.getByTestId("schedule-booking").filter({ hasText: j1Topic });
  await bookingRow.getByRole("button", { name: "History" }).click();
  await bookingRow.getByRole("list", { name: "History" }).getByRole("listitem").nth(2).waitFor();
  await outline(bookingRow);
  await shot(s1, "02b-S1-cancels-and-reads-history", "S1 (Dr. Somchai)", "F-11 + F-14: clinic cancellation with reason; History in the Bookings section");

  await c1.goto(`${BASE}/bookings/${j1Id}`);
  await c1.getByText("Cancelled by the clinic").first().waitFor();
  const history = c1.getByRole("region", { name: "History" });
  await history.getByRole("listitem").nth(2).waitFor();
  await outline(history);
  await shot(c1, "02c-C1-history-booked-moved-cancelled", "C1 (Anan)", "F-14 AC-83/88: Booked, Moved, Cancelled by the clinic: reason");
}, c1);

// Rule rejections and access (F-06, F-13, F-08, BR-15).
await step("04-rules", async () => {
  if (!f13Id) throw new Error("no soon booking");
  await c1.goto(`${BASE}/bookings/${f13Id}`);
  await c1.getByTestId("booking-detail").waitFor();
  const cancel = await api(c1, "POST", `/api/bookings/${f13Id}/cancel`);
  await panel(c1, "F-06 BR-09: cancel a booking that starts in under 24 hours (expected 422 CANCELLATION_CLOSED). The UI hides Cancel; the API is called directly.",
    `POST /api/bookings/${f13Id}/cancel`, cancel.status, cancel.body);
  await shot(c1, "04a-C1-cancel-inside-24h-422", "C1 (Anan)", "F-06: 422 CANCELLATION_CLOSED", { status: cancel.status, code: cancel.body?.code });

  await openSchedule(s1);
  const early = await api(s1, "POST", `/api/schedules/${SID}/bookings/${f13Id}/outcome`, { outcome: "COMPLETED" });
  await panel(s1, `F-13 BR-14: record Completed before the slot starts at ${bkkTime(f13Start)} (expected 422 BOOKING_NOT_STARTED)`,
    `POST /api/schedules/${SID}/bookings/${f13Id}/outcome {"outcome":"COMPLETED"}`, early.status, early.body);
  await shot(s1, "04b-S1-outcome-before-start-422", "S1 (Dr. Somchai)", "F-13: 422 BOOKING_NOT_STARTED", { status: early.status, code: early.body?.code });

  // F-08: S2 offers the same time; C1 already has a booking then.
  const s2mine = await api(s2, "GET", "/api/schedules/mine");
  const s2sid = s2mine.body.schedules[0].id;
  const created = await api(s2, "POST", `/api/schedules/${s2sid}/slots`, { startAt: f13Start.toISOString(), endAt: new Date(f13Start.getTime() + 30 * 60_000).toISOString() });
  if (created.status !== 201) throw new Error(`S2 could not add the overlap slot: ${created.status}`);
  await c1.goto(`${BASE}/bookings`);
  const overlap = await api(c1, "POST", "/api/bookings", { slotId: created.body.slot.id, topic: "Overlap check" });
  await panel(c1, `F-08 BR-11: book Dr. Nida at ${bkkTime(f13Start)} while already booked with Dr. Somchai then (expected 409 BOOKING_OVERLAP)`,
    `POST /api/bookings {"slotId":${created.body.slot.id}}`, overlap.status, overlap.body);
  await shot(c1, "04c-C1-overlap-409", "C1 (Anan)", "F-08: 409 BOOKING_OVERLAP", { status: overlap.status, code: overlap.body?.code });
  await api(s2, "DELETE", `/api/schedules/${s2sid}/slots/${created.body.slot.id}`);

  await s2.goto(`${BASE}/schedule`);
  const forbidden = await api(s2, "GET", `/api/schedules/${SID}/summary`);
  await panel(s2, `Backend protection BR-15: S2 (Dr. Nida) reads the summary of S1's schedule ${SID} (expected 403)`,
    `GET /api/schedules/${SID}/summary`, forbidden.status, forbidden.body);
  await shot(s2, "04d-S2-summary-other-schedule-403", "S2 (Dr. Nida)", "F-15 AC-92: 403 for another specialist", { status: forbidden.status, code: forbidden.body?.code });
}, c1);

// Journey 3: summary before, Completed after the start, summary after (F-13, F-15).
await step("03-outcome-summary", async () => {
  if (!f13Id) throw new Error("no soon booking");
  await openSchedule(s1);
  const before = await summaryPanel(s1);
  await shot(s1, "03b-S1-summary-before", "S1 (Dr. Somchai)", "F-15: summary before the outcome", { summary: before.body?.summary });
  const wait = f13Start.getTime() + 20_000 - Date.now();
  if (wait > 0) say(`waiting ${Math.ceil(wait / 1000)} s until ${bkkTime(f13Start)} has started…`);
  while (f13Start.getTime() + 20_000 > Date.now()) await sleep(5_000);
  await openSchedule(s1);
  const row = dayRow(s1, f13Start, f13Topic);
  s1.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Completed" }).click();
  await s1.getByText("Outcome recorded.").waitFor();
  await sleep(1500);
  const after = await summaryPanel(s1);
  await shot(s1, "03c-S1-completed-summary-after", "S1 (Dr. Somchai)", `F-13 + F-15 AC-93: Completed recorded; completed ${before.body?.summary?.completed} → ${after.body?.summary?.completed}`, { before: before.body?.summary, after: after.body?.summary });
  await c1.goto(`${BASE}/bookings/${f13Id}`);
  await c1.getByRole("region", { name: "History" }).getByText("Marked completed").waitFor();
  await shot(c1, "03d-C1-completed-with-history", "C1 (Anan)", "F-13 AC-76 + F-14: Completed, History shows Marked completed");
}, s1);

writeFileSync(resolve(OUT, "log.json"), JSON.stringify(log, null, 2));
const failed = log.filter((l) => l.failed);
say(failed.length ? `Done with ${failed.length} failed step(s): ${failed.map((f) => f.step).join(", ")}` : "Done. All steps captured.");
say(`Shots and log.json are in ${OUT}`);
await browser.close();
