# Adapters — one install note per host

Smooth-Scroll Operator is harness-agnostic. Muse is the primary /
first-class host; the core (engine, CLI, skill) is the same on every host.
Each file below is the whole install for that host — nothing else in the
repo changes per host.

| Host | Adapter | Status at build (3 Dec 2026) |
|---|---|---|
| Muse (primary) | [muse.md](muse.md) | Install path follows the same pattern as the 15 skills wired on 3 Dec 2026. Live wiring is for a coding agent after QA, not part of this build. |
| Claude Code | [claude-code.md](claude-code.md) | Manifests adapted (M6), JSON valid, skill mirrored under `plugins/smooth-scroll-operator/skills/`. Plugin install itself NOT VERIFIED — no Claude Code on this VM. |
| Codex | [codex.md](codex.md) | Paths verified against vendor docs (`.agents/skills`, `$` invocation). Live install NOT VERIFIED — no Codex CLI logged in / installed on this VM. |
| OpenCode | [opencode.md](opencode.md) | Paths verified against vendor docs (`.opencode/skills/`, `~/.config/opencode/skills/`, `@` invocation). Live install NOT VERIFIED — no OpenCode on this VM. |
| Any harness | [any-harness.md](any-harness.md) | No install step; the fallback is "read `SKILL.md`". Nothing to install, nothing to verify. |

Verification is the same on every host: the Node lane (`sso verify` /
`sso shoot` / `sso worldflight-assert`) is the harness-agnostic gate and
is canonical wherever it can measure. The host-browser `/qa` pass is
reported per lane, never as the only gate.
