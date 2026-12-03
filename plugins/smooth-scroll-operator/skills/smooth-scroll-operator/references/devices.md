# The device kit

Nine ways for scroll to change the page. Each one is a different answer to
"what does the visitor's hand actually do here."

Pick per beat, never per page. The variety law from SKILL.md Step 2 applies:
four or more families, never the same one twice in a row, at most two scrub
acts per page.

Every act publishes `--sc-p` (0 to 1) on its own element, so anything the kit
does not cover can be driven from CSS with `calc()` against that variable.
Reach for that before asking for a new device. The engine reads only the
`data-sc-*` attributes in the table at the end of this file; the method rules
(scrub cap, device variety, fingerprint gate) live in the skill, not the
engine, and the engine does not enforce them.

## 1. `scrub`: the wheel is a scrubber

The anchor device. A pre-rendered camera move plays under the reader's hand,
one frame per notch. Spend it on the open.

```html
<section data-sc-act="scrub" data-sc-span="2.6" data-sc-dwell="0.35"
         data-sc-drift="#0A0806">
  <div data-sc-stage>
    <img class="sc-stage__poster" src="assets/01-hero.webp" alt="">
    <video data-sc-scrub data-sc-src="assets/01.mp4"
           data-sc-src-mobile="assets/01-m.mp4" playsinline muted></video>
    <div class="sc-scrim"></div>
    <div class="sc-copy sc-copy--lead" data-sc-cue="0.08 0.62 0.34">
      <h1 class="sc-display sc-display--xl" data-sc-kinetic="lines">
        Your morning shouldn't need two drinks.
      </h1>
    </div>
  </div>
</section>
```

- `data-sc-span` is the act's scroll length in viewport-heights. 2.2 to 3.0
  for a hero. Below 1.8 the clip flies past; above 3.5 the reader starts
  wondering whether the page is broken.
- `data-sc-dwell` (0 to 0.6) remaps time so the camera settles mid-act, exactly
  where the copy peaks, and moves quicker at the edges. Keep it at or below 0.6.
- `data-sc-src` (not `src`) is deliberate: the engine fetches the clip as a
  blob so it seeks without needing HTTP range support, and skips the fetch
  entirely under reduced motion.
- The poster is a live frame-holder. It stays up until a real video frame has
  painted, because iOS keeps a seeked-but-never-played muted video blank and
  hiding the poster on metadata alone flashes an empty stage.

**At most two scrub acts per page.** The third one is no longer a surprise, and
it is the heaviest thing on the page.

**In v1 a scrub act is still-driven unless the user supplies a real clip.**
Video generation is not available in this account's region, so there is no
generated clip to point at. A v1 scrub act pins the stage, drives a still's
push-in and its parallax planes from `--sc-p`, and carries NO `<video>`
element and NO `data-sc-src` pointing at a file that does not exist. The brief
must say so. When a real clip is supplied later, add the `<video>` with
`data-sc-scrub`, `data-sc-src`, and `data-sc-src-mobile`, and the poster must
be the clip's own first frame, pulled from the encoded clip with ffmpeg, not
a separate generation.

### Clip time is not cue time

A pinned stage is on screen for one viewport before its pinned travel begins
and one viewport after it ends. The act's progress `p` is 0 through the whole
entry and 1 through the whole exit. A clip driven by `p` sits frozen on its
first frame while it slides in, and frozen on its last frame while it slides
out. The engine therefore maps the clip across the stage's **entire visible
life**, not across its pinned travel, and this is the **default**. Both ends
are clamped to scroll that actually exists. Cues keep using `p`, because cues
belong to the pin. `data-sc-clip-map="travel"` restores the old pinned-travel
mapping; there is almost no reason to reach for it, and reaching for it
reintroduces the freeze. `data-sc-runout` is accepted and ignored
(legacy name); do not use it.

### The playhead is lerped

Scroll never writes `currentTime`. It writes a target, and a standalone rAF
loop walks the clip toward that target at a fixed fraction per frame.

- **Lerp 0.18 per frame.** `data-sc-lerp` overrides it, on the mount root for
  the whole page or on one `<video>`. Clamped 0.02 to 1, never read as 0, since
  a 0 lerp is a playhead that never moves. Under reduced motion the rate is
  1.0, which is no smoothing at all.
- **Deadband** of 8ms desktop, 20ms mobile. A write smaller than that costs a
  seek and shows nothing.
- **Seek coalescing.** No seek is queued while the decoder is still resolving
  the last one; a seek stuck past 700ms is re-issued. An offscreen clip that
  has already reached its target stops being touched at all.

