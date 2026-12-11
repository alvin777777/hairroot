// Assembles the Deliverable 2 report into one Markdown file for build-report.mjs.
// Directives in docs/deliverables/d2/report.md:
//   <!-- include: path -->            the repository document, headings demoted by two levels
//   <!-- excerpt: path from to lang --> lines from..to of a file as a code block
//   <!-- matrix -->                   the requirements-to-verification results matrix
// Usage: node d2-assemble.mjs <out.md> [--report docs/.../report.md] [--mode d2|final]
// --mode final adds the earlier result as history and a "Final result and version" column that stays
// [PENDING] until FINAL_RESULTS below is filled from the run on the final release.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => readFileSync(join(root, p), "utf8");
const args = process.argv.slice(2);
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const out = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const reportPath = flag("--report", "docs/deliverables/d2/report.md");
const mode = flag("--mode", "d2");
if (!out) {
  console.error("Usage: node d2-assemble.mjs <out.md>");
  process.exit(2);
}

function demote(md) {
  let fence = false;
  return md
    .split("\n")
    .map((line) => {
      if (/^```/.test(line)) fence = !fence;
      if (fence) return line;
      if (/^#{1,4} /.test(line)) return "##" + line;
      // Repository-relative links do not work inside a PDF: keep the text only.
      return line.replace(/\[([^\]]+)\]\((?!https?:)[^)]+\)/g, "$1");
    })
    .join("\n");
}

function excerpt(path, from, to, lang) {
  const lines = read(path).split("\n").slice(Number(from) - 1, Number(to));
  return `*${path}, lines ${from}–${to}*\n\n\`\`\`${lang}\n${lines.join("\n")}\n\`\`\``;
}

// Test ID -> files that contain it, found by scanning the test folders.
const testFiles = {};
for (const dir of ["server/tests", "client/tests", "e2e/tests", "server/scripts"]) {
  let entries = [];
  try { entries = readdirSync(join(root, dir)); } catch { continue; }
  for (const f of entries) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    for (const id of new Set(read(`${dir}/${f}`).match(/\bT-\d+[a-c]?\b/g) ?? [])) {
      (testFiles[id] ??= new Set()).add(`${dir}/${f}`);
    }
  }
}

function expand(cell) {
  const ids = [];
  for (const part of cell.split(/[;,]/)) {
    const range = part.match(/T-(\d+) to T-(\d+)/);
    if (range) for (let n = +range[1]; n <= +range[2]; n++) ids.push(`T-${n}`);
    else ids.push(...(part.match(/\b[TM]-\d+[a-c]?\b/g) ?? []));
  }
  return ids;
}

const CANDIDATE = "`v0.3.0-rc1` (`8e8ae59`)";
// Final mode: the last column is computed from the verbose logs of the run on the final release
// (docs/deliverables/final/evidence/v1-*.txt). A requirement is PASS only if every planned test ID
// appears in a passing line and none in a failing line. Manual checks map to their own evidence.
const FINAL_VERSION = "`v1.0.0` (`63ecd40`)";
const FINAL_EVIDENCE = "docs/deliverables/final/evidence";
const FINAL_MANUAL = {
  "M-01": "M-01 on the live `v1.0.0`, 12 Dec 2026: booking 1 (created 22 Nov) read back after the final redeploy (D.5)",
  "M-02": "M-02 on the `v1.0.0` tag: passed (`v1-m02-secrets.txt`)",
};
const FINAL_RESULTS = {};
function finalOutcomes() {
  const passed = new Set();
  const failed = new Set();
  for (const name of ["v1-server.txt", "v1-client.txt", "v1-e2e.txt"]) {
    let text = "";
    try { text = read(`${FINAL_EVIDENCE}/${name}`); } catch { continue; }
    for (const line of text.split("\n")) {
      const ids = line.match(/\bT-\d+[a-c]?\b/g);
      if (!ids) continue;
      if (line.includes("✓")) ids.forEach((id) => passed.add(id));
      if (line.includes("×") || line.includes("✘")) ids.forEach((id) => failed.add(id));
    }
  }
  let t101 = null;
  try {
    const p95 = [...read(`${FINAL_EVIDENCE}/v1-t101.txt`).matchAll(/"p95Ms": ([\d.]+)/g)].map((m) => +m[1]);
    const ok = (read(`${FINAL_EVIDENCE}/v1-t101.txt`).match(/"passed": true/g) ?? []).length;
    if (p95.length && ok === p95.length) t101 = `T-101: ${p95.length} runs, p95 ${Math.min(...p95)}–${Math.max(...p95)} ms ≤ 500 ms`;
  } catch {}
  return { passed, failed, t101 };
}
function finalResult(req, ids, outcomes) {
  if (req === "NFR-11" || req === "NFR-12") {
    return `PASS; ${FINAL_VERSION}: deploy run 48839075026 from \`main\`, migration job hairroot-migrate-g9hpt, revision hairroot-sha-63ecd40738e3-48839075026-1, \`/api/version\` and footer show \`63ecd40\` (D.5)`;
  }
  const tests = ids.filter((id) => id.startsWith("T-"));
  const manual = ids.filter((id) => id.startsWith("M-"));
  const notes = [];
  let ok = true;
  for (const id of tests) {
    if (id === "T-101") { if (outcomes.t101) notes.push(outcomes.t101); else ok = false; continue; }
    if (outcomes.failed.has(id) || !outcomes.passed.has(id)) ok = false;
  }
  for (const id of manual) {
    if (FINAL_MANUAL[id]) notes.push(FINAL_MANUAL[id]);
    else return `[PENDING: ${id} on the live final release]`;
  }
  if (!ok) return `FAIL or not run on ${FINAL_VERSION}: check D.1`;
  const suite = tests.filter((id) => id !== "T-101");
  return [`PASS; ${FINAL_VERSION}`, ...(suite.length ? [`${suite.length === 1 ? suite[0] : `${suite.length} tests`} passed in the final suites (D.1)`] : []), ...notes].join("; ");
}
// Manual checks repeated on the candidate, with their evidence.
const MANUAL_ON_CANDIDATE = {
  "M-01": "M-01 repeated on the live candidate 4 Dec 2026: booking created before the deploy read back (E.4)",
  "M-02": "M-02 repeated on the candidate 3 Dec 2026: passed (`rc1-m02-secrets.txt`)",
};
function matrix() {
  const rows = read("docs/traceability.md")
    .split("\n")
    .filter((l) => /^\| (FR|BR|NFR)-\d+ \|/.test(l))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
  const head = mode === "final"
    ? "| Req. | Feature | Sprint | AC or target | Planned tests | Actual test files or method | Earlier result (history) | Final result and version |\n|---|---|---|---|---|---|---|---|"
    : "| Req. | Feature | Sprint | AC or NFR verification | Planned tests | Actual test files | Implemented | Result and version |\n|---|---|---|---|---|---|---|---|";
  const outcomes = mode === "final" ? finalOutcomes() : null;
  const body = rows.map(([req, feature, sprint, ac, tests]) => {
    const ids = expand(tests);
    // Folder is implied by the name: *.api/*.unit = server/tests, *.test.tsx = client/tests, *.spec.ts = e2e/tests.
    const files = [...new Set(ids.flatMap((id) => [...(testFiles[id] ?? [])]))].map((f) => f.split("/").pop());
    const manual = ids.filter((id) => id.startsWith("M-"));
    const missing = ids.filter((id) => id.startsWith("T-") && !testFiles[id]);
    const s3 = sprint.trim() === "3";
    const f13 = /F-13/.test(feature);
    let implemented, result;
    if (s3 && f13) {
      implemented = "Yes (F-13)";
      result = `Passed in full suites on ${CANDIDATE}`;
    } else if (s3) {
      implemented = "No (planned)";
      result = "Planned; not run";
    } else if (req === "NFR-11" || req === "NFR-12") {
      implemented = "Yes";
      result = `Lab 5 pipeline; CI \`test-and-docker\` on every PR; candidate deploy run 47108800366 passed`;
    } else if (manual.length && files.length === 0 && missing.length === 0) {
      implemented = "Yes";
      const rechecked = manual.filter((m) => MANUAL_ON_CANDIDATE[m]).map((m) => MANUAL_ON_CANDIDATE[m]);
      const open = manual.filter((m) => !MANUAL_ON_CANDIDATE[m]);
      result = [`${manual.join(", ")} manual (Deliverable 1)`, ...rechecked, ...(open.length ? [`${open.join(", ")} candidate recheck pending`] : [])].join("; ");
    } else {
      implemented = "Yes";
      result = `Passed in full suites on ${CANDIDATE}${manual.length ? `; ${manual.join(", ")} manual (Deliverable 1)` : ""}`;
    }
    if (!s3 && missing.length) result += `; Sprint 3 tests ${missing.join(", ")} planned, not yet written`;
    const fileCell = files.join("<br>") || (manual.length ? "Manual check" : "—");
    if (mode === "final") {
      const final = FINAL_RESULTS[req] ?? finalResult(req, ids, outcomes);
      return `| ${req} | ${feature} | ${sprint} | ${ac} | ${tests} | ${fileCell} | ${implemented === "Yes" || implemented === "Yes (F-13)" ? result : "Not implemented at the candidate"} | ${final} |`;
    }
    return `| ${req} | ${feature} | ${sprint} | ${ac} | ${tests} | ${fileCell} | ${implemented} | ${result} |`;
  });
  return `${head}\n${body.join("\n")}`;
}

const md = read(reportPath)
  .replace(/<!-- include: (\S+) -->/g, (_, p) => demote(read(p)))
  .replace(/<!-- excerpt: (\S+) (\d+) (\d+) (\w+) -->/g, (_, p, a, b, lang) => excerpt(p, a, b, lang))
  .replace("<!-- matrix -->", matrix());
mkdirSync(dirname(resolve(out)), { recursive: true });
writeFileSync(resolve(out), md);
console.log(`Wrote ${resolve(out)}`);
