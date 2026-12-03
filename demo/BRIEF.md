# Demo brief: Smooth-Scroll Operator (v1 demo)

`Self-authored under explicit creative delegation` — Approach B demo, approved
3 Dec 2026. The demo shows what the operator does, using the operator on
itself. Its visitor is a builder deciding whether to trust the tool.

## The eight interview questions (answered for the demo)

1. **Vibe in three to five words, plus references:** quiet, dark, precise,
   honest. References: a darkroom contact sheet, a patent drawing, a metronome.
2. **The scroll journey, in the visitor's words:** "I land on a title page. I
   see the wheel move a picture. I read why most scroll pages feel the same. I
   get close enough to see the mechanism. I walk the device shelf. I arrive at
   one thing to do."
3. **The energy curve:** calm at the title page, unease in the argument, a
   quiet beat, then the largest single moment, then breadth, then resolve.
4. **How the visitor should feel, stage by stage, and the ONE moment to
   remember:** see the feeling curve below. The one moment: the macro wheel
   filling the screen while the count lands on nine.
5. **One thing no site they have seen does:** the page keeps a running trace of
   the journey at the bottom edge, stamping a marker for every chapter passed,
   so the footer arrives with a complete record of the trip. Seed of the
   signature move.
6. **How far from premium-minimal:** editorial. Paper-measure restraint, folio
   navigation, colophon close. Not brutalist, not maximalist.
7. **One unbroken world, or distinct scenes?** Distinct scenes. Chapters, hard
   cuts, a title page. This is the single biggest structural fork and the demo
   takes the chaptered side, which is also why worldflight is out of scope
   for v1.
8. **What assets exist:** four Muse-generated stills (hero roll, macro wheel,
   two rail frames), all under one low-key cinematic preamble. No clip exists:
   Muse video generation is not available in this account's country or region
   (verified 3 Dec 2026, regional 403, retrying does not help). No paid
   generation, no key, no spend anywhere in this build.

## Journey (6 beats)

```
1  Recognition   the visitor sees their own problem: scroll pages that all feel alike
2  Tension       the cost of it, named plainly: one device, one skeleton, repeated
3  Turn          the structure axis: grammar decides what a page is
4  Substance     the mechanism up close: nine devices, counted, not claimed
5  Range         the shelf: what each device does, walked sideways
6  Commitment    one action: read the skill, build a page
```

## Feeling curve (written before the acts)

```
1  Curiosity     a title page with nothing to scroll past yet, a folio, a promise
2  Unease        the paper roll moves under the hand while copy names the template trap
3  Delight       a wipe, and the page turns a chapter instead of crossfading
4  Trust         macro brass at a scale the eye cannot get otherwise, the count landing on nine
5  Appetite      the devices travelling sideways, each one landing whole
6  Resolve       everything stops, one line, one place to go
```

No two adjacent acts share a feeling.

## The peak

Act 4, the macro scrub. The sentence a visitor would say to a friend:

> the wheel got huge and the page counted its own nine devices, one by one,
> and then just stopped there

