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
// Final mode: requirement -> "PASS/FAIL/SKIPPED/INCOMPLETE; version", filled from the final run.
const FINAL_RESULTS = {};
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
      const final = FINAL_RESULTS[req] ?? `[PENDING: result on the final release]`;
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
