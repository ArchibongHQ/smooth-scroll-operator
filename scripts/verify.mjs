#!/usr/bin/env node
/**
 * Smooth-Scroll Operator meta-command: verify a build end to end.
 *
 *   sso verify [--root <dir>] [--page <path>] [--port N] [--strict]
 *              [--fingerprint <hash>] [--out <dir>]
 *
 * --root is the directory SERVED (so the page's relative asset/engine
 * paths resolve); --page is the page inside it (default index.html).
 * COORDINATOR FIX (integration, 3 Dec 2026): the v1 demo lives at
 * demo/index.html and loads ../engine/smooth-scroll.js + assets/*.webp
 * relative to the REPO root. Serving only demo/ made /engine/* 404, so
 * the engine never loaded and shoot timed out on html.sc-ready. Run
 * `sso verify --root . --page demo/index.html` from the repo root.
 *
 * NEW in this operator (no earlier equivalent). Steps, in order:
 *   1. Read the build fingerprint marker from <root>/index.html. The demo
 *      page MUST contain a build-fingerprint marker — an HTML comment
 *      `<!-- sso-build-fingerprint: <hash> -->` or a meta tag
 *      `<meta name="sso-build-fingerprint" content="<hash>">` — carrying
 *      the staging build's hash/timestamp. Title/asset existence alone is
 *      NOT enough (M4: a stale build of the same demo has the same title
 *      and the same asset paths). If --fingerprint is given, the served
 *      marker must equal it; otherwise the marker found in the local file
 *      is the expected value. No marker anywhere = FAIL, exit 1.
 *   2. Serve the build on a free port (default: pick one; --port pins it),
 *      then confirm the SERVED page contains the expected fingerprint
 *      marker (the §7.2 "wrong site on the port" trap check, M4 version).
 *      Also record the served <title> for the report.
 *   3. Run shoot desktop 1440x900 + mobile 390x844 + reduced-motion
 *      (each into <out>/<lane>/, with report.json + sheet.png per lane).
 *      A lane that cannot run (no playwright-core / no Chrome) is SKIPPED
 *      with its reason printed — never passed — and verify exits 1.
 *   4. Run worldflight-assert ONLY if the page is a worldflight
 *      (data-sc-mode="worldflight" in the served HTML). The v1 demo is an
 *      acts page, so for v1 this is N/A with that reason recorded.
 *   5. Print a findings summary per lane, stop the server.
 *
 * Exit codes: 0 clean; 1 if any sub-step fails or --strict findings exist;
 * 2 usage error (missing --root, no index.html, no fingerprint marker).
 *
 * The shoot lanes resolve playwright-core from the CURRENT working
 * directory (the build/repo root), exactly as `sso shoot` does — run
 * `sso verify` from the build folder after `npm i playwright-core` there.
 */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(n);

const ROOT = path.resolve(arg("--root", "."));
const PAGE = arg("--page", "index.html");
const OUT = path.resolve(arg("--out", path.join(process.cwd(), "lab", "verify")));
const STRICT = has("--strict");
const EXPECTED_ARG = arg("--fingerprint", null);

function fail(msg, code = 1) {
  console.error(`verify: ${msg}`);
  process.exit(code);
}

const indexPath = path.join(ROOT, PAGE);
if (!fs.existsSync(indexPath)) fail(`no page ${PAGE} under --root ${ROOT}`, 2);

const MARKER_RE = /sso-build-fingerprint["'\s:=]+([A-Za-z0-9._:-]+)/;
// COORDINATOR FIX (integration, 3 Dec 2026): the demo page carries the
// marker as `sso-build: brief-sha256=<hex>` (comment + meta tag), not as
// `sso-build-fingerprint: <hash>`. Accept both forms: prefer the explicit
// `sso-build-fingerprint` marker, else extract the brief sha256 from an
// `sso-build` marker. The value compared served-vs-local is the hash.
const BRIEF_SHA_RE = /brief-sha256=([0-9a-f]{8,64})/;
const localHtml = fs.readFileSync(indexPath, "utf8");
const localMarker =
  (localHtml.match(MARKER_RE) || [])[1] ||
  (localHtml.match(BRIEF_SHA_RE) || [])[1] ||
  null;
if (!localMarker && !EXPECTED_ARG) {
  fail("no sso-build-fingerprint marker in index.html (M4: title/asset checks cannot tell a stale build from a fresh one). Add <!-- sso-build-fingerprint: <hash> --> to the demo page.", 2);
}
const expected = EXPECTED_ARG || localMarker;
if (EXPECTED_ARG && localMarker && EXPECTED_ARG !== localMarker) {
  fail(`--fingerprint ${EXPECTED_ARG} does not match the marker in index.html (${localMarker})`, 2);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("close", (code) => resolve({ code, out, err }));
    child.on("error", (e) => resolve({ code: -1, out, err: String(e) }));
  });
}

