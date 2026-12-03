# Claude Code adapter

Upstream `scroll-craft` was a Claude Code plugin (`nateherk-design`)
installed from a marketplace. This rebuild adapts both plugin manifests
(review M6) and ships the skill inside the plugin directory, the way
upstream did.

## Install (marketplace plugin)

```bash
# From the repo, install the marketplace, then the plugin:
/plugin marketplace add ArchibongHQ/smooth-scroll-operator
/plugin install smooth-scroll-operator
```

The manifests:

- `.claude-plugin/marketplace.json` — marketplace entry, `source:
  ./plugins/smooth-scroll-operator`, version 0.1.0.
- `plugins/smooth-scroll-operator/.claude-plugin/plugin.json` — plugin
  entry, MIT, homepage + repository pointing at
  `ArchibongHQ/smooth-scroll-operator`.
- `plugins/smooth-scroll-operator/skills/smooth-scroll-operator/` — the
  skill mirrored in full (`SKILL.md`, `skill.yaml`, `references/`,
  `templates/`). The repo-root copy is canonical; the plugin copy is
  generated from it at build time and must be regenerated, not hand-edited,
  when the skill changes. Its `adapters/` and `docs/` references resolve
  against the repo checkout, not the plugin directory.

## Install (plain skill, no marketplace)

```bash
cp -r SKILL.md references/ templates/ \
  .claude/skills/smooth-scroll-operator/   # project scope
# or: ~/.claude/skills/smooth-scroll-operator/   # personal scope
```

## Verify on Claude Code

- Node lane (canonical): `sso verify --root . --page demo/index.html`
  from the repo root.
- Host-browser `/qa` lane: screenshots and reading by eye in whatever
  browser the host can drive; reported per lane, never as the only gate.

## Status — NOT VERIFIED (plugin install)

The manifests are valid JSON and the skill mirror is a byte copy of the
canonical skill (verified at build time). The marketplace/plugin install
itself is NOT VERIFIED: no Claude Code is installed on this VM, so no
live install was attempted and none is claimed. Verify the install on a
machine with Claude Code before relying on it.