This is also why the harness waits for the playhead to arrive before each
shot: a frame captured mid-lerp is a frame the page never actually holds.

## 2. `pin`: the frame holds, the content advances

The workhorse, and the cheapest premium effect there is. The stage sticks for
a few viewport-heights while copy states cross over inside it. Use it when the
beat is an argument rather than an image.

```html
<section data-sc-act="pin" data-sc-span="3" data-sc-drift="#12100E">
  <div data-sc-stage class="pf-argument">
    <p class="sc-lede" data-sc-cue="0.02 0.34">A cup of coffee. Then a shake.</p>
    <p class="sc-lede" data-sc-cue="0.30 0.66">Two things to buy, carry and wash.</p>
    <p class="sc-lede" data-sc-cue="0.62">Or one can.</p>
  </div>
</section>
```

**Minimum useful span is about 1.2.** A pinned act's travel is
`max(height - viewport, 1)`, so at a span of 1 or below that is one pixel:
progress jumps 0 to 1 between two scroll notches and every cue, reveal and
`--sc-p`-driven animation inside the act snaps instead of running. If the beat
genuinely wants less than a screen of travel, it is a `flow` act, not a pinned
one.

Cue windows overlap by design: the outgoing line is still fading while the next
arrives, so the reader never faces empty space. Overlap by roughly 15% of the
act. The last cue takes one value and holds, so the act ends on a statement
rather than fading to nothing.

### The cue contract

`data-sc-cue="from [to [rampIn [rampOut]]]"`, all in act progress (0 to 1).

| Form | Behaviour |
|---|---|
| `"0.2"` | fades in at 0.2 and **holds to the end of the act** |
| `"0.1 0.6"` | in, plateau, out. Ramps default to 30% of the window each |
| `"0 0.78 0"` | **greet**: already at full opacity when the act begins, then fades |
| `"0.1 0.9 0.15 0.4"` | fast in, long slow out |
| `"0 1 0 0"` | **greet and hold**: full at p = 0, no ramp at either end |

The plateau is the point. Without one a cue is a triangle that touches full
opacity for a single instant, so the reader has to stop on exactly the right
pixel to see the line at full strength and every heading reads slightly faded.

Rules the verification pass will catch you on:

- **A hero cue needs the greet form.** `"0 0.7"` ramps up from nothing, which
  means the landing view, the one screen every visitor sees, has no headline
  on it. Use a third value of `0`.
- **The last act's cue must hold.** Give it one value. A closing CTA on a
  two-value cue fades out before the page ends, and the final screen is empty.
- **Only the last act may hold.** A one-value cue on a *middle* pinned act
  stays lit through the entire un-pin slide: the line travels a full viewport
  upward, crosses any fixed header, and overlaps the section that follows.
  Every act except the last closes its final cue with a two-value window
  ending at 1.
- **Ground or greet.** A pinned stage becomes fully visible roughly a viewport
  *before* its own progress leaves 0, so any pinned act whose first content is
  a plain two-value cue shows an empty stage for that whole travel. Give the
  act either a ground that is already there (an image, a held frame, a colour
  that is doing work) or a first cue in the greet form. The closing act needs a
  ground, because its hold cue cannot also greet unless you use `"0 1 0 0"`.
  The rule covers *any* progress-gated content on a pinned act, not just
  engine cues.

## 3. `pan`: vertical scroll, lateral travel

Sideways movement reads as *breadth* where vertical reads as *argument*. Use
it for a range, a lineup, a timeline. Do not use it for a hierarchy: the first
item in a rail is not read as the most important one.

```html
<section data-sc-act="pan" data-sc-span="3.2">
  <div data-sc-stage>
    <div class="pf-rail" data-sc-pan="0.08">
      <article class="pf-flavour">…</article>
      <article class="pf-flavour">…</article>
      <article class="pf-flavour">…</article>
    </div>
  </div>
</section>
```

The engine measures `scrollWidth` against the viewport and travels exactly the
overflow, so the last item lands flush at the right edge. `data-sc-pan="0.08"`
adds 8% overshoot. Span rule: roughly 1 viewport-height per item, plus 1.
Four cards want ~5.

**Measure the overflow, do not assume it.** A rail narrower than the viewport
travels **zero** and the act becomes a pinned stage holding one motionless
screen for its whole span. The harness does NOT catch it and reports `no dead
scroll detected`. Measure it yourself:

```js
const rail = document.querySelector(".rail");
rail.scrollWidth - innerWidth        // must be a healthy positive number
```

