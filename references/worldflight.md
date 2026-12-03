# Worldflight: the continuous-world page mode

Act mode cuts the page into pinned blocks. That is the right shape for a page of
chapters and the wrong shape for one unbroken camera move, and building a
continuous world out of acts produces exactly the page an owner described as
"awful": you scroll down, the stage unsticks, a static page slides past, clean
horizontal edges travel up the screen, and then you start scrolling down again.
Every one of those defects is the same defect. A pinned act is a block in the
document, and a document made of blocks has seams.

Worldflight removes the seams by removing the blocks.

There is **one** `position: fixed` stage for the whole page. Every leg of the
flight is mounted in it at once and stays mounted. The only element in document
flow is an empty spacer. Scroll drives two things and nothing else: the film
timeline and the opacity of the overlay. Nothing travels, nothing pins, nothing
unpins, and there is no boundary anywhere for a seam to show at.

---

## 1. The markup

```html
<div data-sc-mode="worldflight" data-sc-seam="0.12">

  <div data-sc-world>
    <div data-sc-segment data-sc-w="0.95" data-sc-linger="0.3"
         data-sc-waypoint="Surface">
      <img class="sc-world__poster" src="assets/p1.webp" alt="" decoding="async">
      <video data-sc-src="assets/leg1.mp4"
             data-sc-src-mobile="assets/leg1-m.mp4"></video>
    </div>
    <div data-sc-segment data-sc-w="0.9" data-sc-linger="0.42"
         data-sc-waypoint="Thermocline">
      <img class="sc-world__poster" src="assets/p2.webp" alt="" decoding="async">
      <video data-sc-src="assets/leg2.mp4"
             data-sc-src-mobile="assets/leg2-m.mp4"></video>
    </div>
    <!-- legs in flight order, as many as the world has -->
  </div>

  <div data-sc-world-copy>
    <div class="sc-world__scrim sc-scrim sc-scrim--band"></div>
    <div class="sc-copy sc-copy--lead" data-sc-copy data-sc-window="hero"> … </div>
    <div class="sc-copy sc-copy--trail" data-sc-copy data-sc-window="0.38 0.66"> … </div>
    <div class="sc-copy sc-copy--lead" data-sc-copy data-sc-window="finale"> … </div>
  </div>

  <div data-sc-spacer aria-hidden="true"></div>
</div>
```

`ScrollCraft.mount(document)` as usual. The mode composes with nothing else on
the page: a worldflight page has no acts.

### Attributes

| Attribute | On | Default | What it does |
|---|---|---|---|
| `data-sc-mode="worldflight"` | mode root | n/a | Turns the page into one flight. |
| `data-sc-seam` | mode root | `0.12` | Crossfade band, in viewport-heights of scroll. Clamped 0.02 to 0.4. |
| `data-sc-world` | stage | n/a | The single fixed stage. Gets `.sc-world`. |
| `data-sc-segment` | leg | n/a | One leg. Holds a poster and a clip. |
| `data-sc-w` | leg | `1.3` | Scroll this leg owns, in viewport-heights. |
| `data-sc-linger` | leg | `0` | Dwell remap for this leg only. Clamped to 0.6. |
| `data-sc-waypoint` | leg | n/a | Label published on the waypoint event. |
| `data-sc-world-copy` | copy layer | n/a | Fixed overlay. Gets `.sc-world__copy`. |
| `data-sc-copy` | copy block | n/a | A windowed block of type. |
| `data-sc-window` | copy block | n/a | `hero` \| `finale` \| `from to [in [out]]`. |
| `data-sc-spacer` | spacer | n/a | The scroll track. Engine sets its height. |
| `data-sc-lerp` | root or `<video>` | `0.18` | Playhead smoothing. See devices.md. |

The engine generates no DOM here, the same as in act mode. It sets the spacer's
height, and it writes opacity, visibility and z-index on the legs. Everything
else is markup you wrote.

---

## 2. The scroll track

The spacer's height is **(sum of the leg weights + 1) viewport-heights**, set in
pixels so it and the stage are measured on the same ruler (the stage is sized in
`svh`, and on a phone `vh` and `svh` are different numbers). The `+ 1` is not
padding. Without it the track ends at the exact scroll position where the last
leg reaches progress 1, so the final second of the last clip is a place the
reader can never come to rest. Position along the track, `t`, is measured in
viewport-heights; leg *i* owns `[c_i, c_i + w_i)`, and its local progress is
`(t - c_i) / w_i`, remapped through `lingerEase`.

