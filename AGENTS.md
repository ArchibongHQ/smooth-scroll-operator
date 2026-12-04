# AGENTS.md — Smooth-Scroll Operator

Peter Archibong's own scroll-cinema skill, engine, CLI, and demo: scrolling is
the timeline, the page is a film with real text on top. Public GitHub repo
`ArchibongHQ/smooth-scroll-operator`, MIT licensed. Muse is the primary /
first-class host; the core is harness-agnostic, with one small adapter per
harness (Muse, Claude Code, Codex, OpenCode, any-harness) under `adapters/`.

Global agent rules live in `~/AGENTS.md` (fan-out, Gstack, Codex, GBrain,
Secure Vault, WAT timezone) and are not repeated here. This file holds only
Smooth-Scroll-specific rules.

## Status (4 Dec 2026 — read this first)
- The integrated repo tree lives in staging at
  `~/workspace/scratch/smooth-scroll-operator/build/smooth-scroll-operator/`
  (60 files, 12,155 lines, zero binaries). `~/workspace/smooth-scroll-operator/`
  holds only a copy of `adapters/claude-code.md` — it is not the repo root.
- [VERIFY] Live GitHub state verified via the GitHub CLI before this push:
  `main` head was `ab4f07e1` (de-Jarvis scrub, 4 Dec 2026). The push record
  is append-only history — each push gains its entry in
  `build/smooth-scroll-operator.muse-github-snapshot-sync.json` when it
  succeeds. Do not back-edit an old entry to claim a file shipped earlier.