Aim for at least half a viewport of overflow. If three items do not reach it,
add more rail: put the act's heading in as the first item and a closing note
as the last. Both earn their place, and they add the width the travel needs.

**Card copy is read while cropped.** Items enter and leave through the viewport
edges, so keep card headings to one short word or two, and expect every line
of card copy to be read partially cut off.

**Reduced motion.** The rail's transform is the navigation, so it cannot simply
be zeroed: the engine turns the stage into a native `overflow-x: auto` scroll
region with proximity snapping, so the same items stay gettable without motion.

## 4. `reveal`: a wipe is a change of state

`clip-path` eating in from an edge. It costs nothing and it reads as
transformation, which makes it right for the beat where something becomes
something else. Wrong for merely introducing an image, where a cue is enough.

```html
<figure data-sc-reveal="up" data-sc-reveal-at="0.15 0.55">
  <img src="assets/03-carry.webp" alt="…">
</figure>
```

`up` `down` `left` `right` `iris`. Reach for `iris` roughly once per page; it is
the loudest of the five and stops reading as intentional if repeated. A wipe
that runs edge to edge across a full-bleed image is a transition. A wipe on a
small element is a fidget. Use it big.

**`clip-path` is relative to the border box, not to the ink.** A reveal on type
set with `line-height` below 1 clips the ascenders and descenders and every
figure renders as a plain bar. Either give the reveal element room
(`line-height: 1` and padding to cover the overshoot) or put
`data-sc-reveal` on a wrapper and leave the type's own box alone.

## 5. `kinetic`: type that assembles

Splits a heading into lines, words or characters and staggers them across the
cue window. Lines are almost always right; words for a short punch line;
characters approximately never, because it turns reading into waiting.

```html
<h2 class="sc-display sc-display--lg" data-sc-cue="0.1 0.7" data-sc-kinetic="lines">
  Coffee that pulls its weight.
</h2>
```

Each unit slides up from behind a mask. Line masks reserve room for descenders;
a mask clipped to the line box shears the tails off g, y, p and j. Line
splitting measures real line boxes, so it re-runs after
`document.fonts.ready`. Do not call it on text that is still loading its face.

**One kinetic headline per act, at most.** Two competing for attention is noise.

## 6. `parallax`: layers at different rates

Depth from differential movement. Subtle or nothing: past roughly 200px of total
travel it stops reading as depth and starts reading as a bug.

```html
<div class="pf-layer pf-layer--back"  data-sc-parallax="-1.4">…</div>
<div class="pf-layer pf-layer--mid"   data-sc-parallax="-0.6">…</div>
<div class="pf-layer pf-layer--front" data-sc-parallax="0.35">…</div>
```

**The rate is in hundreds of pixels, not viewport fractions.** The engine writes
`rate * (p - 0.5) * 100` px, so the total travel across a whole act is
`rate * 100` px regardless of screen height. Usable values are roughly 0.3 to
1.5 for a layer inside a frame and 1 to 2 for a full-bleed bed. (The earlier version's
engine header says "rate times progress times viewport"; the code governs and
the header is imprecise.) Negative moves up faster than the scroll, which
pushes an element back. Three layers is plenty; five is a diorama. Never put
body copy on a parallax layer.

### Layered scenes

- **Plan the planes back to front.** A far ridge, a mid ridge, the product,
  then a foreground plane in front of the product. The product sits between
  mid and front, so the foreground overtakes it as the reader scrolls.
- **Small rate differences, not big ones.** Adjacent planes differ by ten to
  thirty percent. Anything larger stops reading as distance. Copy always rides
  at 1x.
- **Shape the foreground for the product.** If the foreground plane is a
  straight edge it covers the product's call to action within a few hundred
  pixels of scroll. Cut it so it dips where the product is and rises at the
  edges.
- **Every plane is solid below its silhouette.** Cut-out art that fades to
  transparent at the bottom lets the plane behind show through as the planes
  separate.
- **Fade the section floor.** A gradient to the page ground over the last 200
  to 300px hides the clip line where planes travel past the section's bottom
  edge.

Traps: a global `img { max-width: 100% }` shrinks an absolutely positioned
plane to the viewport on phones (planes carry `max-width: none` and a fixed
pixel width); a `transition: transform` on a plane eases every per-frame scroll
write (parallaxed elements transition opacity only); replacing a plane's art
under the same filename ships nothing to a phone with the old bytes cached
(new art gets a new name).

## 7. `count`: numbers that land