---

## 3. The seam

Two things make a boundary between clips invisible, and both are required.

**The assets have to match at the seam** (section 6). The engine cannot fix a
mismatched cut.

**The crossfade has to be one-sided.** Over the seam band the incoming leg fades
up from 0 to 1 while the outgoing leg holds at full strength underneath it, and
the outgoing leg only drops to zero once it is completely covered. Fading both
sides at once puts the page ground through the middle of every seam, which reads
as a flash. z-index favours the current leg (120) over the rest (100 + opacity
× 10). Each side of the band is half a seam width, so each leg holds its seam
frame for about 0.06vh of scroll. Nothing ever swaps a `src`. A src swap is a
black frame, and a black frame is the cut this mode exists to remove.

---

## 4. The copy contract

Copy lives in one fixed layer above the stage. Each block declares a window
against the **whole track**, not against a leg.

- `data-sc-window="hero"`: present from the first pixel, fades out by 0.62 of
  the first leg. A hero that fades IN has to fade in over an empty first screen.
- `data-sc-window="finale"`: fades in from 0.4 of the last leg and holds to the
  end.
- `data-sc-window="0.38 0.66"`: a plateau window across those track fractions:
  ramps in over the first 30%, holds at full opacity, ramps out over the last
  30%. Add a third and fourth number to set the ramps yourself. The plateau is
  not decoration: a pure triangle touches opacity 1 for one instant.

**The only transform on the copy side is `translateY`, and it is capped at 4vh
across the whole window** (from +2vh to -2vh). Pointer events are handed back
to a block only above opacity 0.5. `.sc-world__scrim` is provided for a scrim
div on the copy side. Shape it to where the copy actually sits.

---

## 5. The route rail

The engine publishes the current leg index as `--sc-seg` and its local progress
as `--sc-segp`, on the mode root and on `:root`, and fires a `sc:waypoint`
CustomEvent (bubbling, `detail: { index, count, label, el, progress }`) whenever
the leg changes. It renders no rail. Build the rail in the page:

```js
addEventListener('sc:waypoint', (e) => {
  document.querySelectorAll('.rail__leg').forEach((el) => {
    el.setAttribute('aria-current', String(+el.dataset.leg === e.detail.index));
  });
});
```

---

## 6. The seam law for assets

A worldflight is only as good as the joins between its clips. Two architectures
work; nothing else does.

**Architecture A (preferred): chain on start images only.** Each leg is
generated from a start image and left to end wherever it ends. The next leg's
start image is a frame pulled from the previous leg's **encoded** mp4. Never
force an end-image wide shot: an image-to-image model asked to hit both ends
resolves the conflict by pulling the camera back, and every leg ends up as the
same wide establishing shot.

**Architecture B: connector legs.** Where two existing clips have to meet, cut a
short connector whose start frame comes from the previous leg and whose end
frame is the next leg's actual first frame.

Extract from the ENCODED mp4, not the source render. The encode changes the
pixels, and a poster or a chain frame taken from the pre-encode master does not
match the frame the browser will actually decode:

```bash
# last frame of the previous leg, as the next leg's start image
ffmpeg -sseof -0.15 -i legN.mp4 -frames:v 1 -q:v 2 chainN.png
# first frame of a leg, for its poster
ffmpeg -i legN.mp4 -frames:v 1 -q:v 3 pN.webp
```

### Encoding

Same rules as any scrub clip, and they matter more here because a worldflight
has more of them mounted at once: GOP 8 desktop, GOP 4 mobile; ship
`data-sc-src-mobile` for every leg; posters as WebP, extracted as above.

---

## 7. Loading

A leg is fetched only while the reader is within **±1.6vh** of it. Loading the
whole flight up front is tens of megabytes before the first frame paints.
Until a leg's first real frame has painted, its poster carries the move with a
push-in (`scale(1.03 + local × 0.14)`). Under reduced motion **no clip is ever
fetched**. The posters are the film, they cross-dissolve through exactly the
same seams at exactly the same scroll positions, the same copy windows open and
close, and every transform is dropped. The whole story still reads.

