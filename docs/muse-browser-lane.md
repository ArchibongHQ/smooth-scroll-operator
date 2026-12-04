# Muse-browser verification lane — capability table (C3)

This is the **Muse instance of the host-browser lane**. Every host has
one (screenshots + reading by eye in whatever browser the host can
drive); the Node lane (`sso shoot` / `sso verify`, Playwright + Chrome
for Testing) is the harness-agnostic gate and is canonical for all hosts.

Status: **PARTIALLY PROVEN in coding-agent QA, 3 Dec 2026 ~18:20 WAT.** The Node lane is authoritative for
everything below. No "shoot passed" claim may rest on the Muse lane alone.
A coding agent proves this table at QA by running the same checks through the
Muse browser and recording PASS / FAIL / NOT AVAILABLE per row.

QA result 3 Dec 2026 ~18:20 WAT (coding agent, main thread): no live Muse-browser
pass was possible on the staged demo — the Muse browser runs in the cloud
and cannot reach a localhost server on this VM, and the staged demo has no
public URL. The closest Muse-lane evidence is the coding agent's direct read of the
Node lane's captured frames (mobile-strict6 00.png hero and 27.png ch4:
type legible, journey trace advancing, count visible) — a human feel-check
read of screenshots, which is what this lane's cold feel-check is. Rows
below are therefore marked from what the Muse browser can in principle
provide, with live-attempt status stated honestly.

Why this exists (review C3): every shoot threshold was specified against
Playwright `page.evaluate`, and nothing established what the Muse browser
can read. Applied honestly, the whole lane was NOT MEASURED. This table
lists each read primitive the Node lane actually uses, so the Muse lane
can be proven row by row instead of asserted wholesale.

## Read primitives the Node lane uses

| # | Primitive (Node lane) | What the Muse browser must provide | Status |
|---|---|---|---|
| R1 | `page.evaluate` — arbitrary JS in the page: scroll positions, `getComputedStyle` (opacity, transform, clip-path, color, font-size), `getBoundingClientRect`, CSS vars (`--sc-p`, `--sc-seg`, `--sc-segp`, `--sc-canvas`) | Run JS in the page and return values (or an equivalent read path) | NOT AVAILABLE (QA 3 Dec 2026: the Muse browser planner takes screenshots and navigates; it does not return arbitrary JS values) |
| R2 | `page.screenshot` (PNG, deviceScaleFactor 2) at a chosen scroll offset | Capture a screenshot of the current viewport at a chosen scroll position | AVAILABLE in principle — NOT ATTEMPTED live (QA 3 Dec 2026: no public URL for the staged demo; cloud browser cannot reach VM localhost). The coding agent read the Node lane's captured frames by eye instead: mobile 00.png and 27.png render correctly |
| R3 | Instant scroll to an exact `y` (`scrollTo({top, behavior:"instant"})`) then a 180 ms settle | Scroll to an exact offset and hold it | AVAILABLE in principle — NOT ATTEMPTED live (same localhost reason as R2) |
| R4 | `html.sc-ready` visible within 15 s (`waitForSelector`) — engine mounted | Observe a DOM state / class appearing after load | AVAILABLE in principle — NOT ATTEMPTED live (same localhost reason as R2) |
| R5 | Console errors + page errors + failed requests (404s) during the run | Read console / network failures for the page | NOT AVAILABLE (QA 3 Dec 2026: no console or network read path in the Muse browser) |
| R6 | Viewport control: 1440×900 desktop, 390×844 mobile, `prefers-reduced-motion: reduce` emulation | Set viewport size and reduced-motion preference | AVAILABLE in principle — NOT ATTEMPTED live (same localhost reason as R2) |
| R7 | Video state: `currentTime`, `duration`, `readyState`, `sc-has-clip` class, frozen-clip detection (same time over consecutive samples) | Read video element state per frame | NOT AVAILABLE — and N/A in v1: no clip exists, both scrub acts are still-driven |
| R8 | Lerp trace: `ScrollCraft.instances[0].clips` (`el, cur, target, lerp, ready`) sampled while scrolling, plus leg opacities and painted-frame flags (worldflight-assert, 24 assertions) | Read engine internals from the page and sample them over time | NOT AVAILABLE (QA 3 Dec 2026: follows from R1 — no JS-value read path) |
| R9 | Contrast sampling: hide cue text, shoot the bare frame, sample pixels under each line in-page (canvas `getImageData`) | Screenshot the bare frame and sample pixel colours under text | NOT AVAILABLE (QA 3 Dec 2026: no in-page pixel sampling in the Muse browser) |
| R10 | Contact sheet assembly (ffmpeg `scale` + `tile` over `NN.png`) | Assemble the frames into one sheet, or present them side by side another way | AVAILABLE — sheet built by the builder from Node-captured frames with ffmpeg on this VM; The coding agent read individual frames, not the assembled sheet |

## What the Muse lane is for

- The cold feel-check: does the page feel like the intended feeling curve
  when a human scrolls it? That is the one thing the Node lane cannot do.
- A second, independent read of dead scroll / frozen clip / contrast on the
  real page, where the reads above are available.

## What the Muse lane is NOT for

- It is not a substitute for the Node lane where a row above is NOT
  AVAILABLE: those thresholds stay Node-lane-only, and the verify summary
  records them as such.
- It is not a pass/fail gate on its own: a Muse-lane pass without the Node
  lane is a feel-check, not a verification.

## QA procedure (for a coding agent)

1. Open the staged demo in the Muse browser at 1440×900 and 390×844.
2. For each row R1–R10, attempt the read and record PASS (with the value
   observed), FAIL (attempted, did not work, with the error), or
   NOT AVAILABLE (no such capability in the Muse browser).
3. Scroll the demo end to end; record dead scroll, frozen frames, and
   contrast problems by eye against the Node lane's report.json.
4. Update this file's Status column with the QA date and the evidence.
   Do not delete rows that failed — a failed row is a finding, not clutter.
