#!/usr/bin/env node
/**
 * sso — Smooth-Scroll Operator dispatcher (thin; forwards to scripts/).
 *
 *   sso doctor [--probe]
 *   sso workspace [--ensure] [--json]
 *   sso serve --root <dir> --port <n> [--lan]
 *   sso encode <in> <out> [mobile|desktop] [crf]
 *   sso shoot --url <u> --out <dir> [--per-act N] [--width W] [--height H]
 *             [--reduced-motion] [--strict]
 *   sso worldflight-assert --url <u>
 *   sso verify [--root <dir>] [--port N] [--strict] [--fingerprint <hash>]
 *   sso generate ...            (refused in v1 — see scripts/generate.mjs)
 *
 * Exit codes: 0 clean; 1 required-check or strict finding (or a sub-command's
 * own failure); 2 usage-or-not-configured (unknown command, bad flags,
 * `sso generate`, `doctor --probe`).
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS = path.resolve(HERE, "..", "scripts");
const VERSION = "0.1.0";

const HELP = `smooth-scroll-operator ${VERSION} — sso

  sso doctor [--probe]              preflight (Node, ffmpeg, Chrome, workspace)
  sso workspace [--ensure] [--json] resolve / create the workspace
  sso serve --root <dir> --port <n> [--lan]
                                    static server for verification
  sso encode <in> <out> [mobile|desktop] [crf]
                                    dense-GOP encode for scrubbing
  sso shoot --url <u> --out <dir> [--per-act N] [--width W] [--height H]
            [--reduced-motion] [--strict]
                                    Playwright verification harness (optional local lane)
  sso worldflight-assert --url <u>  24 mechanical assertions, worldflight only
  sso verify [--root <dir>] [--port N] [--strict] [--fingerprint <hash>]
                                    serve + fingerprint check + 3 shoot lanes
                                    (+ worldflight-assert if worldflight)
  sso generate ...                  NOT CONFIGURED in v1 (kie.ai stub, exit 2)

Exit codes: 0 clean; 1 required-check / strict finding / sub-command failure;
2 usage-or-not-configured.

Strict contrast rule (STRICT-RULES.md): THIN (3-4.5:1) is a WARNING except on
body-size text, where it FAILS. Large text is >= 24px, or >= 18.66px and bold.
`;

function runNode(script, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(SCRIPTS, script), ...args], { stdio: "inherit" });
    child.on("close", (code) => resolve(code ?? 1));
    child.on("error", (e) => { console.error(`sso: failed to start ${script}: ${e.message}`); resolve(1); });
  });
}

function runBash(script, args) {
  return new Promise((resolve) => {
    const child = spawn("bash", [path.join(SCRIPTS, script), ...args], { stdio: "inherit" });
    child.on("close", (code) => resolve(code ?? 1));
    child.on("error", (e) => { console.error(`sso: failed to start ${script}: ${e.message}`); resolve(1); });
  });
}

const [cmd, ...rest] = process.argv.slice(2);

if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
  console.log(HELP);
  process.exit(cmd ? 0 : 2);
}
if (cmd === "--version" || cmd === "-v" || cmd === "version") {
  console.log(`smooth-scroll-operator ${VERSION}`);
  process.exit(0);
}

let code;
switch (cmd) {
  case "doctor": code = await runNode("doctor.mjs", rest); break;
  case "workspace": code = await runNode("workspace.mjs", rest); break;
  case "serve": code = await runNode("serve.mjs", rest); break;
  case "encode": code = await runBash("encode.sh", rest); break;
  case "shoot": code = await runNode("shoot.mjs", rest); break;
  case "worldflight-assert": code = await runNode("worldflight-assert.mjs", rest); break;
  case "verify": code = await runNode("verify.mjs", rest); break;
  case "generate": code = await runNode("generate.mjs", rest); break;
  default:
    console.error(`sso: unknown command "${cmd}".\n${HELP}`);
    process.exit(2);
}
process.exit(code);