## 7b. The spacer is sized once, at mount

`layout()` writes the spacer height as `(total + 1) * innerHeight`. If
`innerHeight` reports 0 at that moment the spacer is set to **0px**, the page
has no scroll track, and the flight never advances. It fails silently and it
looks like success. Do not fix it in the engine. One resize makes it re-measure
correctly, so send one from the page once the window and the fonts have settled:

```js
function relayout() { dispatchEvent(new Event('resize')); }
addEventListener('load', relayout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
```

Check it with one line, and check it before blaming anything else:

```js
document.documentElement.scrollHeight   // must be ~(sum of weights + 1) * innerHeight
```

## 7c. Pace: one speed, and slower than you think

**Inconsistent pace is the worse fault.** Leg weight divided by clip length is
how fast the world moves under the reader's hand. If that number varies from leg
to leg, the world surges and drags for no reason the reader can see. Give every
leg with the same clip length the **same weight**, and give a longer clip a
proportional one.

```
rate = weight / clip_seconds        // hold this within a few percent everywhere
```

**Then slow it down.** **0.21 to 0.22vh per second of film is a good floor for
a world you fly through.** 0.14 to 0.19 is noticeably fast. That line is a
dead-scroll guardrail, not a taste ceiling. **Damp the playhead and widen the
joins.** `data-sc-lerp` defaults to 0.18; **0.12 is the better default for a
worldflight**. Widen `data-sc-seam` from 0.12 to ~0.16 for the same reason.
Changing weights moves every leg boundary, so **every `data-sc-window` has to be
recomputed** against the new track and then re-checked on screen.

## 8. Hard rules

| Rule | Why |
|---|---|
| **Nothing in document flow but the spacer.** | The moment a real block scrolls past the fixed stage, the page has a seam and the mode is pointless. If you want a section, you want act mode. |
| **Copy translate ≤ 4vh across a window.** | Larger reads as a second page scrolling at a different speed. |
| **The lerp is never disabled** except under reduced motion. | A 1:1 playhead reproduces every gap in the wheel event stream as a stutter. |
| **One pace for the whole flight**, and slower than feels necessary. | Weight divided by clip length must match across legs, or the world surges and drags. ~1.5vh per 8s is the dead-scroll guardrail, not the target. |
| **Every clip stays mounted. Never swap a `src`.** | A src swap is a black frame. |
| **Seam frames come from the encoded mp4.** | The encode changes the pixels. |
| **One accent, one scrim shape, copy anchored off the bright centre.** | Verified by the contrast pass, which grades copy blocks exactly like cues, at the worst frame each line is ever shown on. |

---

## 9. Verifying

`sso verify` detects `[data-sc-mode="worldflight"]` and switches modes. It
samples across the spacer track at the same density it samples acts, plus four
extra positions across every seam, and it waits for the lerp to settle before
each shot. It reports dead scroll (no leg advancing its `currentTime`, no
crossfade progress, and no copy-window opacity change between two samples more
than 0.12vh apart), legs that never reach full opacity, legs stuck on poster,
and contrast on visible copy blocks.

The mechanical assertions ship with the skill as the ported
`worldflight-assert` command and run against **any** worldflight page, not a
special rig: spacer height, fixed stage, nothing in document flow, lerp
convergence and non-overshoot, seam monotonicity, the copy transform cap, and
the reduced-motion contract. **The ported assert reads the real harness
surface, `ScrollCraft.instances[0].clips`.** The earlier version's assert read
`window.__sc.clips`, a hook the 0.3.1 engine never defines; the port rewrites
the assert against `instances`, and does not invent a `__sc` hook. Run it
against your own build before the contact sheet. It answers "does the mode
actually hold" in a way a screenshot cannot.

```bash
sso serve --root builds/<name> --port 45XX
sso verify --url http://localhost:45XX --out lab/<name>-shots --per-act 8
sso verify --url http://localhost:45XX --out lab/<name>-reduced --reduced-motion
```

**Worldflight is a v1.1 item for the demo.** The v1 demo is an acts page, not
a worldflight page, so `worldflight-assert` is N/A for the demo with that
reason recorded in its brief. Do not run it against an acts page and do not
report it as passed or failed there.
