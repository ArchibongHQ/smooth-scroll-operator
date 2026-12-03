# Any-harness adapter (fallback)

No install step, no plugin, no catalog entry, no marketplace. If an agent
can read files, run commands, and inspect a browser, it can run
Smooth-Scroll Operator.

## Use

Leave the repo in the workspace and ask the agent to read `SKILL.md`:

> Read SKILL.md in smooth-scroll-operator and build a scroll-driven
> landing page following it, verifying with `sso verify`.

The skill is plain markdown with relative links (`references/`,
`templates/`); the engine is vanilla JS with zero dependencies; the CLI
is Node built-ins only. Nothing in the core procedure names a host-only
tool. Host-specific notes live in `adapters/`; the core file
(`SKILL.md`) does not need them.

## Requirements (the host must provide these)

- Read files in the repo (skill, references, engine, demo).
- Run commands: Node ≥18 for `sso`; a full ffmpeg build for `encode`
  and the contact sheet; installed Chrome for the verify lane.
- Inspect a browser (screenshots + reading by eye) for the `/qa` pass.

## Verify on any harness

- Node lane (canonical): `sso verify --root . --page demo/index.html`
  from the repo root. This is the harness-agnostic gate every host runs.
- Host-browser `/qa` lane: whatever browser the host can drive; reported
  per lane, never as the only gate. Anything the host-browser lane cannot
  measure belongs on the NOT VERIFIED list, not in a pass.

## Status

Nothing to install, nothing to verify. This fallback is how the earlier version
documents using the skill outside a plugin host, and it is the route any
future host takes until it gets its own adapter file.
