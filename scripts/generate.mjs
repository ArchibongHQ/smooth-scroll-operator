#!/usr/bin/env node
/**
 * Smooth-Scroll Operator — asset-generation stub (replaces kie.mjs in v1).
 *
 *   sso generate ...
 *   node scripts/generate.mjs [still|shot|probe ...]
 *
 * This file is a REFUSAL, not a generator. Asset generation via kie.ai is
 * NOT configured in Smooth-Scroll Operator v1. The v1 demo uses
 * Muse-generated images/video. To enable paid generation later, this needs
 * the owner's explicit approval, a key via the secure flow, and a re-run of
 * doctor --probe. Porting the earlier kie.mjs is a separate, separately
 * approved change — it must not be smuggled in as part of v1.
 * (PORT-SPEC §6; REVIEW M5.)
 *
 * DELIBERATE CONSTRAINT (M5 acceptance test): this file MUST NOT read any
 * environment variable and MUST NOT read any dot-env file. It does not touch
 * the process environment at all, opens no files, and makes no network call
 * — so a key present in the environment, or a keyed dot-env file two levels
 * up, cannot change v1 behaviour. The acceptance test is
 * tests/kie-stub.test.mjs: it runs this stub with a key set in env
 * AND with a keyed dot-env file two levels up, and asserts no network call
 * is attempted and the stub message is printed.
 *
 * Exit code 2 (usage/config — not configured), per PORT-SPEC §10.
 */

console.log("Asset generation via kie.ai is not configured in Smooth-Scroll Operator v1. The v1 demo uses Muse-generated images/video. To enable paid generation later, this needs the owner's explicit approval, a key via the secure flow, and a re-run of doctor --probe.");
process.exit(2);
