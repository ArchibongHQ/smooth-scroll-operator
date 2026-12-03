#!/usr/bin/env node
/**
 * Smooth-Scroll Operator worldflight rig assertions. Not a contact sheet:
 * these are the mechanical claims the mode makes, checked one at a time.
 *
 *   node scripts/worldflight-assert.mjs --url http://localhost:4520
 *   sso worldflight-assert --url <u>
 *
 * Smooth-Scroll Operator worldflight script, rewritten for this operator.
 * Fresh write from the spec; no earlier code was executed.
 *
 * C1 FIX (the load-bearing fix — REVIEW C1 / decision D1): the earlier
 * lerp trace read `window.__sc.clips`, a hook the engine NEVER defines
 * (the only occurrence of `__sc` in the whole earlier repo is that one
 * read; the engine publishes the same data at
 * `ScrollCraft.instances[0].clips`). The earlier assert therefore died
 * with an unhandled rejection before assertions 6–24 ever ran. This port
 * REWRITES the trace to read `ScrollCraft.instances[0].clips` — the real,
 * harness-used surface (shoot.mjs already reads it this way). It does NOT
 * invent a `window.__sc` hook, and it does NOT preserve a hook that never
 * existed. If `ScrollCraft.instances[0].clips` is unavailable, the five
 * lerp assertions FAIL with that note instead of crashing.
 *
 * N6 FIX: the lerp assertion compares against the CONFIGURED lerp, not
 * exact 0.18. The configured value is read from `data-sc-lerp` on the
 * worldflight root, else on documentElement, else the 0.18 default. A demo
 * that sets a custom lerp is graded against its own setting; the assertion
 * is named "lerp rate matches the configured lerp" and prints both values.
 *
 * Other changes vs the earlier version (stated, not silent):
 * - Env rename: SSO_CHROME (legacy SCROLLCRAFT_CHROME fallback); N5 glob
 *   ~/.cache/ms-playwright/chromium-<ver>/chrome-linux64/chrome (newest first);
 *   the dead literal chrome-linux64 path is dropped.
 * - Missing playwright-core or missing Chrome now exit 1 with a plain
 *   message (the earlier version crashed with an uncaught require / launch error).
 *
 * 24 assertions execute per run (the five lerp assertions exist in both
 * the trace-present and trace-missing branches, so the file has 29 textual
 * ok() calls — exactly 24 run), exit 1 on any fail. Node-lane check only: there is no
 * Muse-browser equivalent for the 70-frame rAF lerp trace — if it cannot
 * run, report it as not run, with the reason, never as passed.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

let chromium;
try {
  ({ chromium } = createRequire(path.join(process.cwd(), "package.json"))("playwright-core"));
} catch {
  console.error("playwright-core not found. Run this in the build project after:\n  npm i playwright-core");
  process.exit(1);
}

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 && argv[i + 1] ? argv[i + 1] : d; };
const URL = arg("--url", "http://localhost:4520");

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

const CHROME = [
  process.env.SSO_CHROME || process.env.SCROLLCRAFT_CHROME,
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

if (!CHROME) {
  console.error("No installed Chrome found. Set SSO_CHROME to its path.");
  process.exit(1);
}

let pass = 0, fail = 0;
const ok = (name, cond, note = "") => {
  if (cond) { pass++; console.log(`  PASS  ${name}${note ? "  " + note : ""}`); }
  else { fail++; console.log(`  FAIL  ${name}${note ? "  " + note : ""}`); }
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// ============================================================ desktop ======
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("html.sc-ready", { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  const geom = await page.evaluate(() => {
    const segs = [...document.querySelectorAll("[data-sc-segment]")];
    const total = segs.reduce((s, el) => s + (parseFloat(el.dataset.scW) || 1.3), 0);
    const spacer = document.querySelector("[data-sc-spacer]");
    const stage = document.querySelector("[data-sc-world]");
    const root = document.querySelector('[data-sc-mode="worldflight"]');
    // N6: configured lerp — data-sc-lerp on the mount root, else on
    // documentElement, else the 0.18 engine default.
    const configuredLerp = parseFloat(
      (root && root.dataset.scLerp) || document.documentElement.dataset.scLerp || "0.18",
    ) || 0.18;
    return {
      vh: innerHeight, total,
      weights: segs.map((el) => parseFloat(el.dataset.scW) || 1.3),
      spacerH: spacer.getBoundingClientRect().height,
      wantH: Math.round((total + 1) * innerHeight),
      docH: document.body.scrollHeight,
      stagePos: getComputedStyle(stage).position,
      stageRect: (({ top, left, width, height }) => ({ top, left, width, height }))(stage.getBoundingClientRect()),
      copyPos: getComputedStyle(document.querySelector("[data-sc-world-copy]")).position,
      seam: parseFloat(document.querySelector('[data-sc-mode="worldflight"]').dataset.scSeam),
      configuredLerp,
    };
  });
  console.log(`\nDESKTOP  vh=${geom.vh}  weights=[${geom.weights}]  total=${geom.total}vh  configured lerp=${geom.configuredLerp}`);

  ok("spacer height = (sum weights + 1) x vh",
    Math.abs(geom.spacerH - geom.wantH) <= 1, `got ${Math.round(geom.spacerH)}px want ${geom.wantH}px`);
  ok("document scroll height is the spacer",
    Math.abs(geom.docH - geom.wantH) <= 2, `doc ${geom.docH}px`);
  ok("stage is position:fixed and fills the viewport",
    geom.stagePos === "fixed" && geom.stageRect.height === geom.vh && geom.stageRect.top === 0);
  ok("copy layer is position:fixed", geom.copyPos === "fixed");

  // Nothing in flow but the spacer: at any scroll position, the only static or
  // relative element that extends past the fold is the spacer and its ancestors.
  const flow = await page.evaluate(() => {
    const bad = [];
    document.querySelectorAll("body *").forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.position === "absolute") return;
      if (el.hasAttribute("data-sc-spacer") || el.hasAttribute("data-sc-mode")) return;
      const r = el.getBoundingClientRect();
      if (r.height > 4 && r.bottom > innerHeight + 4) {
        bad.push(el.tagName + "." + (el.className || "").toString().slice(0, 30));
      }
    });
    return bad;
  });
  ok("nothing in document flow but the spacer", flow.length === 0, flow.join(", "));

  // ---- lerp convergence, inside one leg ----------------------------------
  // C1: reads ScrollCraft.instances[0].clips (the real surface), NOT
  // window.__sc.clips (which never existed in the earlier version). If the surface is
  // absent, the trace reports { missing: true } and the five assertions
  // below FAIL with that note instead of crashing the run.
  const seg0 = geom.weights[0];
  const A = Math.round(0.10 * seg0 * geom.vh);
  const B = Math.round(0.85 * seg0 * geom.vh);
  await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), A);
  await page.waitForTimeout(1400);

  const trace = await page.evaluate(({ y }) => new Promise((res) => {
    const v = document.querySelectorAll("[data-sc-segment] video")[0];
    const insts = (window.ScrollCraft && window.ScrollCraft.instances) || [];
    const clips = [].concat(...insts.map((i) => i.clips || []));
    const clip = clips.find((c) => c.el === v);
    if (!clip) { res({ missing: true }); return; }
    const s = [];
    scrollTo({ top: y, behavior: "instant" });
    let n = 0;
    (function f() {
      s.push(+v.currentTime.toFixed(4));
      if (++n < 70) requestAnimationFrame(f);
      else res({ s, target: clip.target * (v.duration || 1), dur: v.duration, lerp: clip.lerp });
    })();
  }), { y: B });

  if (trace.missing) {
    console.log("  lerp trace unavailable: ScrollCraft.instances[0].clips not found on this page");
    ok("playhead is lerped, not written 1:1", false, "no lerp trace: ScrollCraft.instances[0].clips missing");
    ok("playhead is strictly monotone toward its target", false, "no lerp trace: ScrollCraft.instances[0].clips missing");
    ok("playhead does not overshoot", false, "no lerp trace: ScrollCraft.instances[0].clips missing");
    ok("playhead converges on the target", false, "no lerp trace: ScrollCraft.instances[0].clips missing");
    ok("lerp rate matches the configured lerp", false, "no lerp trace: ScrollCraft.instances[0].clips missing");
  } else {
    const seq = trace.s;
    const start = seq[0], end = seq[seq.length - 1];
    const distinct = [...new Set(seq)];
    const monotone = seq.every((v, i) => i === 0 || v >= seq[i - 1] - 1e-6);
    const overshoot = Math.max(...seq) - trace.target;
    console.log(`  playhead ${start.toFixed(3)}s -> ${end.toFixed(3)}s  target ${trace.target.toFixed(3)}s  lerp ${trace.lerp} (configured ${geom.configuredLerp})  ${distinct.length} distinct values`);
    ok("playhead is lerped, not written 1:1", distinct.length >= 4, `${distinct.length} distinct steps across 70 frames`);
    ok("playhead is strictly monotone toward its target", monotone);
    ok("playhead does not overshoot", overshoot <= 0.02, `max excess ${overshoot.toFixed(4)}s`);
    ok("playhead converges on the target", Math.abs(end - trace.target) < 0.05,
      `residual ${Math.abs(end - trace.target).toFixed(4)}s`);
    // N6: compare against the CONFIGURED lerp, not exact 0.18.
    ok("lerp rate matches the configured lerp", Math.abs(trace.lerp - geom.configuredLerp) < 1e-9,
      `got ${trace.lerp}, configured ${geom.configuredLerp}`);
  }

  // ---- deadband: no seek thrash while the page is still -------------------
  // COORDINATOR FIX (integration, 3 Dec 2026): the playhead converges
  // asymptotically (lerp), so it can still be creeping toward its target
  // when this test starts — residual 0.040s in one run, 0.002s in the
  // next — and its final convergence seek lands inside the count window.
  // A 100ms-stability poll does not catch it (seeks are sparse near
  // convergence). Wait for the residual itself to fall below 0.01s
  // (tighter than the 0.05s the convergence test accepts), then count.
  await page.waitForTimeout(900);
  for (let k = 0; k < 50; k++) {
    const settled = await page.evaluate(() => {
      const insts = (window.ScrollCraft && window.ScrollCraft.instances) || [];
      const clips = [].concat(...insts.map((i) => i.clips || []));
      if (!clips.length) return true;
      return clips.every((c) => Math.abs(c.target * ((c.el && c.el.duration) || 1) - (c.el ? c.el.currentTime : 0)) < 0.01);
    });
    if (settled) break;
    await page.waitForTimeout(100);
  }
  const seeks = await page.evaluate(() => new Promise((res) => {
    let n = 0;
    const vs = [...document.querySelectorAll("video")];
    const h = () => n++;
    vs.forEach((v) => v.addEventListener("seeked", h));
    setTimeout(() => { vs.forEach((v) => v.removeEventListener("seeked", h)); res(n); }, 1000);
  }));
  ok("deadband holds: no seeks over 1s of stillness", seeks === 0, `${seeks} seeked events`);

  // ---- crossfade band ----------------------------------------------------
  const boundary = seg0 * geom.vh;
  const half = (geom.seam / 2) * geom.vh;
  const band = [];
  // COORDINATOR FIX (integration, 3 Dec 2026): the engine updates leg
  // opacity in read(), which runs on the next rAF after the scroll event —
  // and under headless Chrome on a loaded VM that rAF can land more than
  // 120ms after the scrollTo. A fixed 120ms wait sampled the PREVIOUS
  // position's opacity (probe: 120ms gave [0,0,0.5,0.844,0.844], 600ms
  // gave the exact [0,0.156,0.5,0.844,1]). Poll-for-stable does NOT work
  // either: a stale opacity is also stable, so it breaks immediately on
  // the old value (run 4: [0,0,0.156,0.156,0.844]). Wait for a POSITIVE
  // signal instead: the engine's own per-leg local progress
  // (instances[0].worlds[0].segs[].local) matching the value the target
  // scroll position implies. Only then read the DOM opacity.
  const readOps = () => page.evaluate(() => {
    const segs = [...document.querySelectorAll("[data-sc-segment]")];
    return segs.map((s) => +(parseFloat(getComputedStyle(s).opacity) || 0).toFixed(4));
  });
  const expectedLocals = (y) => {
    const t = y / geom.vh;
    let c0 = 0;
    return geom.weights.map((w) => {
      const l = Math.max(0, Math.min(1, (t - c0) / w));
      c0 += w;
      return l;
    });
  };
  for (let i = 0; i < 5; i++) {
    const y = Math.round(boundary - half + (2 * half) * (i / 4));
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    const want = expectedLocals(y);
    for (let k = 0; k < 60; k++) {
      const got = await page.evaluate(() => {
        const inst = (window.ScrollCraft && window.ScrollCraft.instances[0]) || null;
        const w = inst && inst.worlds && inst.worlds[0];
        return w ? w.segs.map((s) => +(s.local || 0)) : null;
      });
      if (got && got.every((v, j) => Math.abs(v - want[j]) < 0.005)) break;
      await page.waitForTimeout(50);
    }
    band.push(await readOps());
  }
  const incoming = band.map((b) => b[1]);
  const outgoing = band.map((b) => b[0]);
  console.log(`  seam band  incoming=[${incoming}]  outgoing=[${outgoing}]`);
  ok("incoming leg opacity is strictly monotone across the seam",
    incoming.every((v, i) => i === 0 || v > incoming[i - 1]));
  ok("incoming leg starts at 0 and ends at 1", incoming[0] <= 0.02 && incoming[4] >= 0.98);
  // The outgoing leg must hold at full strength for the whole dissolve and only
  // release once the incoming one covers it completely. A crossfade where BOTH
  // sides are partly transparent shows the page ground through the middle of
  // the seam, which is the flash this mode exists to remove.
  ok("outgoing leg holds full opacity while the incoming one is still arriving",
    incoming.every((v, i) => v >= 0.999 || outgoing[i] >= 0.999), `[${outgoing}]`);
  ok("outgoing leg only releases once it is fully covered",
    outgoing[4] === 0 && incoming[4] >= 0.999);

  // ---- copy transform cap ------------------------------------------------
  const maxT = [];
  for (let i = 0; i <= 12; i++) {
    const y = Math.round((geom.docH - geom.vh) * (i / 12));
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(60);
    maxT.push(await page.evaluate(() => {
      let m = 0;
      document.querySelectorAll("[data-sc-copy]").forEach((el) => {
        const t = new DOMMatrixReadOnly(getComputedStyle(el).transform);
        m = Math.max(m, Math.abs(t.m42), Math.abs(t.m41));
      });
      return +m.toFixed(2);
    }));
  }
  const worstT = Math.max(...maxT);
  ok("copy never translates past 4vh", worstT <= geom.vh * 0.04 + 1,
    `worst ${worstT}px, cap ${(geom.vh * 0.04).toFixed(0)}px`);

  // ---- every leg reaches full opacity, every clip leaves its poster -------
  const reach = {};
  for (let i = 0; i <= 24; i++) {
    const y = Math.round((geom.docH - geom.vh) * (i / 24));
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(260);
    const s = await page.evaluate(() => [...document.querySelectorAll("[data-sc-segment]")].map((el, i) => ({
      i, op: parseFloat(getComputedStyle(el).opacity) || 0,
      painted: el.classList.contains("sc-has-clip"),
    })));
    s.forEach((x) => {
      reach[x.i] = reach[x.i] || { op: 0, painted: false };
      reach[x.i].op = Math.max(reach[x.i].op, x.op);
      reach[x.i].painted = reach[x.i].painted || x.painted;
    });
  }
  ok("every leg reaches full opacity",
    Object.values(reach).every((r) => r.op >= 0.99),
    Object.entries(reach).map(([i, r]) => `${i}:${r.op.toFixed(2)}`).join(" "));
  ok("every leg paints a real frame (no clip stuck on poster)",
    Object.values(reach).every((r) => r.painted),
    Object.entries(reach).map(([i, r]) => `${i}:${r.painted ? "clip" : "POSTER"}`).join(" "));

  ok("no console errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  await page.close();
}

// ==================================================== reduced motion =======
{
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce",
  });
  const media = [];
  page.on("request", (r) => { if (/\.(mp4|webm)(\?|$)/.test(r.url())) media.push(r.url()); });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("html.sc-ready", { timeout: 15000 });
  await page.waitForTimeout(800);
  console.log("\nREDUCED MOTION");

  const rmSeen = { legs: {}, copy: {} };
  for (let i = 0; i <= 20; i++) {
    const h = await page.evaluate(() => document.body.scrollHeight - innerHeight);
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), Math.round(h * (i / 20)));
    await page.waitForTimeout(90);
    const s = await page.evaluate(() => ({
      legs: [...document.querySelectorAll("[data-sc-segment]")].map((el) => ({
        op: parseFloat(getComputedStyle(el).opacity) || 0,
        poster: (() => { const p = el.querySelector(".sc-world__poster"); return p ? getComputedStyle(p).transform : "none"; })(),
      })),
      copy: [...document.querySelectorAll("[data-sc-copy]")].map((el) => ({
        t: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 24),
        op: parseFloat(getComputedStyle(el).opacity) || 0,
        tf: getComputedStyle(el).transform,
      })),
    }));
    s.legs.forEach((l, k) => {
      rmSeen.legs[k] = rmSeen.legs[k] || { op: 0, tf: new Set() };
      rmSeen.legs[k].op = Math.max(rmSeen.legs[k].op, l.op);
      rmSeen.legs[k].tf.add(l.poster);
    });
    s.copy.forEach((c) => {
      rmSeen.copy[c.t] = rmSeen.copy[c.t] || { op: 0, tf: new Set() };
      rmSeen.copy[c.t].op = Math.max(rmSeen.copy[c.t].op, c.op);
      rmSeen.copy[c.t].tf.add(c.tf);
    });
  }
  await page.waitForTimeout(500);

  ok("no clip is ever fetched", media.length === 0, media.join(", "));
  ok("every leg's poster still reaches full opacity",
    Object.values(rmSeen.legs).every((l) => l.op >= 0.99),
    Object.entries(rmSeen.legs).map(([i, l]) => `${i}:${l.op.toFixed(2)}`).join(" "));
  ok("no poster transform",
    Object.values(rmSeen.legs).every((l) => [...l.tf].every((t) => t === "none")));
  ok("every copy block still reaches full opacity",
    Object.values(rmSeen.copy).every((c) => c.op >= 0.99),
    Object.entries(rmSeen.copy).map(([t, c]) => `${c.op.toFixed(2)} "${t}"`).join(" | "));
  ok("no copy transform",
    Object.values(rmSeen.copy).every((c) => [...c.tf].every((t) => t === "none")));
  await page.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