```html
<span class="sc-nums" data-sc-count="0 4200" data-sc-count-at="0.1 0.5">0</span>
```

Formatting is inferred from the target: decimals from its decimal places,
thousands separators above 10,000 **or whenever the target itself is written
with one**. Write the target exactly as it should render, commas included
(`data-sc-count="0 3,500"`); the engine strips them before parsing. The element
gets `tabular-nums` so the layout does not jitter while the digits change.

**Only real numbers.** A counter is a truth claim with motion attached. If the
brand has no verified figure, there is no counter. A concept, fictional or
pre-launch brand has no verified figures, so it has no counters. Real brand,
real stats, or a different device.

Outside any act the same attribute fires once on entry via IntersectionObserver,
ticking over `data-sc-count-ms` (default 1400) with cubic ease-out. Reduced
motion writes the final value. Pair it with the fade: a counter inside a
`data-sc-in` stack rises in with its label and starts ticking as it arrives.

## 8. `flow` + `in`: ordinary sections, done well

Not everything should be pinned. A page of nothing but pinned acts is
exhausting, and the contrast is what makes the pinned ones land.

```html
<section class="sc-section">
  <div class="sc-wrap sc-stack" data-sc-in data-sc-stagger="70">
    <h2 class="sc-display sc-display--md">What is actually in it</h2>
    <p class="sc-body">…</p>
  </div>
</section>
```

`data-sc-in` fires **once**, on entry, via IntersectionObserver. Content that
re-hides when the reader scrolls back up is a defect, not an effect. Stagger
between 30 and 80ms. A premium fade-in is opacity from 0 and a rise of about
14px over 620ms on an ease-out curve, children staggered in reading order, the
trigger set slightly inside the viewport (`-12%` bottom margin).

**A flow section directly after a pinned act takes reduced padding.** The pinned
stage needs a full viewport to scroll off, and full section padding on top of
that delays the flow section's first content by another screen. Cut the block
padding there and start the first reveal near `p = 0`.

## 9. Pointer devices: interactivity that is not scroll

```html
<div class="pf-card" data-sc-tilt="7">…</div>
<a class="pf-cta" data-sc-magnet="0.28">Find a stockist</a>
<section data-sc-spotlight>…</section>
```

- `tilt`: 3D rotation toward the pointer. 5 to 9 degrees. Past 12 it is a toy.
- `magnet`: the element drifts toward the pointer. 0.2 to 0.35. Primary CTA
  only; a page of magnetic elements is unusable.
- `spotlight`: publishes `--sc-mx` / `--sc-my` for a light that follows the
  pointer across a surface.

**`magnet`, `parallax` and `cue` all write `transform`, so they cannot share an
element.** On a magnetic CTA, set `data-sc-rise="0"` so the cue writes a no-op
instead of losing a visible animation to a race. All three interpolate toward
the pointer rather than tracking it directly, are gated to
`(hover: hover) and (pointer: fine)`, and are disabled under reduced motion.

## 10. `drift`: the ground moves with you

Not an act. A property of acts, and the thing that makes a page feel like one
continuous place rather than a stack of slides.

```html
<section data-sc-act="scrub" data-sc-drift="#0A0806"> …
<section data-sc-act="pin"   data-sc-drift="#161210"> …
<section data-sc-act="pan"   data-sc-drift="#0E1412"> …
```

The page ground interpolates between the values as each act takes over. Keep
the whole set inside one theme family. Three to five stops across a page, small
steps. **If several acts can be part-way through at the same time, paint
grounds per section instead of drifting.** Drift belongs to the first act whose
progress is strictly between 0 and 1; on a page of short acts several satisfy
that at once and a colour arrives late, reading as a bug. A cut is not an
interpolation, and interpolating between two chapter grounds is precisely the
softness chaptered and cutlist grammars exist to refuse.

## Composing an act

Devices stack inside one act. A pinned stage can hold a scrubbing clip, a
parallax layer, a kinetic headline and a spotlight at once. The limit is
attention, not the engine: **one thing should be the reason each act exists**,
and everything else in it is support. If you cannot say in one sentence what
an act's moment is, it does not have one.

## `data-sc-*` contract table (engine reads only these)

