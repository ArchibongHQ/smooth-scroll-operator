#!/usr/bin/env node
/**
 * Smooth-Scroll Operator — workspace resolution.
 *
 * Port of upstream scroll-craft scripts/workspace.mjs (106 lines, v0.3.1),
 * renamed per PORT-SPEC §3. Fresh write from the spec + review fixes; no
 * upstream code was executed or copied by running it.
 *
 * ============================================================================
 * WORKSPACE PRECEDENCE TABLE (REVIEW M3 / decision D6)
 * ============================================================================
 * Resolution order, first hit wins. The walk-up is capped at 12 levels.
 *
 *   1. Env var. SSO_HOME wins; SCROLLCRAFT_HOME is a legacy fallback.
 *      If BOTH are set, SSO_HOME wins and a line is printed to stderr
 *      saying so. via = "SSO_HOME" / "SCROLLCRAFT_HOME (legacy)".
 *      The value is resolved relative to cwd (upstream behaviour).
 *
 *   2. Config file, nearest level first. At EACH level the new name is
 *      checked before the legacy name:
 *        .smooth-scroll.json  beats  .scrollcraft.json  at the same level.
 *      The NEAREST level that holds a config of either name wins over any
 *      farther level, whichever name it carries. (Nearest-of-either, not
 *      new-name-first-globally: a nearer .scrollcraft.json beats a farther
 *      .smooth-scroll.json, because proximity is the user's intent.)
 *      via = the config file's absolute path.
 *
 *   3. Invalid JSON in the NEAREST config file THROWS, with the upstream
 *      error text (".smooth-scroll.json is not valid JSON: <path>" /
 *      ".scrollcraft.json is not valid JSON: <path>"). It does NOT fall
 *      through to a farther valid config: a nearer broken file is a user
 *      error to fix, not a file to silently skip. (Upstream behaviour.)
 *
 *   4. A config file that parses but has NO `workspace` key (or a
 *      non-string / empty one): WARN on stderr
 *      ("<path> has no \"workspace\" key; ignoring it") and fall through
 *      to the NEXT level's config, then to rule 5. A non-object JSON value
 *      (bare string, array, number) is treated the same way. This differs
 *      from upstream, which fell through silently straight to the default;
 *      the warning + continued walk are new and are stated here so the
 *      behaviour is checkable, not invented silently.
 *
 *   5. Default: <project root>/smooth-scroll, where project root is the
 *      nearest ancestor holding `.git`, otherwise cwd.
 *      via = "project root (.git)" / "cwd".
 *
 *   6. Registry filename stays FINGERPRINTS.md (user-facing name).
 *
 * Tests: one per row, in tests/workspace-precedence.test.mjs — including
 * both-files-present (same level and different levels), invalid nearer file
 * throws, missing key warns and falls through.
 *
 * USAGE
 *   node scripts/workspace.mjs                 print the workspace path
 *   node scripts/workspace.mjs --json          print every resolved path
 *   node scripts/workspace.mjs --ensure        create it and seed the registry
 *   sso workspace [--ensure] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, "..");

const CONFIG_NAMES = [".smooth-scroll.json", ".scrollcraft.json"];

function findUp(startDir, predicate) {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 12; i++) {
    const hit = predicate(dir);
    if (hit) return { dir, hit };
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}

export function resolveWorkspace(cwd = process.cwd()) {
  const env = process.env;
  if (env.SSO_HOME && env.SCROLLCRAFT_HOME) {
    console.error("SSO_HOME wins over legacy SCROLLCRAFT_HOME (both are set).");
  }
  const homeVar = env.SSO_HOME
    ? { value: env.SSO_HOME, via: "SSO_HOME" }
    : env.SCROLLCRAFT_HOME
      ? { value: env.SCROLLCRAFT_HOME, via: "SCROLLCRAFT_HOME (legacy)" }
      : null;
  if (homeVar) {
    return { root: path.resolve(cwd, homeVar.value), via: homeVar.via };
  }

  // Walk up level by level; at each level prefer the new config name, then
  // the legacy name. The nearest level holding either name decides.
  let dir = path.resolve(cwd);
  for (let level = 0; level < 12; level++) {
    let found = null;
    for (const name of CONFIG_NAMES) {
      const p = path.join(dir, name);
      if (fs.existsSync(p)) { found = p; break; }
    }
    if (found) {
      let parsed;
      try {
        parsed = JSON.parse(fs.readFileSync(found, "utf8"));
      } catch (e) {
        const base = path.basename(found);
        throw new Error(`${base} is not valid JSON: ${found}\n  ${e.message}`);
      }
      if (parsed && typeof parsed === "object" && typeof parsed.workspace === "string" && parsed.workspace) {
        return { root: path.resolve(dir, parsed.workspace), via: found };
      }
      console.error(`warning: ${found} has no "workspace" key; ignoring it.`);
      // Fall through to the next level up (see precedence table, row 4).
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }

  const git = findUp(cwd, (d) => (fs.existsSync(path.join(d, ".git")) ? d : null));
  const base = git ? git.hit : path.resolve(cwd);
  return { root: path.join(base, "smooth-scroll"), via: git ? "project root (.git)" : "cwd" };
}

export function paths(cwd = process.cwd()) {
  const { root, via } = resolveWorkspace(cwd);
  return {
    via,
    workspace: root,
    builds: path.join(root, "builds"),
    lab: path.join(root, "lab"),
    fingerprints: path.join(root, "FINGERPRINTS.md"),
  };
}

const SEED_FINGERPRINTS = `# Fingerprints

Every site you build with **smooth-scroll-operator** gets one row here,
appended after it ships. The registry exists so your next build can prove it
is a different page rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

Adapted from nateherkai/scroll-craft (MIT). The rules and the gate live in the
skill's \`references/uniqueness.md\`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across
the table. If a planned build fails, change the plan. Never edit a row to make
room for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|

*(empty: your first build has nothing to clear, so build whatever the interview
points at. From the second onwards, this table is the constraint.)*

---
`;

export function ensure(cwd = process.cwd()) {
  const p = paths(cwd);
  fs.mkdirSync(p.builds, { recursive: true });
  fs.mkdirSync(p.lab, { recursive: true });
  let seeded = false;
  if (!fs.existsSync(p.fingerprints)) {
    // Prefer the skill's templates seed when this script runs from the
    // integrated repo; fall back to the inline seed above when run standalone
    // from this staging dir (which has no templates/ yet).
    const seed = path.join(SKILL, "templates", "FINGERPRINTS.md");
    if (fs.existsSync(seed)) fs.copyFileSync(seed, p.fingerprints);
    else fs.writeFileSync(p.fingerprints, SEED_FINGERPRINTS, "utf8");
    seeded = true;
  }
  return { ...p, seeded };
}

// ------------------------------------------------------------------- cli ----
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2);
  let p;
  try {
    p = argv.includes("--ensure") ? ensure() : paths();
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  if (argv.includes("--json")) {
    console.log(JSON.stringify(p, null, 2));
  } else if (argv.includes("--ensure")) {
    console.log(p.workspace);
    console.error(`  builds       ${p.builds}`);
    console.error(`  registry     ${p.fingerprints}${p.seeded ? "  (seeded, empty)" : "  (already present)"}`);
    console.error(`  resolved via ${p.via}`);
  } else {
    console.log(p.workspace);
  }
}
