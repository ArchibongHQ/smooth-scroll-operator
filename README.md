# Smooth-Scroll Operator

Scroll is the timeline. Smooth-Scroll Operator builds premium scroll-driven
landing pages: the wheel is a scrubber, the page is a film with real text on
top, and each section behaves differently enough that the visitor keeps going
to find out what the next one does.

Peter Archibong's own build — harness-agnostic, MIT licensed. The method is the same;
the host is not. Muse is the primary / first-class host, but the core works
on Claude Code, Codex, OpenCode, Muse, or any harness that can read files,
run commands, and inspect a browser — see "Works with" below. There is no
kie.ai generation and no paid asset spend in v1. See "What changed in this rebuild" below.

> Smooth-Scroll Operator is the tool that turns scrolling into cinema — it
> lets any brand build an Apple-style landing page where the visitor's scroll
> scrubs film, moves sections, and drives the story, without a video team or
> a custom engine.

## What is in this repo

- `SKILL.md` + `skill.yaml` + `references/` (13 files) + `templates/` — the
  skill itself, in the open Agent Skills format (`SKILL.md` with `name` +
  `description` frontmatter). Host-specific install notes live in
  `adapters/`; the skill text names no host-only tool.
- `engine/` — `smooth-scroll.js` and `smooth-scroll.css`, the mechanism. Never
  edited per project; theme it with tokens. The runtime names are kept from
  the earlier version: `window.ScrollCraft`, `data-sc-*` attributes, `--sc-*` tokens.
  Only the file names, the CLI name, and the skill name changed.
- `bin/sso.mjs` + `scripts/` + `package.json` — the `sso` command: `doctor`,
  `workspace`, `serve`, `encode`, `shoot`, `worldflight-assert`, `verify`,
  and a `generate` stub that refuses in v1. Node built-ins only, zero
  dependencies.
- `demo/` — the v1 demo: an acts page (`demo/index.html` + `demo/BRIEF.md` +
  `demo/ASSETS.md`), chaptered editorial, six chapters, nine devices.
- `adapters/` — one install note per host (Muse, Claude Code, Codex,
  OpenCode, any harness).
- `docs/` — `workspace-precedence.md`, `strict-rules.md`,
  `muse-browser-lane.md` (the Muse instance of the host-browser lane).
- `.claude-plugin/marketplace.json` +
  `plugins/smooth-scroll-operator/` — the Claude Code plugin manifests (M6)
  with the skill mirrored under
  `plugins/smooth-scroll-operator/skills/smooth-scroll-operator/`.

## Setup

Requirements: Node >= 18, a full ffmpeg build (stripped builds lack `scale`
and the WebP muxer), and installed Chrome for the verify lane (bundled
Chromium ships without the h264 decoder, so clips would silently fail to
paint).

```bash
sso doctor            # preflight: node, full ffmpeg, playwright + Chrome, workspace
sso workspace --ensure  # resolve the workspace, create it, seed the fingerprint registry
```

`doctor` does NOT look for a kie.ai key. There is no paid generator in v1, and
no key in the environment or in a parent `.env` may change v1 behaviour.

Workspace resolution, first hit wins: `SSO_HOME`; the nearest
`.smooth-scroll.json` walking up (`{ "workspace": "..." }`); then
`<project root>/smooth-scroll-operator`. Legacy `.scrollcraft.json` /
`SCROLLCRAFT_HOME` are fallbacks when no new-name source exists; the new name
wins when both are set, and the output says which source won.

## Works with

Muse is the primary host. The core (engine, CLI, skill) is harness-neutral:
any agent that can read files, run commands, and inspect a browser can use
it. Install per host — full notes in `adapters/`:

| Host | Install | Verify |
|---|---|---|
| **Muse** (primary) | Copy this repo's skill files to `~/workspace/custom-skills/smooth-scroll-operator/` (`SKILL.md`, `skill.yaml`, `references/`, `templates/`); `include_in_prompt: false`. See `adapters/muse.md`. | `sso verify` (Node lane) + the Muse-browser `/qa` pass. |
| **Claude Code** | Install the marketplace plugin: `.claude-plugin/marketplace.json` + `plugins/smooth-scroll-operator/` (skill mirrored under `plugins/smooth-scroll-operator/skills/`). Or copy the skill to `.claude/skills/smooth-scroll-operator/`. See `adapters/claude-code.md`. | `sso verify` (Node lane) + the host-browser `/qa` pass. |
| **Codex** | Copy the whole skill folder to `.agents/skills/smooth-scroll-operator/` in the project (or `~/.agents/skills/` for personal use). Invoke with `$smooth-scroll-operator`. See `adapters/codex.md`. | `sso verify` (Node lane) + the host-browser `/qa` pass. |
| **OpenCode** | Copy the whole skill folder to `.opencode/skills/smooth-scroll-operator/` in the project (or `~/.config/opencode/skills/` globally). Call with `@smooth-scroll-operator`. See `adapters/opencode.md`. | `sso verify` (Node lane) + the host-browser `/qa` pass. |
| **Any harness** | Leave the repo in the workspace and ask it to read `SKILL.md`. No install step, no plugin, no catalog entry. See `adapters/any-harness.md`. | `sso verify` (Node lane) + whatever browser the host can drive. |