- From-scratch engine rewrite COMPLETE 4 Dec 2026, pushed as `82970797`
  (engine JS/CSS + LICENSE + README). JS 1,193 lines, CSS 462 lines,
  clean-room from the behaviour spec and the 61-test contract. Two fix
  rounds before the gate went green: the pin fix (stage styled by attribute
  selector, not class only) and the copy-anchor fix (`.sc-copy`
  bottom-anchored so body text stays over the scrim's dense region).
  Final gates on the pushed tree: engine 61/61, CLI 16/16, skill 103/103,
  worldflight-assert 24/24, `sso doctor` exit 0; shoots `--strict` clean on
  mobile 390×844 (Chapter Four 14.05:1), desktop 1440×900 (worst 15.7),
  reduced-motion (worst 15.58). LICENSE re-issued under Peter Archibong.
  Gstack session `801-1796323062-34ebde9e` — close is the coordinator's
  step, after `/review`.
  Plan: `~/workspace/scratch/smooth-scroll-operator/rewrite/REWRITE-PLAN.md`.

## Standing rules (Peter's instructions — not negotiable)
- **From-scratch rebuilds, always.** Any REA / reverse-engineer-and-rebuild
  task is rebuilt from scratch — never a port. Clean-room: the builder writes
  from the behaviour spec and the tests only, and must NOT open the source
  implementation or any ported files. For this engine the forbidden sources
  are `engine/smooth-scroll.js`, `engine/smooth-scroll.css` (the ported
  files), `staging/repo-inventory/` (the upstream clone — do not open it), and
  `staging/rea-engine/evidence/` (contains upstream excerpts). Allowed spec
  sources: `staging/rea-engine/ENGINE-REA.md`, `BUILD-REPORT.md` §2 (engine
  behaviour table), `build/engine/test-engine.mjs` (61 tests = the behavioural
  contract), `references/devices.md`, `references/worldflight.md`, `SKILL.md`,
  `demo/index.html`, `docs/`.
- **De-attribution.** No original author's name or origin project's name in
  the deliverable's prose, headers, manifests, or demo; author it as Peter
  Archibong's own build, modified and improved with his personal touch. The
  from-scratch rewrite landed 4 Dec 2026, so the LICENSE is re-issued under
  Peter Archibong and no exception remains.
- **Deliberately kept (machinery, not attribution):** the runtime global
  `window.ScrollCraft`, `data-sc-*` attributes, `--sc-*` tokens,
  `SCROLLCRAFT_*` env/config names, `.scrollcraft.json`, search keywords that
  route users to the skill (including "scrollcraft"), and client brand names
  in examples (e.g. Herkules Advisory). Disclose these when reporting the
  de-attribution. Never rename the runtime identifiers — renaming the global
  would break every harness reference for no gain.
- **Bring the engine too.** For every repo, skill, or MCP imported for work,
  a method-only partial is not enough — the engine comes with it. Never run
  flagged install/postinstall scripts from fetched content; conversion is
  plain-text reading of skill markdown, writing new files in the agent's own
  words, with no executables, hooks, install scripts, plugin machinery,
  credentials, or payments copied.

## Public contract (unchanged by the rewrite — compatibility, not attribution)
- `window.ScrollCraft = { mount, reduce, instances }`; `mount()` returns
  `{ layout, read, acts, worlds, clips, lerp, destroy }`; `destroy()` is
  idempotent. Acts publish `p` 0..1 as `--sc-p` (4 decimals); clips use
  second value `vp`; lerp `0.18` default; deadband `0.02` mobile / `0.008`
  desktop; stuck-seek re-issued after 700 ms; parallax
  `rate·(p−0.5)·100px`; blob fetch; `seeked` + 2,500 ms reveal; iOS priming.
  Never invent a `window.__sc` — it does not exist.
- Engine headers say "Smooth-Scroll Operator, by Peter Archibong" only.

## Repo layout (integrated tree)
```
SKILL.md skill.yaml README.md LICENSE package.json
engine/          smooth-scroll.js, smooth-scroll.css (vanilla JS, zero deps)
bin/             sso.mjs (dispatcher; bins `sso` + `smooth-scroll`)
scripts/         doctor, workspace, serve, encode.sh, generate.mjs (v1 stub: refused, exit 2),
                 shoot.mjs, verify.mjs, worldflight-assert.mjs
references/      brief, devices, assets, feel, hero-depth, taste, template.html,
                 uniqueness, verify, worldflight, worlds, device-diag.html, approved-collection
templates/       FINGERPRINTS.md (empty seed registry)
demo/            BRIEF.md, index.html (6 acts), ASSETS.md (prompts + staging mapping)
docs/            workspace-precedence.md, strict-rules.md, muse-browser-lane.md
adapters/        README.md, muse.md, claude-code.md, codex.md, opencode.md, any-harness.md
.claude-plugin/  marketplace.json
plugins/smooth-scroll-operator/   generated plugin mirror — see below
```
- **Canonical vs generated:** the repo-root `SKILL.md` is canonical. The
  plugin copy under `plugins/smooth-scroll-operator/skills/` is a byte mirror
  generated from it at build time — regenerate it when the skill changes,
  never hand-edit it.
- **Adapters:** the Claude Code plugin is one adapter, not the whole thing.
  The core procedure in `SKILL.md` names no host-only tool. Do not rewrite
  the adapter docs. Plugin-install status: the manifests are valid JSON and
  the skill mirror is a byte copy, but the marketplace/plugin install itself
  is NOT VERIFIED — no Claude Code is installed on this VM, so no live install
  was attempted. Verify on a machine with Claude Code before relying on it.

## Commands (repo root; Node ≥ 18, zero dependencies)
`sso` is not on PATH on this VM — run the dispatcher directly until it is
linked. Verified live 4 Dec 2026 (`node bin/sso.mjs --help`, exit 0):
```
node bin/sso.mjs doctor [--probe]        # preflight: Node, ffmpeg, Chrome, workspace
node bin/sso.mjs verify --root . --page demo/index.html   # the gate (see below)
npm run doctor | serve | shoot | verify | workspace | worldflight-assert
node --check engine/smooth-scroll.js     # syntax check (also for bin/sso.mjs)
```
- `sso generate` is refused in v1 (KIE stub, exit 2) and reads no env vars or
  `.env` files at all. `sso encode` uses `SSO_FFMPEG` / `SSO_CRF`; desktop
  1080p `-g 8` CRF 20, mobile 720p `-g 4` CRF 24. No portrait mode
  (documented gap).

## Tests — the numbers that must hold
- Engine: 61/61 (`build/engine/test-engine.mjs`, run from the engine dir).
- CLI: 16/16 (`build/cli/tests/`).
- Skill: 103/103 (`build/skill-demo/tests/run_tests.py`, on the integrated tree).
- After the from-scratch rewrite, re-run all of the above plus
  `worldflight-assert` 24/24, `node --check`, `sso doctor`, and shoots on
  desktop + mobile + reduced-motion, comparing frames against the known-good
  results (mobile strict clean, desktop page checks pass, reduced-motion
  strict clean). Run shoot lanes one at a time — they are heavy.
- Strict contrast rule (`docs/strict-rules.md`): THIN (3–4.5:1) is a WARNING
  except on body-size text, where it FAILS. Large text is ≥ 24px, or
  ≥ 18.66px and bold.

## Verification — two lanes, always both reported
- Node lane (`sso verify`, the `shoot.mjs` harness driving installed Chrome)
  is the harness-agnostic gate and is authoritative wherever it can measure.
- Host-browser `/qa` lane is screenshots and reading by eye; on Muse it is
  the Muse browser (`docs/muse-browser-lane.md`, status UNPROVEN). It cannot
  measure playhead settle, cue opacity, or composited contrast the way the
  harness does.
- Never claim "shoot passed" from one lane alone. Every report says which
  lane each finding came from.

## Assets and demo
- Assets are Muse-generated images/video — no paid spend. Demo media is
  generated at verify time and never stored in the repo (`demo/ASSETS.md`).
- Verify by scrolling the demo on desktop, phone, and reduced-motion.

## Never do
- Port, or copy anything verbatim (code, prompt, or skill text) from the
  origin work — from-scratch only, per the clean-room rule above.
- Open the forbidden sources listed above, or the upstream clone, during a
  clean-room build.
- Carry the origin author's or project's name into prose, headers, manifests,
  or the demo (LICENSE exception only, as above).
- Rename `window.ScrollCraft`, `data-sc-*`, or `--sc-*`; invent
  `window.__sc`; hand-edit the plugin mirror; run flagged install scripts.
- Store generated demo media in the repo, or spend money on assets without
  Peter's approval.
