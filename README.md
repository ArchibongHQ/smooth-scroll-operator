# Smooth-Scroll Operator

**Smooth-Scroll Operator is an agent skill and JavaScript engine to help developers building landing pages create scroll-driven pages that still work on phones and for people who prefer reduced motion with screenshot checks of desktop, mobile and reduced-motion states before delivery.**

**Status:** active · v0.1.0 · Node ≥ 18 · MIT

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/ArchibongHQ/smooth-scroll-operator)](https://github.com/ArchibongHQ/smooth-scroll-operator/releases/latest)

Scroll is the timeline. The wheel is a scrubber, the page is a film with real
text on top, and each section behaves differently enough that the visitor
keeps going to find out what the next one does. No video team, no custom
engine per project, no paid asset generation in v1.

**Try it** — no account or API key needed:

```bash
git clone https://github.com/ArchibongHQ/smooth-scroll-operator.git
cd smooth-scroll-operator
node bin/sso.mjs --help      # every command, exit codes, the contrast rule
node bin/sso.mjs doctor      # preflight: Node, ffmpeg, Chrome, workspace
```

Then point your agent at [`SKILL.md`](SKILL.md), or install per host from
[`adapters/`](adapters/). The demo page is [`demo/index.html`](demo/index.html);
its binary media are generated at verify time and are not stored in this repo
(see [`demo/ASSETS.md`](demo/ASSETS.md)), so a fresh clone shows the structure
before it shows the film.

**Safety line:** this tool writes files in your workspace and screenshots
pages you serve locally. It never spends money: asset generation is refused
in v1 even if a paid key is present in the environment.

## Contents

[What It Does](#what-it-does) · [Why I Built It](#why-i-built-it) ·
[Workflow](#workflow) · [Architecture](#architecture) ·
[Quick Start](#quick-start) · [Standard Procedure](#standard-procedure) ·
[Agent Skill](#agent-skill) · [Works With](#works-with) ·
[Configuration, Privacy and Safety](#configuration-privacy-and-safety) ·
[Use Cases](#use-cases) · [Repository Map](#repository-map) ·
[Development](#development) · [Status and Roadmap](#status-and-roadmap) ·
[Contributing](#contributing) · [Licence](#licence)

## What It Does

- **Plans the page before building it.** Interview brief, page grammar,
  customer-journey map, a feeling curve with one engineered peak, a scroll
  score, and one signature move — written down before any HTML exists.
- **Ships a real engine, not a prompt.** `engine/smooth-scroll.js` +
  `smooth-scroll.css`: acts publish progress `p` 0..1 as `--sc-p`, clips
  scrub on a second value, parallax is `rate * (p - 0.5) * 100` px. Vanilla
  JS, zero dependencies, themed with tokens, never edited per project.
- **Verifies by scrolling.** The `sso` CLI serves the build and screenshots
  it at desktop 1440×900, mobile 390×844 and reduced-motion, walking each
  act at six positions and reporting dead scroll, cues that never reach full
  opacity, and contrast measured on the composited page.
- **Refuses to repeat itself.** A fingerprint gate: every new build must
  differ from every previous build on at least 4 of 6 dimensions (grammar,
  nav treatment, hero device, act-sequence shape, close pattern, signature
  move), each row individually, not on average.
- **States what it did not verify.** A real phone, iOS video priming,
  low-opacity contrast and pan-rail overflow stay on a NOT VERIFIED list in
  every build report until the named check is actually done.

**What it deliberately does not do:** generate paid assets in v1
(`sso generate` refuses, exit 2, and reads no environment variables), store
binary media in the repo, or claim a verification lane measured something it
cannot measure.

**Who it is for:** brands and builders who want a landing page that feels
like an experience rather than a document, and who work with a coding agent.
**Who should use something else:** anyone who needs a conventional content
site, a CMS, or scroll effects inside an existing app shell — a general
animation library will serve you better and faster.

## Why I Built It

**Problem.** Scroll-driven landing pages — where scrolling scrubs film,
moves sections and drives the story — usually need a video team, a custom
engine, or both. Agent-built attempts tend to converge on the same template:
same hero, same reveals, same close. And "looks fine" is not verification:
contrast, cue opacity and dead scroll fail silently at scroll positions
nobody screenshotted.

**Decisions.**

1. *Skill + engine + CLI, not skill alone.* A method-only skill drifts; the
   engine makes the behaviour identical on every host, and the CLI makes
   verification mechanical. Rejected: prompt-only, because nothing then
   enforces the rules the prompt states.
2. *Harness-agnostic core, one adapter per host.* The core procedure names
   no host-only tool; Muse, Claude Code, Codex, OpenCode and any-harness
   each get a small install note. Rejected: single-host plugin only, because
   the method should survive changing agents.
3. *Two verification lanes, reported separately.* The Node lane
   (`sso verify`, Playwright driving installed Chrome) is authoritative
   wherever it can measure. The host-browser lane is screenshots and reading
   by eye; its results are NOT MEASURED, never "passed". Rejected: one
   blended pass/fail, because it hides which claims were actually checked.
4. *No paid generation in v1.* Stills and clips come from the host's own
   media tools or supplied footage. Rejected: a paid generator key, because
   per-asset spend changes behaviour silently and excludes anyone without
   the account.
5. *Runtime names kept.* The engine files were renamed, but
   `window.ScrollCraft`, `data-sc-*` attributes and `--sc-*` tokens were
   not: renaming the global would break every harness reference for no gain.

**Outcome.** v0.1.0 shipped as a downloadable release: skill, engine, CLI,
demo, adapters and plugin manifests in one tree, MIT licensed. Working, no
users claimed, no metrics invented. The demo's scrub acts are still-driven:
no clip exists in v1, and the brief says so.

**What it taught / what is next.** Verification honesty is the product: the
NOT VERIFIED list builds more trust than a green tick. Next intentions are
in [Status and Roadmap](#status-and-roadmap).

## Workflow

```mermaid
flowchart TD
    A[Interview and brief] --> B[Journey map, grammar, feeling curve]
    B --> C[Scroll score and signature move]
    C --> D{Fingerprint gate: differs 4 of 6 from every prior build?}
    D -- No --> B
    D -- Yes --> E[Assets: supplied or host-generated]
    E --> F[Build: semantic HTML on the engine]
    F --> G[sso verify: desktop, mobile, reduced-motion]
    G --> H[Host-browser visual pass]
    H --> I[Report: verified and NOT VERIFIED, per lane]
```

Text equivalent: brief → journey/grammar/feeling curve → scroll score →
fingerprint gate (loop back if it fails) → assets → build → `sso verify` →
host-browser pass → report naming what each lane did and did not measure.
The human gates are the brief approval and the final report review; nothing
is published by the tool itself.

## Architecture

| Component | Owns |
|---|---|
| `SKILL.md` + `skill.yaml` + `references/` + `templates/` | The method: procedure, grammars, devices, taste rules, fingerprint registry seed |
| `engine/` | The mechanism: `smooth-scroll.js` / `.css`, token-themed, never edited per project |
| `bin/sso.mjs` + `scripts/` | The `sso` command: `doctor`, `workspace`, `serve`, `encode`, `shoot`, `worldflight-assert`, `verify`; `generate` refuses in v1 |
| `demo/` | Chaptered editorial demo: six chapters, nine devices, brief and asset route |
| `adapters/` | One install note per host |
| `docs/` | Workspace precedence, strict contrast rules, host-browser lane |
| `.claude-plugin/` + `plugins/` | Claude Code plugin manifests; the plugin skill is a generated byte mirror of the root `SKILL.md` |

**Stack choices:** vanilla JS/CSS engine (no framework lock-in on the page);
Node ≥ 18 built-ins only for the CLI (zero dependencies to audit or break);
installed Chrome for verification (bundled Chromium lacks the h264 decoder,
so clips would silently fail to paint); full ffmpeg for scrub encoding
(stripped builds lack `scale` and the WebP muxer).

**Data flow:** briefs, assets and builds live in your workspace. The CLI
serves pages locally and writes screenshots locally. Nothing is uploaded by
this tool; the only network use is your agent host's own.

**Principles, and where they are enforced:** no paid spend (the `generate`
stub refuses before reading any key); verification per lane, never blended
(the report format in `SKILL.md`); uniqueness before build (the fingerprint
gate); honest gaps (the NOT VERIFIED list); clean-room engine (rewritten
from the behaviour spec, 4 December 2026).

## Quick Start

Prerequisites: Node ≥ 18; a full ffmpeg build for encoding; installed Chrome
for the verify lane. No account, no API key, no cost.

```bash
git clone https://github.com/ArchibongHQ/smooth-scroll-operator.git
cd smooth-scroll-operator
node bin/sso.mjs doctor              # preflight
node bin/sso.mjs workspace --ensure  # resolve workspace, seed fingerprint registry
```

Expected: `doctor` reports each check by name and exits 0 when the required
ones pass; `workspace --ensure` prints which resolution source won (see
[Configuration](#configuration-privacy-and-safety)). `sso` is not on your
PATH from a clone — run the dispatcher as `node bin/sso.mjs …`, or link
`bin/sso.mjs` as `sso` yourself.

**First failure you are likely to hit:** `doctor` flags ffmpeg or Chrome.
Use a full ffmpeg build (not a stripped one) and installed Chrome (not
bundled Chromium) — both failures are silent in the page and loud in
`doctor`, which is the point of running it first.

## Standard Procedure

1. Run `doctor` once per machine, `workspace --ensure` once per project.
2. Ask your agent to build with the skill (invocation per host in
   [Works With](#works-with)). It interviews, briefs, and plans before
   building; approve the brief.
3. Build, then verify:

```bash
node bin/sso.mjs verify --root . --page demo/index.html --port 4551
node bin/sso.mjs verify --root . --page demo/index.html --port 4551 --strict
```

`--root` is the directory served, `--page` the page inside it. Verify checks
the build-fingerprint marker, serves the build, shoots desktop, mobile and
reduced-motion lanes, and runs `worldflight-assert` only for worldflight
pages (otherwise N/A with a reason).

Single lanes directly:

```bash
node bin/sso.mjs serve --root . --port 4500 &
node bin/sso.mjs shoot --url http://localhost:4500/demo/ --out lab/shots
node bin/sso.mjs shoot --url http://localhost:4500/demo/ --out lab/mobile --width 390 --height 844
node bin/sso.mjs shoot --url http://localhost:4500/demo/ --out lab/reduced --reduced-motion
node bin/sso.mjs worldflight-assert --url http://localhost:4500/worldflight/
```

4. Read the contact sheet, run the feel check cold, and report what was
   verified and what was not — per lane, never blended.

**The `--strict` THIN rule:** contrast below 3:1 fails; 3:1 to 4.5:1 is
THIN. Under `--strict`, THIN is a warning except on body-size text, where it
fails (large text is ≥ 24px, or ≥ 18.66px and bold). The rule is written
down so no build agent decides it at build time.

## Agent Skill

- **Name:** `smooth-scroll-operator` (open Agent Skills format: `SKILL.md`
  with `name` + `description` frontmatter, plus `skill.yaml`).
- **Triggers:** "scroll-driven landing page", "scrollytelling", "cinematic
  hero", "a site where scrolling plays a video", "this looks like a
  template", and the other phrases in the `SKILL.md` description.
- **What it instructs:** interview → brief → journey, grammar, feeling
  curve → scroll score and signature move → fingerprint gate → assets →
  semantic HTML on the engine → verification by scrolling → honest report.
- **Guardrails:** no paid generation, no stored binaries, no blended
  verification claims, NOT VERIFIED list in every report.
- **MCP:** none shipped. The CLI is the machine surface; no MCP server is
  claimed.

## Works With

The core is harness-neutral: any agent that can read files, run commands and
inspect a browser can use it. Install per host — full notes in
[`adapters/`](adapters/):

| Host | Install | Verify |
|---|---|---|
| **Muse** | Copy the skill files to `~/workspace/custom-skills/smooth-scroll-operator/` (`SKILL.md`, `skill.yaml`, `references/`, `templates/`); `include_in_prompt: false`. See `adapters/muse.md`. | `sso verify` + host-browser pass |
| **Claude Code** | Marketplace plugin (`.claude-plugin/marketplace.json` + `plugins/smooth-scroll-operator/`), or copy the skill to `.claude/skills/smooth-scroll-operator/`. See `adapters/claude-code.md`. | `sso verify` + host-browser pass |
| **Codex** | Copy the skill folder to `.agents/skills/smooth-scroll-operator/` (or `~/.agents/skills/`). Invoke with `$smooth-scroll-operator`. See `adapters/codex.md`. | `sso verify` + host-browser pass |
| **OpenCode** | Copy the skill folder to `.opencode/skills/smooth-scroll-operator/` (or `~/.config/opencode/skills/`). Call with `@smooth-scroll-operator`. See `adapters/opencode.md`. | `sso verify` + host-browser pass |
| **Any harness** | Leave the repo in the workspace and ask it to read `SKILL.md`. See `adapters/any-harness.md`. | `sso verify` + whatever browser the host can drive |

Compatibility is stated as designed and documented per adapter; a live
marketplace-plugin install is not verified in this repo's records — verify
on a machine with that host before relying on it.

## Configuration, Privacy and Safety

**Workspace resolution, first hit wins:** `SSO_HOME`; the nearest
`.smooth-scroll.json` walking up (`{ "workspace": "..." }`); then
`<project root>/smooth-scroll-operator`. Legacy `.scrollcraft.json` /
`SCROLLCRAFT_HOME` are fallbacks when no new-name source exists; the new
name wins when both are set, and the output says which source won. Full
rules: [`docs/workspace-precedence.md`](docs/workspace-precedence.md).

**Encoding:** `sso encode` reads `SSO_FFMPEG` / `SSO_CRF`; desktop 1080p
`-g 8` CRF 20, mobile 720p `-g 4` CRF 24. No portrait mode — a documented
gap.

**Secrets:** none required, none read for generation. `doctor` does not look
for a paid-generator key, and no key in the environment or a parent `.env`
may change v1 behaviour. Example config in this repo uses placeholders only.

**Privacy:** briefs, assets, builds and screenshots stay in your workspace.
The tool uploads nothing and collects no analytics. What your agent host
sends to its own provider is governed by that host, not by this repo.

**Safety gates:** `generate` refuses (exit 2); the fingerprint gate blocks
repeat builds; `--strict` fails body-size THIN contrast; the NOT VERIFIED
list cannot be cleared by a green run. Exit codes: 0 clean; 1 required-check
or strict finding; 2 usage or not-configured.

<details>
<summary>NOT VERIFIED list — stays in every build report</summary>

- **A real phone.** Headless Chrome cannot reproduce a phone's video
  decoder, autoplay policy, Low Power Mode or touch scrolling.
- **iOS priming.** Whether a clip paints on a real iPhone after the first
  gesture, in Low Power Mode, and after the hero's megabytes are still
  downloading when the first touch lands.
- **Contrast on lines under 0.85 opacity.** Skipped by the pass; check by eye.
- **Acts with no cues.** Not graded for contrast at all.
- **Pan-rail overflow.** A rail that does not overflow is reported healthy;
  measure `rail.scrollWidth - innerWidth` by hand.
- **Anything the host-browser lane cannot read.** Playhead settle, cue
  opacity, composited contrast and rail overflow are NOT MEASURED there.

</details>

## Use Cases

**Product launches** — the scroll carries the product; the call to action is
the end of the film, not a button bolted on. **Service and advisory brands**
— authority built by the page doing the work. **Communities and membership**
— proof before the ask. **Hospitality, travel and places** — landscape
becomes window, planner becomes correspondence. **Configurators and
catalogues** — modelled product, object index, sourced specs. **Invitations
and events** — audio and guest list inside the invitation itself.
**Editorial storytelling** — chaptered, one feeling curve, one peak.
**Food and drink** — flavour and ritual as material, not decoration.
**Portfolios** — work that feels like an experience, not a document.
**Continuous worlds** — one unbroken world instead of sections (worldflight
mode). **Typographic posters** — type as imagery, no footage, still film.

## Repository Map

```
SKILL.md skill.yaml README.md LICENSE package.json
engine/       smooth-scroll.js, smooth-scroll.css (vanilla, zero deps)
bin/          sso.mjs dispatcher (bins: sso, smooth-scroll)
scripts/      doctor, workspace, serve, encode.sh, generate.mjs (refused),
              shoot.mjs, verify.mjs, worldflight-assert.mjs
references/   brief, devices, assets, feel, hero-depth, taste, template,
              uniqueness, verify, worldflight, worlds, approved-collection
templates/    FINGERPRINTS.md (empty seed registry)
demo/         BRIEF.md, index.html (six chapters), ASSETS.md
docs/         workspace-precedence, strict-rules, host-browser lane
adapters/     muse, claude-code, codex, opencode, any-harness
plugins/      generated Claude Code plugin mirror — never hand-edit
```

The root `SKILL.md` is canonical; the plugin copy is a generated byte
mirror. Regenerate it when the skill changes.

## Development

```bash
node --check engine/smooth-scroll.js
node --check bin/sso.mjs
node bin/sso.mjs --help
node bin/sso.mjs doctor
npm run doctor   # also: serve, shoot, verify, workspace, worldflight-assert
```

Zero dependencies: there is nothing to install. Test suites for the engine,
CLI and skill live with the build records, not in this tree; the in-repo
gates are `doctor`, `verify` (including `--strict`) and
`worldflight-assert` on worldflight pages. A change that breaks an example
command in this README is a defect — run the commands you touch.

## Status and Roadmap

| | |
|---|---|
| Version | v0.1.0 |
| State | Active |
| Latest release | [v0.1.0](https://github.com/ArchibongHQ/smooth-scroll-operator/releases/latest) — `smooth-scroll-operator-v0.1.0.zip`, unzip and install per `adapters/` |
| Platforms | Node ≥ 18; Chrome for the verify lane; ffmpeg for encoding |
| Agents | Claude, Codex or any coding agent (per-adapter notes in `adapters/`) |

**Roadmap (intentions, not shipped):** a real scrub clip in the demo when
one can be supplied honestly; portrait encode mode; live verification of
each host's plugin/skill install on that host. No dates are promised.

**Demo asset route:** binary media are generated at verify time and are not
stored in the repo; the repo carries text only. Generate or stage media per
[`demo/ASSETS.md`](demo/ASSETS.md) into `demo/assets/` before previewing.

**Not another project of the same name:** this is not the 2018
`smooth-scroll-operator` JavaScript utility by a different author. Same
name by coincidence; nothing else is shared.

## Contributing

Bug reports, feature proposals and pull requests are welcome — see
[`CONTRIBUTING.md`](CONTRIBUTING.md). Security reports: [`SECURITY.md`](SECURITY.md).
Conduct: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Keep changes small,
run the commands your change touches, and never weaken a verification gate
to make a build pass.

## Licence

MIT. You may use, copy, modify and distribute this software, including
commercially, provided the copyright and permission notices are kept. See
[`LICENSE`](LICENSE).

Maintained by Peter Archibong (ArchibongHQ) — https://github.com/ArchibongHQ

If this saved you time, a star helps others find it.
