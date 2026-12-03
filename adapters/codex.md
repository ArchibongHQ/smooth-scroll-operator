# Codex adapter

Codex reads skills in the open Agent Skills format: a folder with a
`SKILL.md` (frontmatter `name` + `description`). This repo's skill is
already in that format — no conversion needed.

## Install

Copy the whole skill folder into Codex's skills layout:

```bash
# Project scope (team workflow, checked into the repo):
cp -r SKILL.md references/ templates/ .agents/skills/smooth-scroll-operator/

# Personal scope (available across repositories):
cp -r SKILL.md references/ templates/ ~/.agents/skills/smooth-scroll-operator/
```

Codex discovers repo skills in `.agents/skills/` in every directory from
the working directory up to the repo root, then `~/.agents/skills/` for
the user. (The built-in skill installer uses `~/.codex/skills/`; either
location works, but `.agents/skills/` is the documented repository layout.)
Keep the folder name and the frontmatter `name` identical:
`smooth-scroll-operator`.

Invoke it explicitly with `$smooth-scroll-operator`, or let Codex pick it
when a request matches the skill description. Repository guidance in
`AGENTS.md` is separate from skills — do not paste the skill into
`AGENTS.md`.

## Verify on Codex

- Node lane (canonical): `sso verify --root . --page demo/index.html`
  from the repo root. Node built-ins only, zero dependencies; needs Node
  ≥18, a full ffmpeg build, and installed Chrome for the verify lane.
- Host-browser `/qa` lane: screenshots and reading by eye in whatever
  browser the host can drive; reported per lane, never as the only gate.

## Status — NOT VERIFIED (live install)

The install paths (`.agents/skills/`, `~/.agents/skills/`, `$`
invocation) were verified against vendor documentation (3 Dec 2026).
The live install itself is NOT VERIFIED: no Codex CLI is installed or
logged in on this VM, so no install was attempted and none is claimed.
Run `/skills` after installing and check that `smooth-scroll-operator`
is listed before the first build.