| Attribute | On | Value / default | Effect |
|---|---|---|---|
| `data-sc-act` | section | `scrub \| pin \| pan \| flow` (default `flow`) | Act kind; `scrub/pin/pan` are pinned |
| `data-sc-span` | act | number, vh; default 1.5 pinned, 0 flow | Scroll owned; sets act height |
| `data-sc-stage` | child of pinned act | (presence) | Sticky stage; first match or `.sc-stage` |
| `data-sc-clip-map` | pinned act | `travel` | Opt OUT of full-life clip mapping |
| `data-sc-dwell` | act | 0..1, default 0 | Dwell remap of `p` |
| `data-sc-scrub` | `<video>` | (presence) | Scrub clip; `p`/`vp` to `currentTime` |
| `data-sc-src` | scrub video | URL | Clip source (fetch to blob) |
| `data-sc-src-mobile` | scrub video | URL | Mobile clip source (wins on mobile) |
| `data-sc-sequence` | `<canvas>` | `tpl:frames:start` | Image-sequence scrub |
| `data-sc-pan` | rail in pan act | number, default 0 | Extra horizontal travel multiplier |
| `data-sc-parallax` | any in act | number (rate) | `translateY = rate * (p - 0.5) * 100px` |
| `data-sc-cue` | any in act | `from [to [rIn [rOut]]]` | Opacity/rise window on `p` |
| `data-sc-rise` | cue element | number, default 1 | Rise multiplier (x2.4 vh) |
| `data-sc-kinetic` | cue element | `lines \| words \| chars` | Split-text staggered reveal |
| `data-sc-reveal` | any in act | `up \| down \| left \| right \| iris` | Clip-path wipe |
| `data-sc-reveal-at` | reveal element | `from to`, default `0 0.5` | Wipe window on `p` |
| `data-sc-count` | any | `from to` | Number bloom (scrubbed in act, once on entry outside) |
| `data-sc-count-at` | count element | `from to`, default `0.1 0.55` | Count window on `p` |
| `data-sc-count-ms` | count element (outside act) | ms, default 1400 | Entry tick duration |
| `data-sc-in` | flow element | (presence) | Fire-once entry reveal |
| `data-sc-stagger` | parent of `data-sc-in` | ms | Per-child transition delay |
| `data-sc-drift` | act | colour | Page-ground interpolation target |
| `data-sc-progress` | any (one) | (presence) | Scroll progress bar (scaleX) |
| `data-sc-lerp` | mount root / docEl / clip | 0.02..1, default 0.18 | Playhead smoothing rate |
| `data-sc-tilt` | any | degrees, default 6 | Pointer 3D tilt |
| `data-sc-magnet` | any | factor, default 0.3 | Pointer drift toward cursor |
| `data-sc-spotlight` | any | (presence) | Publishes `--sc-mx/--sc-my` |
| `data-sc-mode` | wrapper | `worldflight` | Worldflight page mode |
| `data-sc-world` | child of mode | (presence) | Fixed stage; or `.sc-world` |
| `data-sc-world-copy` | child of mode | (presence) | Fixed copy layer; or `.sc-world__copy` |
| `data-sc-spacer` | child of mode | (presence) | Scroll track; or `.sc-world__spacer` |
| `data-sc-segment` | child of mode | (presence) | Flight leg |
| `data-sc-w` | segment | vh, default 1.3 | Leg weight |
| `data-sc-linger` | segment | 0..0.6, default 0 | Per-leg dwell remap |
| `data-sc-waypoint` | segment | label | Published on `--sc-seg` / `sc:waypoint` |
| `data-sc-seam` | mode element | vh, default 0.12, clamp 0.02..0.4 | Crossfade band |
| `data-sc-window` | worldflight copy | `hero \| finale \| from to [in [out]]` | Copy window on whole track |
| `data-sc-poster` | in segment | (presence) | Poster img; or `.sc-world__poster` / first `img` |
| `data-sc-copy` | in worldflight | (presence) | Copy block in worldflight |

Published outputs (engine to page): `--sc-p` (act progress, on act),
`--sc-canvas` (drift colour, on `documentElement`), `--sc-seg` / `--sc-segp`
(worldflight index/local progress, on mode element and `documentElement`),
`--sc-mx` / `--sc-my` (spotlight pointer, on element). Event: `sc:waypoint`
(bubbling, on segment change). Classes: `sc-ready` on `documentElement` after
mount; `sc-has-clip` on clip host and clip; `sc-in` on revealed elements;
`sc-is-split` on split text; `sc-act--pinned` on pinned acts.

**NOT engine attributes** (harness-side only, read by the verification harness,
never by the engine): `data-sc-verify-state`, `data-sc-verify-hold`. A page
that depends on the engine reading them is inventing behaviour.
`data-sc-runout` is accepted and ignored by the engine (legacy name).
