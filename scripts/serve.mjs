#!/usr/bin/env node
/**
 * Smooth-Scroll Operator static server.
 *
 * A scroll page cannot be verified from file://. The engine fetches each
 * clip as a Blob, and file:// fetches are blocked by CORS in every browser,
 * so the page silently falls back to posters and looks fine while proving
 * nothing. Serve it.
 *
 *   node serve.mjs --root builds/demo --port 4500
 *   node serve.mjs --root builds/demo --port 4500 --lan   # real-phone test
 *   sso serve --root <dir> --port <n> [--lan]
 *
 * Smooth-Scroll Operator server script, rewritten for this operator, with
 * the M2 HARDENING applied (review decision D7). Fresh write from the spec;
 * no earlier code was executed.
 *
 * M2 HARDENING (new in this operator — NOT earlier behaviour, stated here so
 * the difference is checkable):
 *   1. EXCLUSION LIST: the server NEVER serves dotfiles (any path segment
 *      starting with "."), anything under a `.git/` directory, FINGERPRINTS.md,
 *      or `.env*` files — even when --root points at a project folder and
 *      even on 127.0.0.1. Those return 403. The earlier version served everything
 *      under --root, including .env and .git/ history under --lan.
 *   2. SYMLINK ESCAPE: every resolved file is passed through realpath and
 *      re-checked against the realpath of the root. A symlink inside the
 *      root that points outside it returns 403. The earlier version checked only the
 *      unresolved joined path (issue #9 fix), which fs.createReadStream
 *      follows past.
 *   3. LISTEN ERROR HANDLER: .on("error") prints the port-conflict warning
 *      and exits 1 on EADDRINUSE. The earlier version had no error handler: Node
 *      threw an unhandled 'error' event and crashed with a stack trace.
 *      PORT-SPEC §10's "exit 1 + port-conflict warning" was therefore
 *      invented behaviour in the earlier version; this operator ADDS it, and says so here.
 *
 * Preserved from the earlier version: 127.0.0.1 default, --lan binds 0.0.0.0 with the
 * exposure warning, Cache-Control: no-store, Accept-Ranges: bytes,
 * 400 on malformed escapes, 403 on traversal (separator-checked, issue #9),
 * directories serve index.html, 404 on missing files, same MIME map.
 */
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 && argv[i + 1] ? argv[i + 1] : d; };

const ROOT = path.resolve(arg("--root", "."));
const PORT = parseInt(arg("--port", "4500"), 10);
const LAN = argv.includes("--lan");
const HOST = LAN ? "0.0.0.0" : "127.0.0.1";
// With the separator, a root of builds/acme can't also serve builds/acme-v2.
const BASE = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".mp4": "video/mp4", ".webm": "video/webm",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".woff2": "font/woff2",
};

// M2 hardening (1): never serve these, whatever --root is.
function isExcluded(relPath) {
  const parts = relPath.split(path.sep).filter(Boolean);
  if (parts.some((p) => p.startsWith("."))) return true; // dotfiles AND .git/
  if (parts.includes("FINGERPRINTS.md")) return true;
  if (parts.some((p) => p.startsWith(".env"))) return true;
  return false;
}

const server = http.createServer((req, res) => {
  // A malformed escape (e.g. /%E0%A4%A) makes decodeURIComponent throw, which
  // would otherwise take the whole server down.
  let url;
  try { url = decodeURIComponent(req.url.split("?")[0]); }
  catch { res.writeHead(400).end("bad request"); return; }
  let file = path.join(ROOT, url === "/" ? "/index.html" : url);

  // Refuse to serve outside the root even if the path walks up.
  if (file !== ROOT && !file.startsWith(BASE)) { res.writeHead(403).end("forbidden"); return; }

  // M2 hardening (1): exclusion list, checked on the requested path.
  const rel = path.relative(ROOT, file);
  if (isExcluded(rel)) { res.writeHead(403).end("forbidden"); return; }

  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404).end("not found"); return; }

  // M2 hardening (2): resolve symlinks and re-check inside the real root.
  let realRoot, realFile;
  try {
    realRoot = fs.realpathSync(ROOT);
    realFile = fs.realpathSync(file);
  } catch {
    res.writeHead(404).end("not found"); return;
  }
  const realBase = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep;
  if (realFile !== realRoot && !realFile.startsWith(realBase)) {
    res.writeHead(403).end("forbidden"); return;
  }
  // Re-apply the exclusion list to the real path (a symlink could point at
  // a dotfile outside the root, or at one inside it under another name).
  if (isExcluded(path.relative(realRoot, realFile))) { res.writeHead(403).end("forbidden"); return; }

  const ext = path.extname(file).toLowerCase();
  const stat = fs.statSync(file);
  res.writeHead(200, {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Content-Length": stat.size,
    // No caching: verification loops re-shoot the same URLs after edits, and a
    // cached clip or stylesheet makes you screenshot the previous build.
    "Cache-Control": "no-store",
    "Accept-Ranges": "bytes",
  });
  fs.createReadStream(file).pipe(res);
});

// M2 hardening (3): NEW error handler. The earlier version had none; EADDRINUSE crashed
// Node with an unhandled 'error' event. This prints the port-conflict
// warning (the §7.2 "wrong site on the port" trap: another server may already
// hold this port and serve a DIFFERENT build) and exits 1.
server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(`\nPort ${PORT} is already in use. Another server may already hold it — do NOT trust a shoot against this port until you confirm it serves YOUR build (see the sso verify fingerprint check). Exiting.`);
    process.exit(1);
  }
  console.error(`Server error: ${err && err.message ? err.message : err}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`smooth-scroll-operator: ${ROOT}\n  http://localhost:${PORT}`);
  if (!LAN) return;
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family === "IPv4" && !a.internal) console.log(`  http://${a.address}:${PORT}  (LAN)`);
    }
  }
  console.log("  --lan: everything under the root is readable by anyone on this network until you stop the server.");
  console.log("  (Dotfiles, .git/, FINGERPRINTS.md and .env* files are never served, even with --lan.)");
});
