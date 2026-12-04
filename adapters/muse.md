# Muse adapter (primary / first-class host)

Muse is the host this operator was built on, and the one its demo media
route assumes (Muse-generated stills at verify time; on this account video
generation is not available, so v1 scrub acts are still-driven).

## Install

Copy the skill files into Muse's custom-skills directory:

```bash
cp -r SKILL.md skill.yaml references/ templates/ \
  ~/workspace/custom-skills/smooth-scroll-operator/
```

`skill.yaml` is the Muse catalog entry: `name:
smooth-scroll-operator`, `include_in_prompt: false` (the skill loads on
demand, not into every prompt). The same pattern as the 15 skills wired on
3 Dec 2026.

No plugin install, no marketplace step, no `npm install` for the skill
itself. The CLI is plain Node (`bin/sso.mjs`, `scripts/`, zero
dependencies); run it from the repo checkout. For the Node verify lane,
`npm i playwright-core` inside the build folder only (never a
package.json dependency).

## Verify on Muse

- Node lane (canonical): `sso verify --root . --page demo/index.html`
  from the repo root.
- Muse-browser `/qa` lane: screenshots and reading by eye in Muse's own
  browser. Its capability table is `docs/muse-browser-lane.md` — status
  UNPROVEN at build time; a coding agent proves it at QA, row by row. Never claim
  "shoot passed" from the Muse lane alone.

## Status

Install path follows the established Muse custom-skills pattern. Live
wiring (copying the skill into `~/workspace/custom-skills/` and loading it)
is for a coding agent after QA, not part of this build — the build ships the
files, it does not wire them.
