# Verify

For the approved collection's functional, fallback, and deployment acceptance
procedure, also read [approved-collection.md §7](approved-collection.md#7-require-visual-and-functional-evidence-before-delivery). Test the final files, preserve
failed evidence, and identify the rerun that resolves each finding.

A scroll page cannot be checked by looking at it. It has no single state: every
scroll position is a different frame, and the failures live between the two you
happened to look at. So walk it mechanically.

```bash
sso serve --root <build> --port 4500 &
sso verify --url http://localhost:4500 --out lab/shots
sso verify --url http://localhost:4500 --out lab/mobile --width 390 --height 844
sso verify --url http://localhost:4500 --out lab/reduced --reduced-motion
```

Then **read `sheet.png`**. The whole point of shooting contiguously is looking
at the frames side by side; a folder of PNGs does not get looked at that way.

Two setup facts that will otherwise waste a pass:

- **Serve it.** `file://` blocks the blob fetch the engine uses for clips, so
  the page silently falls back to posters and proves nothing.
- **Real Chrome, not bundled Chromium.** Chromium ships without an h264
  decoder, so every clip fails to paint and the run "passes" against posters.
  The harness resolves installed Chrome; override with `SSO_CHROME`.

**Confirm the port is serving YOUR build before trusting any run.** A stale
server on the same port serves a stale build with the same title and the same
asset paths. Title and asset-existence checks cannot catch that. Every built
page carries a build-fingerprint marker (an HTML comment plus a meta tag with
the build hash and timestamp); `sso verify` compares the served marker against
the build just produced and refuses to shoot a mismatch. If you check by hand:

```bash
curl -s http://localhost:45XX | grep -o 'sso-build[^>]*'
```

A marker that does not match the build you just produced means you are shooting
yesterday's build. Stop, restart the server on a free port, and check again.

---

## The two lanes, and the per-lane reporting rule

There are two verification lanes, and they are not interchangeable.

- **The Node lane** (`sso verify`, the ported `shoot.mjs` harness driving
  installed Chrome) is authoritative wherever it can measure: playhead settle
  (`|cur - target| < 0.002`), dead scroll, frozen clips, cue peaks, and
  composited contrast. It samples within each act (default 6 positions per act)
  rather than uniformly down the document, so findings do not appear and vanish
  with unrelated edits.
- **The host-browser lane** is the `/qa` pass: screenshots and reading by eye
  in whatever browser the host can drive (on Muse: the Muse browser — see
  `docs/muse-browser-lane.md` for its capability table). It has no
  established read path for a video's `currentTime` mid-scrub, a cue's
  computed opacity, a rail's `scrollWidth`, or composited contrast. Applied
  honestly, its thresholds are NOT MEASURED, not passed.

**Never claim "shoot passed" from one lane alone.** Every finding in the report
must say which lane it came from, and anything the host-browser lane cannot
measure belongs on the NOT VERIFIED list, not in a pass. A lane that cannot
measure cannot be the authority for that threshold.

---

## What the harness reports

**DEAD SCROLL**: consecutive positions where nothing changed: no cue moved, no
clip time advanced, no rail travelled, no wipe progressed, no stage shifted.
Real dead scroll means the reader is turning the wheel and being given nothing.
Fix by shortening the act's span or adding a cue. Authored silence is not dead
scroll, but only when BRIEF.md names it: an empty viewport you meant reads as
anticipation; an empty viewport you did not mean reads as a page that failed to
load, and the harness reports both the same way.

**Bespoke fixed stages must report their visible state.** A split stage, live
canvas, or other page-local system can use ordinary `flow` acts only as scroll
markers while every visible change happens on a fixed layer outside the engine.
The harness cannot infer that layer's semantics. Put `data-sc-verify-state` on
the fixed stage and update its value to a compact signature of the values that
actually paint: divider position, scene opacity, canvas phase, custom film
time, or similar. The detector then checks those flow spans too. Do not publish
raw scroll progress just to make the check green. If progress is changing while
the composition is not, that is the exact failure this path is meant to catch.
Round and publish the rendered values. For an intentional resolved hold, set
`data-sc-verify-hold="true"` only while the hold is active. Reduced-motion fixed
stages may use the same attribute for deliberately stable frames, which still
require manual contact-sheet review. These two attributes are harness-side
only: the engine never reads them, and no page code may depend on the engine
reading them.

**FROZEN CLIP**: a scrub stage is on screen, the reader is scrolling, and the
clip's playhead is not moving. Dead scroll cannot see this, because the stage
itself *is* moving: a still photograph is sliding up the page, which is the
worst-looking failure this kit can produce. The harness samples each scrub act's
**entry and exit slides**, not only its pinned travel. A hold on the first or
last frame is always reported. A hold in the middle is only reported once it
outlasts any plausible `data-sc-dwell` settle. The check is skipped under
reduced motion, where no clip is ever fetched on purpose. The fix is almost
never per-page: the engine maps clip time across the stage's whole visible life
by default. A page that reports this has usually opted out with
`data-sc-clip-map="travel"`, or is running an engine copy from before that
default existed. In v1, a still-driven scrub act has no clip at all, so the
frozen-clip check does not apply to it; the brief must say the act is
still-driven, and the contact sheet is the check that the still's `--sc-p`
motion actually moves.

**CUES THAT NEVER PEAK**: an element that never reaches full opacity anywhere.
Usually a cue window too narrow for its act, or ramps that eat the whole
window. Widen the window or set explicit ramps. A kinetic heading is read
through its line units, not through the element: the engine forces the element
itself to opacity 1 and carries the real value on `.sc-split__i`, so reading
the element reports every kinetic headline as fully present even on frames
where every line is at 0.

**CONTRAST**: measured on the **composited page**, not on the source video. The
harness hides the text, re-shoots the same frame, and samples the real
background under each line, so scrims, gradients and blends are all included.
Elements with their own opaque background are graded against that fill instead.
Three things it gets right that a hand-rolled version usually does not: the
direction is picked per line (light type fails on the brightest patch under it;
dark type on the darkest); the sampled rect is clamped to the viewport; fixed
chrome is hidden with the text.

### The scrim has to be a SIBLING of the copy, never a child

The pass hides `[data-sc-cue],[data-sc-cue] *,[data-sc-copy],[data-sc-copy] *`
before photographing the frame underneath a line. `visibility: hidden` hides an
element's pseudo-elements too, so a scrim written as `.mycopy::before` is hidden
along with the text it exists to protect, and the pass grades the line against
the raw film every time. The tell: you strengthen the scrim and the reported
numbers do not move at all. If a contrast number is unchanged to two decimals
after a real change, stop tuning and check what is actually being composited.

### Known limitations of the contrast pass

- **Cues are keyed by their text.** Two cues that share a string are collapsed
  into one row, and the reported worst frame is the worse of the two.
- **Lines under 0.85 opacity are skipped.** A headline parked at 0.6 over a
  bright frame is never graded, so "contrast clean" can still hide a legibility
  problem. Look at the sheet for anything that reads washed out. Author the
  fade-outs to land between sample positions: shorten `rampOut` so the cue is at
  full opacity at one sample and gone by the next, rather than sitting at 0.5 on
  the sample in between. Fix the ramp, not the sampling.
- **The floor is not size-aware.** It reports below 3:1 as a failure and 3:1 to
  4.5:1 as thin (THIN). WCAG allows 3:1 for large text, so a display headline in
  the thin band is usually fine and a 16px caption in it is not. The `--strict`
  rule: THIN is a warning except on body-size text, where it fails.
- **Acts with no `[data-sc-cue]` elements are not graded at all.** Copy on plain
  canvas is a static case, but it is unmeasured.
- **Ordinary `flow` acts are excluded from dead-scroll checks.** A bespoke fixed
  experience built over flow markers must use `data-sc-verify-state`, or the
  harness will skip its visible timeline.
- **A `pan` act whose rail does not overflow is reported as healthy.** Measure
  `rail.scrollWidth - innerWidth` yourself; a green run does not cover it. See
  devices.md §3.

**Console errors and failed requests**: a 404 on a clip degrades to a poster
silently, which looks fine and is not.

---

## What the harness cannot tell you

Read the sheet for these. They are the ones that matter most.

- **Whether the composition is any good.** Copy landing on the busiest part of
  the frame, a subject cropped at an unfortunate point, an act whose end frame
  is a dark empty corner.
- **Whether the motion is smooth.** Contiguous frames prove the clip advances;
  they do not prove it advances evenly.
- **Whether the page means anything.** Six acts that each work and together say
  nothing is the most expensive failure available here.

---

## NOT VERIFIED list

The following are never covered by a green run, and stay in every build report
as not verified until the named check is actually done:

- **A real phone.** Headless Chrome cannot reproduce an iPhone's video decoder,
  autoplay policy, Low Power Mode, or touch scrolling.
- **iOS priming.** Whether a clip paints on a real iPhone after the first
  gesture, in Low Power Mode, and after the hero's megabytes are still
  downloading when the first touch lands.
- **Contrast on lines under 0.85 opacity.** Skipped by the pass; check by eye.
- **Acts with no cues.** Not graded for contrast at all.
- **Pan-rail overflow.** A rail that does not overflow is reported healthy;
  measure it by hand.
- **Anything the host-browser lane cannot read.** Playhead settle, cue opacity,
  composited contrast, and rail overflow are NOT MEASURED in that lane.

---

## The manual passes

**Reduced motion.** Clips are never fetched, posters hold, copy still cues. The
page must remain comprehensible, not merely not-crash. This doubles as the
low-bandwidth check. Comprehensible includes **reachable**: check that no
content was deleted rather than merely stilled. A `pan` rail is the case that
bites, because zeroing its transform parks it on its first screenful. The
engine now hands the stage back as a native scroll region, so confirm on the
sheet that the rail shows real content and that items past the fold can still be
got to. Nothing in the harness reports this.

**Mobile.** Pinned stages use `100svh` so the URL bar does not cause a jump.
Copy reflows and does not collide with the fixed bar. Confirm the phone encodes
actually load. Check the portrait crop of every clip: a 16:9 move composed
around left-hand negative space loses exactly that space at 9:16. Mobile is a
first-class target, not a check at the end.

### The phone is a different machine

Headless Chrome on the build box cannot reproduce an iPhone's video decoder,
its autoplay policy, Low Power Mode, or touch scrolling. On one upstream build
every probe reported the hero clip scrubbing perfectly for **four consecutive
rounds while the real phone showed a frozen frame**. A green harness run says
the page is correct where the harness runs. It says nothing about iOS video.

What iOS does to a scrub clip, and what the engine handles for you:

- iOS will not *paint* a muted video that has never been played. Seeks land,
  `seeked` fires, and the picture stays on one frame. The decoder has to be
  primed with one `play()`/`pause()`.
- The engine primes each clip at `loadedmetadata` (a muted inline `play()`
  needs no gesture outside Low Power Mode) and retries on `touchstart`,
  `touchend`, `pointerdown`, `click` and `scroll`. `touchend` matters: the HTML
  spec's activation-triggering events include `touchend` but **not**
  `touchstart`.
- A prime must be re-attemptable per clip. A one-shot prime on first touch
  loses a race: the reader touches to scroll within the first second, while
  the hero's megabytes are still downloading, and the shot is spent on a
  sourceless element.
- iOS may leave a `play()` promise pending forever, and may leave `seeking`
  true forever. Both were permanent silent freezes; the engine now releases
  the priming flag on a timer and re-issues any seek stuck past 700ms. The
  reveal also fires on a 2.5s timeout, never only on `seeked`.

Do not re-implement any of that in page JS, and do not strip it when copying
the engine. If a phone still shows a frozen clip, the cause is past what this
machine can measure, which is what the next section is for.

### Ship the diagnostic with the site

`references/device-diag.html` is a standalone page that scrubs the suspect
clip two ways (blob URL, exactly as the engine loads it, and direct file src)
beside a known-good clip, prints a MOVING / FROZEN verdict over each pane, and
reports prime results, seek counts and distinct painted frames. Edit its
`TESTS` array to point at the build's own clips, deploy it next to the site,
and one screenshot from the phone isolates the layer: blob loading, the file,
the device's decode policy, or the engine's lifecycle. Deploy it **with** the
first mobile fix, not after the fourth.

### Ask what differs before asking what's broken

"Desktop works, the phone does not" reads as a platform difference and invites
platform theories. **"One clip works and another does not, on the same device"**
cannot be a platform difference. Before theorising, write down every way the
working case differs from the broken one; the bug lives in that list.

**Keyboard.** Tab through. Focus order matches visual order, the focus ring is
visible against every ground it crosses, and nothing reachable is parked at
opacity 0. Cues set `pointer-events: none` when faded, but a focusable element
inside a faded cue is still a trap. The engine centres a focused element inside
a `[data-sc-act]` when its cue computes under 0.85, but it does not fix a
pinned act: a pinned stage holds one viewport position for the entire act, so
centring is only achievable by scrolling backwards out of the act, which parks
progress at 0 and leaves the cue dark. **On a pinned act, park the act at the
progress where the focused element's own cue is open.** That is page-local work,
because only the page knows which cue belongs to which control.

**Fresh eyes.** Look again later. Timing you tuned for twenty minutes reads
differently when you have forgotten what it is supposed to do.

---

## Failures worth knowing about

Each of these shipped once during the upstream skill's own build, and each
looked fine until it was measured.

| Symptom | Cause |
|---|---|
| A hero headline wrapped to six lines | `max-width` in `ch` on a **container**: `ch` resolves against the container's font-size, not the display size of the heading inside it |
| Centred copy hanging off the left edge | `inset-inline` declared **after** `left: 50%`; the shorthand resets `left` to auto |
| An act that never pins, silently | An author rule setting `position` on the stage. The engine now warns in the console |
| A stray headline painted over a later section | Cues frozen at their last value when their act scrolled out of range |
| A clip stuck on its poster at the top of its act | The reveal waits for a `seeked` event, and a clip already at time 0 never seeks |
| A closing CTA that fades out before the page ends | A two-value cue on the last act, plus a tall section after it |
| Copied headings reading "even whenbreakfast" | Line-split spans abutting with no whitespace between them |
| A headline from act 2 overlapping act 3, failing contrast on the way | A one-value hold cue on a middle act. Only the last act may hold |
| A phone-only contrast failure on a trail-anchored act | The trail scrim aimed at the corner the copy leaves below 860px. The engine now switches it to a band |
| A rail act that shows one frozen screenful under reduced motion | `[data-sc-pan] { transform: none }` deleting the navigation. The engine now falls back to a scroll region |
| Two washed-out video acts no scrim tuning could rescue | Flat supplied footage with no white point. Grade the intermediate, not the CSS |
| A blank stage for the first viewport of a pinned act | A two-value first cue with no ground. Ground or greet |
| A rail heading dragged off-screen under reduced motion | The scroll-region fallback snap-centres a single wide track; keep the act heading outside the region, or give the rail multiple snap stops |
| Keyboard focus landing on a control nobody can see | The browser's scroll-into-view parks the element barely on screen, which is where its cue has not opened. The engine now centres it on `focusin` when the element is inside a `[data-sc-act]` and its cue is under 0.85 |
| A figure or drop numeral rendering as a plain bar | `data-sc-reveal` on type with `line-height` below 1. `clip-path` is relative to the border box |
| An image three times too tall, pushing its own label off the fold | `width` overridden in CSS while `height` still resolves to the HTML attribute. Override both or neither |
| An inverted section rendering its old ink, graded in the wrong direction | `--sc-ink` redefined on the subtree without restating `color` |
| A ground colour arriving a section late | `drift` on a page of short acts; several are part-way through at once. Paint grounds per section |
| Every cue and reveal in a quiet act snapping 0 to 1 | A pinned act at `data-sc-span` ≤ 1, which is one pixel of travel. Minimum useful pinned span is ~1.2 |
| A clip that scrubs beautifully, stops, and then slides up the page as a still photograph | The clip was mapped to the act's pinned travel. The engine now maps clip time across the stage's whole visible life by default |
| A custom fixed stage passing while its first screens do nothing | The page used `flow` markers, which are excluded from dead-scroll checks, but published no `data-sc-verify-state` |
| The hero clip frozen on a real iPhone, later clips fine, every probe green | iOS never paints an unplayed muted video, and the one-shot gesture prime was spent while the hero was still downloading. The engine now primes per clip at `loadedmetadata` and retries on every gesture, including `touchend` |
| A phone clip soft and stuttering while the same file is smooth on desktop | A landscape mobile encode in a portrait viewport: cover-fit decoded the full frame and threw three quarters of it away. Cut the phone clips portrait from the masters |
| Four rounds of mobile fixes verified green, phone still broken | Headless Chrome cannot reproduce the iOS decoder, Low Power Mode, or touch. Deploy `references/device-diag.html` beside the site on the first mobile report |

Operational note: a `sso verify` run can take the background server process down
with it when it finishes. Check the port before the next pass and restart
`sso serve` if it dropped.
