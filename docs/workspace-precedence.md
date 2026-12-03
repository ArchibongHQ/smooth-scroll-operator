# Workspace Precedence — Smooth-Scroll Operator

Source of truth: `scripts/workspace.mjs` (header comment carries the same
table). This file is the human-readable copy for the coordinator / review.
Decided per REVIEW M3 / decision D6.

## Resolution order (first hit wins; walk-up capped at 12 levels)

| # | Source | `via` value | Behaviour |
|---|---|---|---|
| 1 | Env var `SSO_HOME` | `SSO_HOME` | Wins over everything. Resolved relative to cwd. If both `SSO_HOME` and `SCROLLCRAFT_HOME` are set, `SSO_HOME` wins and a line is printed to stderr saying so. |
| 1b | Env var `SCROLLCRAFT_HOME` (legacy) | `SCROLLCRAFT_HOME (legacy)` | Used only when `SSO_HOME` is unset. Never written by the port. |
| 2 | Config file, nearest level first | Absolute path of the winning config file | At EACH level `.smooth-scroll.json` is checked before `.scrollcraft.json`. The NEAREST level holding a config of either name wins over any farther level, whichever name it carries. ("Nearest-of-either": a nearer `.scrollcraft.json` beats a farther `.smooth-scroll.json`.) The `workspace` value is resolved relative to the file that declares it. |
| 3 | Invalid JSON in the nearest config | — (throws) | THROWS with `.smooth-scroll.json is not valid JSON: <path>` (or the `.scrollcraft.json` form). Does NOT fall through to a farther valid config. Earlier behaviour, preserved. |
| 4 | Config parses but has no `workspace` key (or a non-string/empty one, or a non-object JSON value) | — (falls through) | WARN on stderr (`<path> has no "workspace" key; ignoring it.`) and continue walking to the next level up, then to rule 5. NEW vs the earlier version, which fell through silently straight to the default: the warning + continued walk are stated here so the behaviour is checkable. |
| 5 | Default | `project root (.git)` or `cwd` | `<project root>/smooth-scroll`, where project root is the nearest ancestor holding `.git`, otherwise cwd. |

## Derived paths

`paths()` returns `{ via, workspace, builds, lab, fingerprints }` where
`builds = <workspace>/builds`, `lab = <workspace>/lab`,
`fingerprints = <workspace>/FINGERPRINTS.md` (registry filename unchanged).

## `--ensure`

Creates `builds/` and `lab/` (recursive) and seeds `FINGERPRINTS.md` only if
it does not already exist — from the skill's `templates/FINGERPRINTS.md`
when present, otherwise from the inline seed in `workspace.mjs`.

## Tests

One test per row in `tests/workspace-precedence.test.mjs`:
both-files-present at the same level (new name wins); both-files-present at
different levels (nearer wins, either name); invalid nearer file throws
(even with a valid farther file); missing `workspace` key warns and falls
through (to a farther valid config, then to the default); `SSO_HOME` beats
`SCROLLCRAFT_HOME` with the log line; default git-root and cwd fallbacks.
