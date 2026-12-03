# OpenCode adapter

OpenCode reads skills in the open Agent Skills format: a folder with a
`SKILL.md` (frontmatter `name` + `description`). This repo's skill is
already in that format — no conversion needed. OpenCode also honors the
compatible `.agents/skills/` and `.claude/skills/` locations, so the
Codex/Claude Code copies above are visible to OpenCode too — but install
in OpenCode's own layout when OpenCode is the host.

## Install

Copy the whole skill folder into OpenCode's skills layout:

```bash
# Project scope (anyone working in the repository):
cp -r SKILL.md references/ templates/ .opencode/skills/smooth-scroll-operator/

# Global scope (every project on the machine):
cp -r SKILL.md references/ templates/ ~/.config/opencode/skills/smooth-scroll-operator/
```

Keep the folder name and the frontmatter `name` identical:
`smooth-scroll-operator`. (OpenCode takes the skill's ID from the path;
a project `.opencode/skills/` copy overrides a global one with the same
ID.) Start a new session after installing so the skill is discovered.

Call it with `@smooth-scroll-operator` in a prompt, or let OpenCode pick
it when a request matches the description. Skills without a
`description` are never offered to the model — this skill has one.

## Verify on OpenCode

- Node lane (canonical): `sso verify --root . --page demo/index.html`
  from the repo root. Node built-ins only, zero dependencies; needs Node
  ≥18, a full ffmpeg build, and installed Chrome for the verify lane.
- Host-browser `/qa` lane: screenshots and reading by eye in whatever
  browser the host can drive; reported per lane, never as the only gate.

## Status — NOT VERIFIED (live install)

The install paths (`.opencode/skills/`,
`~/.config/opencode/skills/`, `@` invocation) were verified against
vendor documentation (3 Dec 2026). The live install itself is NOT
VERIFIED: no OpenCode is installed on this VM, so no install was
attempted and none is claimed. Start a new session after installing and
check the skill is listed before the first build.