The Node lane (`sso verify` / `sso shoot` / `sso worldflight-assert`,
Playwright + installed Chrome) is the harness-agnostic gate every host runs
and is canonical wherever it can measure. The host-browser `/qa` pass is
reported per lane, never as the only gate.

## Usage

The standard verify pass, from SKILL.md Step 5 (run from the repo root):

```bash
sso verify --root . --page demo/index.html --port 4551
sso verify --root . --page demo/index.html --port 4551 --strict
```

`--root` is the directory served (so the page's relative `../engine/` and
`assets/` paths resolve); `--page` is the page inside it. `sso verify`
checks the build-fingerprint marker, serves the build, runs shoot on
desktop 1440×900 + mobile 390×844 + reduced-motion, and runs
`worldflight-assert` only for worldflight pages (the v1 demo is an acts
page, so that step is N/A with a reason). Single lanes directly:

```bash
sso serve --root . --port 4500 &
sso shoot --url http://localhost:4500/demo/ --out lab/shots
sso shoot --url http://localhost:4500/demo/ --out lab/mobile --width 390 --height 844
sso shoot --url http://localhost:4500/demo/ --out lab/reduced --reduced-motion
sso worldflight-assert --url http://localhost:4500/worldflight/
```

The Node harness walks each act at six positions per act by default, waits for
the scrub video to settle, and reports dead scroll, cues that never reach full
opacity, and contrast measured on the composited page. Then read the contact
sheet, run the feel check cold, and report what was actually verified and what
was not. The host-browser `/qa` lane is screenshots and reading by eye; it
cannot measure playhead settle, cue opacity, or composited contrast, so never
claim "shoot passed" from one lane alone. Every finding must say which lane it
came from.

## Use cases

**Product launches.** The page *is* the launch. A drink can travels through
coffee splash and beans while the visitor picks a flavour (PERKFORM); an amber
bottle sits among botanical planes while the visitor composes a scent (NOEMA);
voice hardware resolves into an order as you scroll (Glaido). The scroll
carries the product; the CTA is the end of the film, not a button bolted on.

**Service and advisory brands.** The brand mark settles into its own
architecture while a service ledger and a downloadable decision brief travel
with the visitor (Herkules Advisory). Authority built by the page doing the
work, not by saying it does.

**Communities and membership.** A real community window opens as you scroll,
with a learning route and genuine membership paths (AI Automation Society).
Proof before the ask.

**Hospitality, travel, and places.** An alpine landscape becomes the view
through a room window, and a day planner carries the visitor's choices into
actual correspondence (Serein). A grounded bicycle moves against distant
terrain, and the ride ends in a dossier the visitor can export (OFFGRID).

**Product configurators and catalogues.** A modelled lamp responds to light
while the visitor opens an object-index drawer and a dimmer (FORME). A
translucent specimen approaches and passes the viewer, depth presets updating
a sourced model, the visitor's notebook as the ending (Pelagic).

**Invitations and events.** Curtains open behind a reflective record, audio
controls stay in sync, and the guest-list form is part of the invitation
itself (Afterhours).

**Editorial and long-form storytelling.** Chaptered editorial — the demo page
itself: six chapters, one feeling curve, one peak, a journey trace that stamps
each chapter as you pass it. Built for stories that need to be felt in order.

**Food and drink brands.** The skill's home ground alongside product and
service brands: flavour, texture, and ritual as the material of the page, not
decoration on top of it.

**Portfolios and personal brands.** For anyone whose work should feel like an
experience rather than a document — a site where the visitor remembers the
scroll, not just the headline.

**Continuous worlds.** One unbroken world instead of sections: a handmade globe
on a workbench, a camera that falls into destinations and climbs back out
(worldflight mode). For brands with a world to show, not a list to make.

**Typographic posters.** Type as the imagery — a single word at poster scale
whose letters breathe, break, and settle with scroll velocity. No footage at
all, and it still feels like film.