The peak gets the asset budget (the macro still, the largest frame), the
silence before it (act 3 is a short, quiet chapter turn), and the largest span
on the page (3.2vh, by a visible margin over act 5's 2.8vh).

## Tell-someone sentence

> It's the site where the bottom edge draws a trace of everywhere you have
> been, and by the end the trace is the whole journey.

## Authored silence

None. There is no empty viewport in this demo. Any empty screen in verification
is dead scroll, not authored silence.

## Grammar: chaptered editorial, and why the other seven lost

- **Filmic one-shot** lost: it is the default the demo exists to argue against,
  and it forbids the visible sequence (folio, chapter numbers) the demo needs.
- **Live surface** lost: the demo is about the method, not a runnable product;
  its panels could not actually compute, so the grammar is unavailable by its
  own honesty rule.
- **Continuous world** lost: the brief is not about travel through a place, and
  worldflight is a v1.1 item. The demo is an acts page, not worldflight.
- **Typographic poster** lost: the demo needs photography to show the devices;
  type alone cannot demonstrate a scrub or a pan.
- **Gallery / catalog** lost: the demo is an argument, not a range of objects.
- **Split stage** lost: there is no two-sided comparison to resolve.
- **Rhythmic cutlist** lost: the demo needs held pins and dwell to show the
  mechanism; twelve fast cuts would hide exactly what it must show.

Chaptered editorial fits: chapters are the unit, hard cuts, a folio in the
margin, a title page hero with no media above the fold, a colophon close with
the CTA as a line of running text.

## Signature move

**The journey trace.** A thin fixed rail at the bottom edge, present the whole
page, drawing a line as scroll advances. Passing a chapter stamps a marker
that stays. By the close the trace is a complete record of the six chapters,
and each marker is a link back to its chapter. Page-local JS, driven from
scroll position, not a kit device and not a parameter change. It is also the
tell-someone sentence.

## Fingerprint gate

Against the empty seed registry (`templates/FINGERPRINTS.md`, no rows) the gate
is **trivially passed**: there is nothing to differ from. Recorded here, not
hidden. The first build clears the gate by construction; the second build is
where the gate starts biting. The demo's row, for appending after delivery:

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|
| `sso-demo` | Chaptered editorial | Folio in the margin, chapter number + title, updating | Title page, type on the ground, no media above the fold | `flow > scrub > pin > scrub > pan > pin`, 6 acts, 12.15vh | Colophon plate, CTA as a line of running text, hold cue | Journey trace rail with stamped chapter markers | Low-key cinematic | — |

Act count and total length (6 acts, 12.15vh) deliberately avoid the 6-to-7 acts
at 13.6-13.8vh band that all four prior builds in this series hit.

## Device assignment

| Beat | Device | Why this one |
|---|---|---|
| Recognition | `flow` + `in` | A title page is a document, not a film; it should read, not play |
| Tension | `scrub` (still-driven) + kinetic | The paper moving under the hand is the strongest possible open after the title |
| Turn | `pin` + `reveal` | A wipe is a change of state, which is what this beat is |
| Substance | `scrub` (macro, still-driven) + `count` | Texture at a scale the eye cannot get otherwise, and a real number landing |
| Range | `pan` + `tilt` | Lateral travel reads as "options", vertical reads as "argument" |
| Commitment | `pin` + `spotlight` | The page stops moving and starts responding |

Device families used: flow/in, scrub, kinetic, pin, reveal, count, pan, tilt,
spotlight, parallax, drift (11). Never the same family twice in a row:
flow, scrub, pin, scrub, pan, pin. At most two scrub acts: exactly two, both
still-driven. The count is real: `data-sc-count="0 9"` counts the nine device
families in the kit, a fact from the skill, not an invented statistic. No other
number on the page claims anything.

## Scrub acts are still-driven (honest limitation)

No clip exists for either scrub act. Muse video generation is not available in
this account's region (regional 403, 3 Dec 2026; not retried, per the account
restriction). Both scrub acts therefore carry NO `<video>` element and NO
`data-sc-src` pointing at a file that does not exist. Each pins the stage,
drives its still's push-in and parallax planes from `--sc-p`, and holds the
poster as the frame. When a real clip is supplied later, add the `<video>`
with `data-sc-scrub`, `data-sc-src`, and `data-sc-src-mobile`, encode it for
scrubbing (dense keyframes, audio stripped), and re-shoot. The frozen-clip
harness check does not apply to a clipless scrub act; the contact sheet is the
check that the still's `--sc-p` motion actually moves.

## Device assignment table (acts, spans, checks)

| Act | Kind | Span | Peak? | Notes |
|---|---|---|---|---|
| 1 Title page | flow | — | no | No media above the fold (chaptered hero) |
| 2 The trap | scrub (still) | 2.6vh | no | Dwell 0.35, greet cue, kinetic h1 |
| 3 The turn | pin + reveal | 2.4vh | no | Quieter act before the peak |
| 4 The mechanism | scrub (macro, still) + count | 3.2vh | YES, largest | Dwell 0.4, count 0 to 9 |
| 5 The shelf | pan + tilt | 2.8vh | no | Rail: lead + 2 image cards + 1 text card; measure overflow by hand |
| 6 Colophon | pin + spotlight | 1.15vh | no | Hold cue, CTA as running text, footer inside the stage |

Total pinned + flow length: 12.15vh of pinned spans. Grammar bans hold: no
`drift` gradient (hard chapter grounds instead), no magnetic CTA, no centred
hero copy, no full-bleed scrub hero (act 2 is a chapter, not the hero).

## Worldflight: N/A with reason

`worldflight-assert` is N/A for this demo. The demo is an acts page, not a
worldflight page (grammar decision above); there is no fixed stage, no spacer,
no segment, and no `data-sc-mode="worldflight"` markup for the assert to run
against. Worldflight support is a v1.1 item. Do not run the assert against this
page and do not report it as passed or failed.

## Build fingerprint

Every built page carries a build-fingerprint marker (an HTML comment plus a
`<meta name="sso-build">` tag with the build hash and timestamp) so `sso verify`
can confirm it is shooting the build it just produced, not a stale one on the
same port. The hash in `demo/index.html` is the sha256 of this brief file at
build time.