const portArg = arg("--port", null);
const port = portArg ? parseInt(portArg, 10) : await freePort();
if (!Number.isInteger(port) || port <= 0 || port > 65535) fail(`invalid --port ${portArg}`, 2);

// Serve the build.
const server = spawn(process.execPath, [path.join(HERE, "serve.mjs"), "--root", ROOT, "--port", String(port)], {
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOut = "", serverErr = "";
server.stdout.on("data", (d) => { serverOut += d; });
server.stderr.on("data", (d) => { serverErr += d; });

let ok = true;
const summary = [];
try {
  // Wait for the server to answer. The page URL is the page's directory
  // under the served root (so ../engine/* and assets/* resolve from ROOT).
  const base = `http://127.0.0.1:${port}`;
  const pageDir = path.posix.dirname(PAGE.replaceAll(path.sep, "/"));
  const pageUrl = pageDir === "." ? `${base}/` : `${base}/${pageDir}/`;
  let served = null;
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(pageUrl);
      if (r.ok) { served = await r.text(); break; }
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!served) {
    console.error(`verify: server did not answer on port ${port}.\n${serverOut}${serverErr}`);
    fail("serve step failed", 1);
  }
  const servedMarker =
    (served.match(MARKER_RE) || [])[1] ||
    (served.match(BRIEF_SHA_RE) || [])[1] ||
    null;
  const title = (served.match(/<title>(.*?)<\/title>/is) || [])[1] || "(no title)";
  console.log(`verify: serving ${ROOT} at ${base}/ — title: ${title}`);
  if (servedMarker !== expected) {
    console.error(`verify: BUILD FINGERPRINT MISMATCH — served marker is ${servedMarker || "(none)"}, expected ${expected}. This port may be serving a STALE build (M4 trap).`);
    ok = false;
  } else {
    console.log(`verify: served build fingerprint matches: ${expected}`);
  }
  const isWorldflight = served.includes('data-sc-mode="worldflight"');
  console.log(`verify: page mode: ${isWorldflight ? "worldflight" : "acts"}`);

  // Shoot lanes.
  const lanes = [
    { name: "desktop", args: ["--url", pageUrl, "--out", path.join(OUT, "desktop"), "--width", "1440", "--height", "900"] },
    { name: "mobile", args: ["--url", pageUrl, "--out", path.join(OUT, "mobile"), "--width", "390", "--height", "844"] },
    { name: "reduced-motion", args: ["--url", pageUrl, "--out", path.join(OUT, "reduced"), "--reduced-motion"] },
  ];
  for (const lane of lanes) {
    const laneArgs = [...lane.args];
    if (STRICT) laneArgs.push("--strict");
    console.log(`\n--- shoot: ${lane.name} ---`);
    const r = await run(process.execPath, [path.join(HERE, "shoot.mjs"), ...laneArgs], { cwd: process.cwd() });
    process.stdout.write(r.out);
    if (r.err) process.stderr.write(r.err);
    const reportPath = path.join(lane.args[lane.args.indexOf("--out") + 1], "report.json");
    let frames = 0;
    try {
      const rep = JSON.parse(fs.readFileSync(reportPath, "utf8"));
      frames = rep.report ? rep.report.length : 0;
    } catch { /* no report.json: lane did not complete */ }
    const sheet = path.join(lane.args[lane.args.indexOf("--out") + 1], "sheet.png");
    if (r.code === 0) {
      summary.push(`${lane.name}: PASS (${frames} frames, report ${reportPath}, sheet ${fs.existsSync(sheet) ? sheet : "(not built)"})`);
    } else if (/playwright-core not found|No installed Chrome found/.test(r.out + r.err)) {
      summary.push(`${lane.name}: SKIPPED — ${/playwright-core not found/.test(r.out + r.err) ? "playwright-core not installed in cwd" : "no installed Chrome found"} (lane never passed)`);
      ok = false;
    } else {
      summary.push(`${lane.name}: FAIL (exit ${r.code}, ${frames} frames, report ${reportPath})`);
      ok = false;
    }
  }

  // Worldflight assertions, only for worldflight pages.
  if (isWorldflight) {
    console.log("\n--- worldflight-assert ---");
    const r = await run(process.execPath, [path.join(HERE, "worldflight-assert.mjs"), "--url", pageUrl], { cwd: process.cwd() });
    process.stdout.write(r.out);
    if (r.err) process.stderr.write(r.err);
    summary.push(r.code === 0 ? "worldflight-assert: PASS" : `worldflight-assert: FAIL (exit ${r.code})`);
    if (r.code !== 0) ok = false;
  } else {
    console.log("\nworldflight-assert: N/A — demo v1 is an acts page, not a worldflight (decision D8).");
    summary.push("worldflight-assert: N/A — acts page, not worldflight");
  }
} finally {
  server.kill();
}

console.log("\n=== verify summary ===");
for (const line of summary) console.log(`  ${line}`);
if (!ok) {
  console.log("verify: FAILED (see summary above).");
  process.exit(1);
}
console.log("verify: clean.");
