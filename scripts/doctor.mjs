#!/usr/bin/env node
/**
 * Smooth-Scroll Operator preflight. Run this BEFORE the interview, not
 * after the first failure.
 *
 *   node scripts/doctor.mjs            check everything
 *   node scripts/doctor.mjs --probe    REFUSED in v1 (see below)
 *   sso doctor [--probe]
 *
 * Port of upstream scroll-craft scripts/doctor.mjs (179 lines, v0.3.1),
 * renamed per PORT-SPEC §2 with the review fixes applied. Fresh write from
 * the spec; no upstream code was executed.
 *
 * REVIEW FIXES APPLIED (see CLI-PORT-NOTES.md for file:line evidence):
 * - N4: ffmpeg selection is FIRST candidate past 200 filters wins — the
 *   loop breaks on the first candidate whose -filters output exceeds 200
 *   lines. PORT-SPEC §2's "picks the candidate with the most filters" was
 *   wrong; this file implements the code's actual behaviour, and the
 *   PORT-SPEC §2 wording is corrected to match the code (not the reverse).
 * - N5: Chrome candidates include the glob
 *   ~/.cache/ms-playwright/chromium-<ver>/chrome-linux64/chrome (newest first).
 *   The dead literal path ~/.cache/ms-playwright/chrome-linux64/chrome is
 *   DROPPED — it does not exist on this VM.
 * - M5: there is NO KIE key row and NO .env reading anywhere in this file.
 *   Upstream doctor.mjs walked up 8 levels reading .env contents for
 *   KIE_AI_API_KEY; the port does not. The KIE row is replaced by a media
 *   row: "Muse-generated images/video (v1 route) — no key, no spend".
 * - --probe REFUSES plainly (exit 2, no network call, no balance read):
 *   "Asset generation via kie.ai is not configured in Smooth-Scroll
 *   Operator v1…" (same message as scripts/generate.mjs).
 * - playwright-core is INFORMATIONAL ONLY (severity "verify", never
 *   required): a missing playwright-core never fails doctor.
 * - Env renames: SSO_FFMPEG (legacy SCROLLCRAFT_FFMPEG fallback),
 *   SSO_CHROME (legacy SCROLLCRAFT_CHROME fallback). When both old and new
 *   are set, the SSO_* value is tried FIRST in the candidate order.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { paths } from "./workspace.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const rows = [];
const add = (sev, name, ok, detail, fix) => rows.push({ sev, name, ok, detail, fix });

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------- node ----
const major = Number(process.versions.node.split(".")[0]);
add("required", "node", major >= 18, `v${process.versions.node}`,
  "Install Node 18 or newer.");

// -------------------------------------------------------------- ffmpeg ----
// N4: FIRST candidate past 200 filters wins (loop breaks). This is the
// upstream code's actual behaviour; "richest wins" was a spec error.
function globWinGet() {
  const home = process.env.USERPROFILE || process.env.HOME || "";
  const base = path.join(home, "AppData/Local/Microsoft/WinGet/Packages");
  if (!fs.existsSync(base)) return [];
  const out = [];
  for (const d of fs.readdirSync(base)) {
    if (!/^Gyan\.FFmpeg/i.test(d)) continue;
    const inner = path.join(base, d);
    for (const e of fs.readdirSync(inner)) {
      const p = path.join(inner, e, "bin/ffmpeg.exe");
      if (fs.existsSync(p)) out.push(p);
    }
  }
  return out;
}

const ffmpegEnv = process.env.SSO_FFMPEG || process.env.SCROLLCRAFT_FFMPEG;
if (process.env.SSO_FFMPEG && process.env.SCROLLCRAFT_FFMPEG) {
  console.error("SSO_FFMPEG wins over legacy SCROLLCRAFT_FFMPEG (both are set).");
}
const candidates = [
  ffmpegEnv,
  "ffmpeg",
  ...globWinGet(),
  "/usr/local/bin/ffmpeg",
  "/opt/homebrew/bin/ffmpeg",
  "/usr/bin/ffmpeg",
  "/snap/bin/ffmpeg",
].filter(Boolean);

let ffmpeg = null, filterCount = 0;
for (const c of candidates) {
  const out = run(c, ["-hide_banner", "-filters"]);
  if (!out) continue;
  const n = out.split("\n").length;
  if (n > filterCount) { filterCount = n; ffmpeg = c; }
  if (n > 200) break; // first candidate past 200 wins (N4)
}
add("required", "ffmpeg (full build)", filterCount > 200,
  ffmpeg ? `${ffmpeg}  (${filterCount} filters)` : "not found",
  "A stripped ffmpeg lacks scale/fps/psnr and the webp muxer. Install a full build (Windows: winget install Gyan.FFmpeg) or set SSO_FFMPEG to one.");

if (ffmpeg && filterCount > 200) {
  const enc = run(ffmpeg, ["-hide_banner", "-encoders"]) || "";
  add("optional", "  └ libwebp encoder", /libwebp/.test(enc),
    /libwebp/.test(enc) ? "present" : "missing",
    "Posters fall back to JPEG. Not fatal, just heavier.");
}

// ---------------------------------------------------------- playwright ----
// Informational only: never required, never fails the run.
let pw = false, pwWhere = "";
try {
  createRequire(path.join(process.cwd(), "package.json"))("playwright-core");
  pw = true; pwWhere = "resolves from cwd";
} catch {
  try {
    createRequire(path.join(HERE, "package.json"))("playwright-core");
    pw = true; pwWhere = "resolves from the skill, but NOT from cwd";
  } catch { pwWhere = "not installed"; }
}
add("verify", "playwright-core", pw, pwWhere,
  "Run `npm i playwright-core` inside the build folder. Only needed for the optional local verification pass (sso shoot / sso verify); the Muse-browser /qa lane does not need it.");

// -------------------------------------------------------------- chrome ----
// N5: glob ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome, newest
// first. The dead literal ~/.cache/ms-playwright/chrome-linux64/chrome path
// is NOT in this list.
function globPlaywrightChrome() {
  const base = path.join(process.env.HOME || "", ".cache/ms-playwright");
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base)
    .filter((d) => /^chromium-/.test(d))
    .sort()
    .reverse()
    .map((d) => path.join(base, d, "chrome-linux64/chrome"))
    .filter((p) => fs.existsSync(p));
}

const chromeEnv = process.env.SSO_CHROME || process.env.SCROLLCRAFT_CHROME;
if (process.env.SSO_CHROME && process.env.SCROLLCRAFT_CHROME) {
  console.error("SSO_CHROME wins over legacy SCROLLCRAFT_CHROME (both are set).");
}
const chrome = [
  chromeEnv,
  // Windows
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  // macOS
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  // Linux
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  ...globPlaywrightChrome(),
].find((p) => p && fs.existsSync(p));
add("verify", "Chrome", Boolean(chrome), chrome || "not found",
  "Install Chrome, or set SSO_CHROME to an executable.");

// --------------------------------------------------------------- media ----
// M5 / PORT-SPEC §6: the upstream KIE_AI_API_KEY row is REPLACED, not ported.
// No key is read, no .env is read, no network is attempted. v1 assets are
// Muse-generated images/video: no key, no spend.
add("optional", "media (v1 route)", true,
  "Muse-generated images/video (v1 route) — no key, no spend",
  "");
add("optional", "kie.ai generation", false,
  "not configured in v1 (see `sso generate`)",
  "Paid generation needs Peter's explicit approval, a key via the secure flow, and a re-run of doctor --probe.");

// ----------------------------------------------------------- workspace ----
let ws = null;
try {
  ws = paths();
  add("required", "workspace", true, `${ws.workspace}\n      via ${ws.via}`, "");
  add("optional", "  └ registry", fs.existsSync(ws.fingerprints),
    fs.existsSync(ws.fingerprints) ? "present" : "not created yet",
    "Run `sso workspace --ensure` to create it.");
} catch (e) {
  add("required", "workspace", false, e.message, "Fix or delete the offending config file (.smooth-scroll.json / .scrollcraft.json).");
}

// -------------------------------------------------------------- report ----
const mark = (r) => (r.ok ? "\u001b[32m ok \u001b[0m" : r.sev === "required" ? "\u001b[31mFAIL\u001b[0m" : "\u001b[33mwarn\u001b[0m");
console.log("\nsmooth-scroll-operator preflight\n");
for (const r of rows) {
  console.log(` [${mark(r)}] ${r.name.padEnd(22)} ${r.detail}`);
  if (!r.ok && r.fix) console.log(`        ${"\u001b[2m"}${r.fix}${"\u001b[0m"}`);
}

const hardFails = rows.filter((r) => !r.ok && r.sev === "required");
const softFails = rows.filter((r) => !r.ok && r.sev !== "required");
console.log("");
if (hardFails.length) {
  console.log(`\u001b[31m${hardFails.length} required check(s) failed. Fix these before building.\u001b[0m\n`);
  process.exit(1);
}
console.log(softFails.length
  ? `\u001b[33mReady, with ${softFails.length} optional item(s) missing (see above).\u001b[0m\n`
  : "\u001b[32mReady.\u001b[0m\n");

// --probe is accepted but inert in v1: it REFUSES plainly (exit 2) and
// attempts no network call and no balance read. (PORT-SPEC §2/§6, M5.)
if (process.argv.includes("--probe")) {
  console.log("Asset generation via kie.ai is not configured in Smooth-Scroll Operator v1. The v1 demo uses Muse-generated images/video. To enable paid generation later, this needs Peter's explicit approval, a key via the secure flow, and a re-run of doctor --probe.");
  process.exit(2);
}