## What changed in this rebuild

- **Harness-agnostic, Muse-first.** The Claude Code plugin is one adapter, not the whole thing. This operator ships the
  adapted plugin manifests AND the same skill for Muse, Codex, OpenCode,
  and any harness (see "Works with" above and `adapters/`). The core
  procedure names no host-only tool.
- **Engine files renamed, runtime names kept.** `smooth-scroll.js` /
  `smooth-scroll.css`, but `window.ScrollCraft`, `data-sc-*`, and `--sc-*` are
  unchanged. Renaming the global would have broken every harness reference
  for no gain.
- **Two verification lanes, on every host.** The Node lane (`sso verify`) is
  the harness-agnostic gate and is authoritative wherever it can measure.
  The host-browser lane cannot measure the harness thresholds; its results
  are NOT MEASURED, not passed.
- **Asset generation is host-generated media only in v1.** The earlier version generated
  stills and clips through kie.ai (paid key, per-asset spend). `sso generate`
  is a stub that refuses, and stays refused even if a key is present. On
  Muse in this account's region video generation is not available, so v1
  scrub acts are still-driven and the brief must say so honestly.
- **`data-sc-verify-state` / `data-sc-verify-hold` are harness-side only.**
  The engine never reads them. `data-sc-runout` is an unrecognized legacy
  name; ignored. Do not use it.
- **Parallax formula:** the code is `rate * (p - 0.5) * 100` px. The earlier version's
  engine header says "rate times progress times viewport"; the code governs.

## Demo asset route (C2)

Binary media are generated at verify time and are NOT stored in the repo. The
repo carries text only. To preview or verify the demo, generate the media with
the commands in `demo/ASSETS.md` into `demo/assets/` first. The snapshot
manifest excludes binaries explicitly: a push containing a binary is rejected
whole. If the media should live in the repo, the repo owner pushes them from
their own machine; the snapshot path cannot carry them.

## The `--strict` THIN rule

The contrast pass reports below 3:1 as a failure and 3:1 to 4.5:1 as THIN. The
floor is not size-aware: WCAG allows 3:1 for large text, so a display headline
in the thin band is usually fine and a 16px caption in it is not. Under
`--strict`, THIN is a **warning except on body-size text, where it fails**.
That is the rule; it is written here so no build agent decides it at build time.

## NOT VERIFIED list

A green run never covers these. They stay in every build report as not
verified until the named check is actually done:

- **A real phone.** Headless Chrome cannot reproduce an iPhone's video decoder,
  autoplay policy, Low Power Mode, or touch scrolling.
- **iOS priming.** Whether a clip paints on a real iPhone after the first
  gesture, in Low Power Mode, and after the hero's megabytes are still
  downloading when the first touch lands.
- **Contrast on lines under 0.85 opacity.** Skipped by the pass; check by eye.
- **Acts with no cues.** Not graded for contrast at all.
- **Pan-rail overflow.** A rail that does not overflow is reported healthy;
  measure `rail.scrollWidth - innerWidth` by hand.
- **Anything the host-browser lane cannot read.** Playhead settle, cue opacity,
  composited contrast, and rail overflow are NOT MEASURED in that lane.

## The fingerprint gate

A new build must differ from EVERY row in `<workspace>/FINGERPRINTS.md` on at
least 4 of 6 dimensions: grammar, nav treatment, hero device, act-sequence
shape, close pattern, signature move. Four against each row individually, not
four on average. If it fails, change the plan, not the log. Against the empty
seed registry the first build's gate is trivial; record that in the brief.

## Lineage and attribution

Smooth-Scroll Operator is Peter Archibong's own build — a rebuild, modified, improved, and given his personal touch. The ten approved sites, the eight grammars, the nine devices, the feeling curve, and the fingerprint gate are this operator's own working standard, written in its own words.

The engine (`engine/smooth-scroll.js` and `engine/smooth-scroll.css`) was rewritten from scratch on 4 December 2026, clean-room from the behaviour spec and the test suite alone — no ported code remains. The `LICENSE` file is issued under Peter Archibong.

## Disambiguation: not mhweiner's smooth-scroll-operator

This project is **not** mhweiner's 2018 `smooth-scroll-operator` JavaScript
utility. That is a different, dead project (no activity since 2019): a small
smooth-scroll helper library. This is Peter Archibong's Smooth-Scroll Operator: a skill, an engine, a CLI, and a demo for building scroll-driven
landing pages. Same name by coincidence; nothing else is shared. Do not cite
the 2018 utility as prior art, a dependency, or a naming conflict for this
repo.

## License

MIT. See `LICENSE`.
