/*
 * Smooth-Scroll Operator, by Peter Archibong.
 *
 * Scroll is the timeline: a vanilla-JS, zero-dependency engine that reads
 * data-sc-* attributes off real semantic HTML and drives scroll-linked
 * motion — pinned scrub / pin / pan acts, flow reveals, counters, drift,
 * pointer devices, and the continuous worldflight mode. The page authors
 * the markup; this file only reads attributes and writes progress. It
 * generates no DOM, fetches nothing but clip media, and keeps no state
 * outside the mount that asked for it.
 *
 * Public contract (compatibility, not attribution):
 *   window.ScrollCraft = { mount, reduce, instances }
 *   mount(root, opts) returns { layout, read, acts, worlds, clips, lerp, destroy }
 *   destroy() is idempotent. Every act publishes p in 0..1 as --sc-p
 *   (4 decimals); clips use a second value, vp, mapped across the stage's
 *   whole on-screen life, not across pinned travel. Lerp 0.18 by default;
 *   deadband 0.02 on mobile / 0.008 on desktop; a seek stuck longer than
 *   700 ms is re-issued; clips are fetched as blobs so they seek without
 *   HTTP range support; a stage is revealed on `seeked` or after a 2,500 ms
 *   fallback; iOS clips are primed with a muted play(). Parallax is
 *   rate * (p - 0.5) * 100px — the code formula, centred on the act.
 *
 * Method rules live in the skill, not here: at most two scrub acts, device
 * variety, and no fingerprint gate are skill-side checks the engine never
 * enforces. The engine does not generate assets, verify screenshots, or
 * run a browser.
 *
 * Harness surface: verification reads the real playheads at
 * ScrollCraft.instances[0].clips (each playhead carries el, cur, target,
 * lerp and ready). There is no other hook; never invent one.
 */
(function (global) {
  'use strict';

  var docEl = document.documentElement;

  /* Environment, read once at load. Toggling the OS setting mid-session
     does not change engine behaviour until reload; the small-viewport
     query is read live inside isMobile() instead. */
  var reduce = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  var coarse = global.matchMedia ? global.matchMedia('(hover: none) and (pointer: coarse)').matches : false;
  var smallMQ = global.matchMedia ? global.matchMedia('(max-width: 860px)') : { matches: false };
  var fineMQ = global.matchMedia ? global.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };

  function isMobile() { return coarse || smallMQ.matches; }

  /* --- Pure helpers (no DOM) ------------------------------------------- */

  var clamp = function (x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); };
  var clamp01 = function (x) { return clamp(x, 0, 1); };
  var smooth = function (x) { var t = clamp01(x); return t * t * (3 - 2 * t); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* Dwell remap: settles the middle of an act (where copy peaks) and moves
     faster at the edges. f(0) = 0 and f(1) = 1 for any L, so seam frames
     between consecutive clips are untouched. */
  function dwell(x, L) {
    var k = clamp01(L);
    var c = x - 0.5;
    return (1 - k) * x + k * (4 * c * c * c + 0.5);
  }

  /* Per-leg dwell for worldflight. L is capped at 0.6: above that the
     midpoint derivative gets low enough that the camera visibly stops. */
  function lingerEase(x, L) {
    return dwell(x, clamp(L || 0, 0, 0.6));
  }

  /* Playhead smoothing rate off an element's data-sc-lerp. NaN or <= 0
     returns 0 and callers fall back with ||, so a lerp of 0 is never
     honoured — a 0 lerp is a playhead that never moves. */
  function lerpRate(el) {
    var v = el ? parseFloat(el.getAttribute('data-sc-lerp')) : NaN;
    if (isNaN(v) || v <= 0) return 0;
    return clamp(v, 0.02, 1);
  }

  /* Colour parsing for drift: #rgb / #rrggbb or rgb() / rgba(). Returns
     [r, g, b] or null when the value cannot be parsed (unparsable drift
     values are ignored, never defaulted). */
  function parseColor(str) {
    if (!str) return null;
    var s = String(str).trim();
    var m;
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3) {
        h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      }
      if (h.length !== 6) return null;
      var n = parseInt(h, 16);
      if (isNaN(n)) return null;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [+m[1], +m[2], +m[3]];
    return null;
  }

  function mixColor(a, b, t) {
    var r = Math.round(lerp(a[0], b[0], t));
    var g = Math.round(lerp(a[1], b[1], t));
    var b2 = Math.round(lerp(a[2], b[2], t));
    return 'rgb(' + r + ', ' + g + ', ' + b2 + ')';
  }

  /* Number formatting for counters. Decimals are taken from the target
     template; thousands separators are added when the template itself
     carries a comma or the value is 10,000 or more. */
  function formatNum(v, template) {
    var t = String(template || '0');
    var dot = t.indexOf('.');
    var dec = dot >= 0 ? t.length - dot - 1 : 0;
    var rounded = Number(v).toFixed(dec);
    var needSep = t.indexOf(',') >= 0 || Math.abs(v) >= 10000;
    if (!needSep) return rounded;
    var parts = rounded.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  /* --- Mount ------------------------------------------------------------ */

  function mount(root, opts) {
    opts = opts || {};
    if (typeof root === 'string') root = document.querySelector(root) || document;

    /* Lerp resolution order: mount root, then documentElement, then the
       opts bag, then the 0.18 default. */
    var LERP = lerpRate(root.nodeType === 1 ? root : null) ||
               lerpRate(docEl) ||
               (opts.lerp > 0 ? clamp(opts.lerp, 0.02, 1) : 0) ||
               0.18;

    var acts = [];
    var worlds = [];
    var drifts = [];
    var playheads = [];
    var tilts = [];
    var magnets = [];
    var spots = [];
    var vh = global.innerHeight || 0;
    var vw = global.innerWidth || 0;
    var lastW = vw;
    var y = global.scrollY || global.pageYOffset || 0;
    var needsLayout = true;
    var scDead = false;
    var scTickFrame = 0;
    var scPointerFrame = 0;
    var scListeners = [];
    var readQueued = false;
    var progressEl = root.querySelector ? root.querySelector('[data-sc-progress]') : null;
    var io = null;
    var cio = null;

    function on(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      scListeners.push([target, type, fn, options]);
    }

    /* --- Clip playheads ------------------------------------------------- */

    function registerClip(videoEl, act, world) {
      var V = {
        el: videoEl,
        cur: 0,
        target: 0,
        lerp: lerpRate(videoEl) || LERP,
        live: false,
        loading: false,
        hasSource: false,
        objectURL: null,
        priming: false,
        primed: false,
        stuckAt: 0,
        ready: false,
        act: act || null,
        world: world || null
      };
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.preload = 'none';
      playheads.push(V);
      return V;
    }

    /* Fetch a clip as a blob so it seeks without HTTP range support.
       Under reduced motion the clip is never fetched — the poster holds. */
    function loadClip(V) {
      if (reduce || !V || V.loading) return;
      if (V.objectURL) return;
      var src = null;
      if (isMobile()) src = V.el.getAttribute('data-sc-src-mobile');
      if (!src) src = V.el.getAttribute('data-sc-src');
      if (!src) src = V.el.currentSrc || V.el.getAttribute('src');
      if (!src) return;
      V.loading = true;
      fetch(src).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.blob();
      }).then(function (blob) {
        V.objectURL = URL.createObjectURL(blob);
        V.el.src = V.objectURL;
        V.el.preload = 'auto';
        V.loading = false;
        V.hasSource = true;
        var revealed = false;
        function reveal() {
          if (revealed) return;
          revealed = true;
          V.ready = true;
          V.el.classList.add('sc-has-clip');
          if (V.el.parentElement) V.el.parentElement.classList.add('sc-has-clip');
        }
        /* The stage is revealed only after a real frame paints. iOS can
           accept a seek and never fire `seeked`, which would otherwise
           leave the stage at opacity 0 forever — hence the timer. */
        V.el.addEventListener('seeked', reveal, { once: true });
        setTimeout(reveal, 2500);
        V.el.addEventListener('loadedmetadata', function onMeta() {
          V.el.removeEventListener('loadedmetadata', onMeta);
          var dur = V.el.duration || 0;
          if (dur > 0) V.el.currentTime = clamp(V.target * dur, 0, dur * 0.999);
        });
        prime();
      }).catch(function () { V.loading = false; });
    }

    /* iOS priming: a muted inline play() per clip, once it actually has a
       source. A promise allowed to stay pending forever would jam priming,
       so it is released after 2,000 ms. After priming the element is paused
       and nudged just past the deadband so the next tick writes for real. */
    function primeClip(V) {
      if (!V.hasSource || V.primed || V.priming) return;
      V.priming = true;
      var done = false;
      function ok() {
        if (done) return;
        done = true;
        V.priming = false;
        V.primed = true;
        V.el.pause();
        var dur = V.el.duration || 0;
        if (dur > 0) V.el.currentTime = clamp(V.cur * dur + 0.05, 0, dur * 0.999);
      }
      function fail() {
        if (done) return;
        done = true;
        V.priming = false;
      }
      setTimeout(function () { if (V.priming) fail(); }, 2000);
      var p = null;
      try { p = V.el.play(); } catch (e) { p = null; }
      if (p && p.then) p.then(ok, fail);
      else fail();
    }

    function prime() {
      var all = true;
      for (var i = 0; i < playheads.length; i++) {
        var V = playheads[i];
        if (!V.primed) {
          all = false;
          if (V.hasSource) primeClip(V);
        }
      }
      if (all) {
        document.removeEventListener('touchstart', prime);
        document.removeEventListener('touchend', prime);
        document.removeEventListener('pointerdown', prime);
        document.removeEventListener('click', prime);
        global.removeEventListener('scroll', prime);
      }
    }

    /* One smoothed playhead per scrub clip, all clips in one list, driven
       by a standalone rAF loop. Scroll only ever writes a TARGET; this loop
       walks the current time toward it. */
    function tick() {
      scTickFrame = requestAnimationFrame(tick);
      if (scDead) return;
      var nw = performance.now();
      for (var i = 0; i < playheads.length; i++) {
        var V = playheads[i];
        V.cur += (V.target - V.cur) * (reduce ? 1 : V.lerp);
        if (!V.live && Math.abs(V.cur - V.target) < 0.002) continue;
        var dur = V.el.duration || 0;
        if (!dur || !V.hasSource) continue;
        var want = clamp(V.cur * dur, 0, dur * 0.999);
        var eps = isMobile() ? 0.02 : 0.008;
        if (Math.abs(V.el.currentTime - want) <= eps) continue;
        if (V.el.seeking) {
          if (!V.stuckAt) V.stuckAt = nw;
          else if (nw - V.stuckAt > 700) {
            V.stuckAt = 0;
            V.el.currentTime = V.el.currentTime + 0.001;
          }
          continue;
        }
        V.stuckAt = 0;
        V.el.currentTime = want;
      }
    }

    /* --- Image sequences ------------------------------------------------ */

    function frameUrl(tpl, n) {
      var s = String(n);
      return tpl.replace('{iiii}', ('000' + s).slice(-4))
        .replace('{iii}', ('00' + s).slice(-3))
        .replace('{ii}', ('0' + s).slice(-2))
        .replace('{i}', s);
    }

    function registerSequence(canvas, act) {
      var spec = canvas.getAttribute('data-sc-sequence') || '';
      var parts = spec.split(':');
      var tpl = parts[0] || '';
      var count = parseInt(parts[1], 10) || 0;
      var start = parseInt(parts[2], 10) || 0;
      var sq = { el: canvas, tpl: tpl, count: count, start: start, frames: [], drawn: -1, act: act };
      for (var f = 0; f < count; f++) {
        var img = new Image();
        img.decoding = 'async';
        img.src = frameUrl(tpl, start + f);
        sq.frames.push(img);
      }
      act.seqs.push(sq);
      return sq;
    }

    function sizeSequence(sq) {
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var w = sq.el.clientWidth || 0;
      var h = sq.el.clientHeight || 0;
      sq.el.width = Math.round(w * dpr);
      sq.el.height = Math.round(h * dpr);
    }

    function drawCover(canvas, img) {
      var ctx = canvas.getContext('2d');
      if (!ctx || !img.naturalWidth || !img.naturalHeight) return;
      var cw = canvas.width;
      var ch = canvas.height;
      var scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      var dw = img.naturalWidth * scale;
      var dh = img.naturalHeight * scale;
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    }

    /* --- Kinetic split text ---------------------------------------------- */

    /* Wrap one unit (word, character or line) in a mask; the mask holds the
       space, the inner span carries the rise. Returns the inner spans. */
    function wrapUnits(el, texts) {
      el.textContent = '';
      var units = [];
      for (var i = 0; i < texts.length; i++) {
        if (i > 0) el.appendChild(document.createTextNode(' '));
        var mask = document.createElement('span');
        mask.className = 'sc-split';
        var inner = document.createElement('span');
        inner.className = 'sc-split__i';
        inner.textContent = texts[i];
        mask.appendChild(inner);
        el.appendChild(mask);
        units.push(inner);
      }
      return units;
    }

    /* Lines mode measures real line boxes, so it must run once layout has
       happened. Whitespace text nodes are preserved between line spans so
       copy/paste and screen readers do not join words. */
    function splitLines(el) {
      var text = el.textContent;
      var words = text.split(/\s+/).filter(function (w) { return w.length > 0; });
      el.textContent = '';
      var meas = [];
      for (var i = 0; i < words.length; i++) {
        if (i > 0) el.appendChild(document.createTextNode(' '));
        var s = document.createElement('span');
        s.textContent = words[i];
        el.appendChild(s);
        meas.push(s);
      }
      var lines = [];
      var cur = null;
      for (var j = 0; j < meas.length; j++) {
        var top = meas[j].offsetTop;
        if (!cur || cur.top !== top) { cur = { top: top, words: [] }; lines.push(cur); }
        cur.words.push(words[j]);
      }
      var units = [];
      for (var k = 0; k < lines.length; k++) {
        units.push(lines[k].words.join(' '));
      }
      return wrapUnits(el, units);
    }

    function splitText(el, mode) {
      var text = el.textContent;
      if (mode === 'chars') {
        el.textContent = '';
        var units = [];
        for (var i = 0; i < text.length; i++) {
          var ch = text.charAt(i);
          if (ch === ' ') { el.appendChild(document.createTextNode(' ')); continue; }
          var mask = document.createElement('span');
          mask.className = 'sc-split';
          var inner = document.createElement('span');
          inner.className = 'sc-split__i';
          inner.textContent = ch;
          mask.appendChild(inner);
          el.appendChild(mask);
          units.push(inner);
        }
        return units;
      }
      if (mode === 'lines') return splitLines(el);
      var words = text.split(/\s+/).filter(function (w) { return w.length > 0; });
      return wrapUnits(el, words);
    }

    function splitKinetics() {
      for (var i = 0; i < acts.length; i++) {
        var cues = acts[i].cues;
        for (var c = 0; c < cues.length; c++) {
          var q = cues[c];
          if (!q.kinetic || q.splitDone) continue;
          q.units = splitText(q.el, q.kinetic);
          q.el.classList.add('sc-is-split');
          q.splitDone = true;
        }
      }
    }

    /* --- Collection ------------------------------------------------------ */

    function collectActs() {
      var els = root.querySelectorAll('[data-sc-act]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var kind = el.getAttribute('data-sc-act') || 'flow';
        var pinned = kind === 'scrub' || kind === 'pin' || kind === 'pan';
        var a = {
          el: el,
          kind: kind,
          pinned: pinned,
          span: parseFloat(el.getAttribute('data-sc-span')) || (pinned ? 1.5 : 0),
          dwell: clamp01(parseFloat(el.getAttribute('data-sc-dwell')) || 0),
          clipTravel: pinned && el.getAttribute('data-sc-clip-map') === 'travel',
          top: 0,
          height: 0,
          p: 0,
          raw: 0,
          vp: 0,
          live: false,
          parked: false,
          warned: false,
          stage: null,
          rail: null,
          railExtra: 0,
          clip: null,
          cues: [],
          parallax: [],
          reveals: [],
          counts: [],
          seqs: [],
          drift: null
        };
        a.stage = el.querySelector('[data-sc-stage]') || el.querySelector('.sc-stage');
        if (pinned) el.classList.add('sc-act--pinned');

        var driftAttr = el.getAttribute('data-sc-drift');
        if (driftAttr) {
          var dc = parseColor(driftAttr);
          if (dc) { a.drift = dc; drifts.push({ act: a, color: dc }); }
        }

        if (kind === 'pan') {
          a.rail = el.querySelector('[data-sc-pan]');
          if (a.rail) a.railExtra = parseFloat(a.rail.getAttribute('data-sc-pan')) || 0;
        }

        if (kind === 'scrub') {
          var vid = (a.stage || el).querySelector('video[data-sc-scrub]') || el.querySelector('video[data-sc-scrub]');
          if (vid) a.clip = registerClip(vid, a, null);
        }

        var seqEls = el.querySelectorAll('canvas[data-sc-sequence]');
        for (var sq = 0; sq < seqEls.length; sq++) registerSequence(seqEls[sq], a);

        var cueEls = el.querySelectorAll('[data-sc-cue]');
        for (var c = 0; c < cueEls.length; c++) {
          var qEl = cueEls[c];
          var nums = (qEl.getAttribute('data-sc-cue') || '').split(/\s+/).map(function (s) { return parseFloat(s); });
          var q = {
            el: qEl,
            from: isNaN(nums[0]) ? 0 : nums[0],
            to: nums.length > 1 && !isNaN(nums[1]) ? nums[1] : 1,
            rIn: nums.length > 2 && !isNaN(nums[2]) ? clamp01(nums[2]) : 0.3,
            rOut: nums.length > 3 && !isNaN(nums[3]) ? clamp01(nums[3]) : 0.3,
            rise: parseFloat(qEl.getAttribute('data-sc-rise')) || 1,
            single: nums.length < 2,
            state: false,
            kinetic: qEl.getAttribute('data-sc-kinetic') || null,
            units: null,
            splitDone: false
          };
          a.cues.push(q);
        }

        var revEls = el.querySelectorAll('[data-sc-reveal]');
        for (var r = 0; r < revEls.length; r++) {
          var rEl = revEls[r];
          var at = (rEl.getAttribute('data-sc-reveal-at') || '0 0.5').split(/\s+/);
          a.reveals.push({
            el: rEl,
            kind: rEl.getAttribute('data-sc-reveal') || 'up',
            from: parseFloat(at[0]) || 0,
            to: parseFloat(at[1]) || 0.5
          });
        }

        var parEls = el.querySelectorAll('[data-sc-parallax]');
        for (var x = 0; x < parEls.length; x++) {
          a.parallax.push({
            el: parEls[x],
            rate: parseFloat(parEls[x].getAttribute('data-sc-parallax')) || 0
          });
        }

        var cntEls = el.querySelectorAll('[data-sc-count]');
        for (var n = 0; n < cntEls.length; n++) {
          var cEl = cntEls[n];
          var cParts = (cEl.getAttribute('data-sc-count') || '0 0').replace(/,/g, '').split(/\s+/);
          var cAt = (cEl.getAttribute('data-sc-count-at') || '0.1 0.55').split(/\s+/);
          var cTpl = (cEl.getAttribute('data-sc-count') || '').split(/\s+/)[1] || '0';
          a.counts.push({
            el: cEl,
            from: parseFloat(cParts[0]) || 0,
            to: parseFloat(cParts[1]) || 0,
            template: cTpl,
            atFrom: parseFloat(cAt[0]) || 0,
            atTo: parseFloat(cAt[1]) || 0.55
          });
        }

        acts.push(a);
      }
    }

    function collectWorlds() {
      var modes = root.querySelectorAll('[data-sc-mode="worldflight"]');
      for (var i = 0; i < modes.length; i++) {
        var mel = modes[i];
        var seam = parseFloat(mel.getAttribute('data-sc-seam'));
        var W = {
          el: mel,
          seam: 0.12,
          stage: mel.querySelector('[data-sc-world]') || mel.querySelector('.sc-world'),
          copyLayer: mel.querySelector('[data-sc-world-copy]') || mel.querySelector('.sc-world__copy'),
          spacer: mel.querySelector('[data-sc-spacer]') || mel.querySelector('.sc-world__spacer'),
          segs: [],
          copies: [],
          total: 0,
          top: 0,
          k: -1
        };
        W.seam = isNaN(seam) || seam <= 0 ? 0.12 : clamp(seam, 0.02, 0.4);
        if (!W.stage) console.warn('[smooth-scroll] worldflight: no stage, nothing will fly');
        if (!W.spacer) console.warn('[smooth-scroll] worldflight: no spacer, the page has no scroll track');
        if (W.stage && global.getComputedStyle && global.getComputedStyle(W.stage).position !== 'fixed') {
          console.warn('[smooth-scroll] worldflight: stage is not fixed, the flight will scroll off screen');
        }

        var c = 0;
        var segEls = mel.querySelectorAll('[data-sc-segment]');
        for (var s = 0; s < segEls.length; s++) {
          var sEl = segEls[s];
          var w = parseFloat(sEl.getAttribute('data-sc-w'));
          if (isNaN(w) || w <= 0) w = 1.3;
          if (w < 0.1) w = 0.1;
          var linger = clamp(parseFloat(sEl.getAttribute('data-sc-linger')) || 0, 0, 0.6);
          var seg = {
            el: sEl,
            w: w,
            c0: c,
            c1: c + w,
            linger: linger,
            label: sEl.getAttribute('data-sc-waypoint') || '',
            poster: sEl.querySelector('[data-sc-poster]') || sEl.querySelector('.sc-world__poster') || sEl.querySelector('img'),
            clip: null,
            op: 0,
            local: 0
          };
          c += w;
          W.segs.push(seg);
          /* Every video inside a segment is auto-marked as a scrub clip:
             everything downstream finds scrub media by this attribute. */
          var vids = sEl.querySelectorAll('video');
          for (var v = 0; v < vids.length; v++) {
            vids[v].setAttribute('data-sc-scrub', '');
            if (!seg.clip) seg.clip = registerClip(vids[v], null, W);
          }
        }
        W.total = c;

        var copyEls = mel.querySelectorAll('[data-sc-copy]');
        for (var qi = 0; qi < copyEls.length; qi++) {
          var qEl = copyEls[qi];
          var win = qEl.getAttribute('data-sc-window') || '';
          var q = { el: qEl, from: 0, to: 1, rIn: 0.3, rOut: 0.3, state: false };
          if (win === 'hero') {
            var first = W.segs[0];
            q.from = 0;
            q.to = first ? (0.62 * first.w) / W.total : 0.3;
            q.rIn = 0; q.rOut = 0.65;
          } else if (win === 'finale') {
            var last = W.segs[W.segs.length - 1];
            q.from = last ? (last.c0 + 0.4 * last.w) / W.total : 0.7;
            q.to = 1;
            q.rIn = 0.55; q.rOut = 0;
          } else {
            var nums = win.split(/\s+/).map(function (x) { return parseFloat(x); });
            q.from = isNaN(nums[0]) ? 0 : nums[0];
            q.to = isNaN(nums[1]) ? 1 : nums[1];
            q.rIn = nums.length > 2 && !isNaN(nums[2]) ? clamp01(nums[2]) : 0.3;
            q.rOut = nums.length > 3 && !isNaN(nums[3]) ? clamp01(nums[3]) : 0.3;
          }
          W.copies.push(q);
        }

        worlds.push(W);
      }
    }

    /* --- Standalone counters + flow reveals ------------------------------ */

    function tickCount(c, from, to, template, ms) {
      if (reduce || ms <= 0) { c.textContent = formatNum(to, template); return; }
      var t0 = null;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var k = clamp01((ts - t0) / ms);
        var e = 1 - Math.pow(1 - k, 3);
        c.textContent = formatNum(lerp(from, to, e), template);
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    /* Counters outside any act tick up once on entry. A counter inside an
       act is scrubbed by p instead and never reaches this code. */
    function registerStandaloneCounts() {
      var all = root.querySelectorAll('[data-sc-count]');
      var jobs = [];
      for (var i = 0; i < all.length; i++) {
        var c = all[i];
        if (c.closest('[data-sc-act]')) continue;
        var parts = (c.getAttribute('data-sc-count') || '0 0').replace(/,/g, '').split(/\s+/);
        var template = (c.getAttribute('data-sc-count') || '').split(/\s+/)[1] || '0';
        var ms = parseFloat(c.getAttribute('data-sc-count-ms')) || 1400;
        jobs.push({
          el: c,
          from: parseFloat(parts[0]) || 0,
          to: parseFloat(parts[1]) || 0,
          template: template,
          ms: ms,
          done: false
        });
      }
      if (!jobs.length) return;
      if (!('IntersectionObserver' in global)) {
        for (var j = 0; j < jobs.length; j++) {
          tickCount(jobs[j].el, jobs[j].from, jobs[j].to, jobs[j].template, jobs[j].ms);
        }
        return;
      }
      cio = new IntersectionObserver(function (entries) {
        for (var e = 0; e < entries.length; e++) {
          var entry = entries[e];
          if (!entry.isIntersecting) continue;
          for (var k = 0; k < jobs.length; k++) {
            if (jobs[k].el === entry.target && !jobs[k].done) {
              jobs[k].done = true;
              tickCount(jobs[k].el, jobs[k].from, jobs[k].to, jobs[k].template, jobs[k].ms);
              cio.unobserve(entry.target);
            }
          }
        }
      }, { threshold: 0.5, rootMargin: '0px 0px -10% 0px' });
      for (var m = 0; m < jobs.length; m++) cio.observe(jobs[m].el);
    }

    /* Flow reveals fire once on entry and never re-hide: content that
       re-hides on scroll-up is a defect, not an effect. */
    function initFlowReveals() {
      var ins = root.querySelectorAll('[data-sc-in]');
      if (!ins.length) return;
      for (var i = 0; i < ins.length; i++) {
        var el = ins[i];
        var parent = el.parentElement;
        var stagger = parent ? parseFloat(parent.getAttribute('data-sc-stagger')) : NaN;
        if (!isNaN(stagger)) {
          var sibs = parent.querySelectorAll('[data-sc-in]');
          var idx = Array.prototype.indexOf.call(sibs, el);
          el.style.transitionDelay = (idx * stagger) + 'ms';
        }
      }
      if (!('IntersectionObserver' in global)) {
        for (var j = 0; j < ins.length; j++) ins[j].classList.add('sc-in');
        return;
      }
      io = new IntersectionObserver(function (entries) {
        for (var e = 0; e < entries.length; e++) {
          if (!entries[e].isIntersecting) continue;
          entries[e].target.classList.add('sc-in');
          io.unobserve(entries[e].target);
        }
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
      for (var k = 0; k < ins.length; k++) io.observe(ins[k]);
    }

    /* --- Pointer devices -------------------------------------------------- */

    function initPointer() {
      if (reduce || !fineMQ.matches) return;
      var tEls = root.querySelectorAll('[data-sc-tilt]');
      for (var i = 0; i < tEls.length; i++) {
        var el = tEls[i];
        tilts.push({
          el: el,
          max: parseFloat(el.getAttribute('data-sc-tilt')) || 6,
          x: 0, y: 0, tx: 0, ty: 0
        });
      }
      var mEls = root.querySelectorAll('[data-sc-magnet]');
      for (var j = 0; j < mEls.length; j++) {
        var el = mEls[j];
        magnets.push({
          el: el,
          k: parseFloat(el.getAttribute('data-sc-magnet')) || 0.3,
          x: 0, y: 0, tx: 0, ty: 0
        });
      }
      var sEls = root.querySelectorAll('[data-sc-spotlight]');
      for (var s = 0; s < sEls.length; s++) spots.push(sEls[s]);
      if (!tilts.length && !magnets.length && !spots.length) return;
      on(document, 'pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var mx = e.clientX;
        var my = e.clientY;
        for (var a = 0; a < tilts.length; a++) {
          var T = tilts[a];
          var r = T.el.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) { T.tx = 0; T.ty = 0; continue; }
          var nx = ((mx - r.left) / (r.width || 1)) * 2 - 1;
          var ny = ((my - r.top) / (r.height || 1)) * 2 - 1;
          if (Math.abs(nx) > 1.6 || Math.abs(ny) > 1.6) { T.tx = 0; T.ty = 0; continue; }
          T.tx = clamp(ny, -1, 1) * -T.max;
          T.ty = clamp(nx, -1, 1) * T.max;
        }
        for (var b = 0; b < magnets.length; b++) {
          var M = magnets[b];
          var mr = M.el.getBoundingClientRect();
          var dx = mx - (mr.left + mr.width / 2);
          var dy = my - (mr.top + mr.height / 2);
          if (Math.abs(dx) < mr.width && Math.abs(dy) < mr.height * 2.5) {
            M.tx = dx * M.k;
            M.ty = dy * M.k;
          } else { M.tx = 0; M.ty = 0; }
        }
        for (var s = 0; s < spots.length; s++) {
          var sr = spots[s].getBoundingClientRect();
          spots[s].style.setProperty('--sc-mx', clamp01((mx - sr.left) / (sr.width || 1)).toFixed(3));
          spots[s].style.setProperty('--sc-my', clamp01((my - sr.top) / (sr.height || 1)).toFixed(3));
        }
      });
    }

    /* Pointer springs: targets ease toward the pointer instead of tracking
       it directly. Touch never fires these; the init gate already checked
       for a fine pointer and no reduced motion. */
    function pointerTick() {
      scPointerFrame = requestAnimationFrame(pointerTick);
      if (scDead) return;
      for (var i = 0; i < tilts.length; i++) {
        var T = tilts[i];
        T.x += (T.tx - T.x) * 0.09;
        T.y += (T.ty - T.y) * 0.09;
        T.el.style.transform = 'perspective(1100px) rotateX(' + T.x.toFixed(2) + 'deg) rotateY(' + T.y.toFixed(2) + 'deg)';
      }
      for (var j = 0; j < magnets.length; j++) {
        var M = magnets[j];
        M.x += (M.tx - M.x) * 0.12;
        M.y += (M.ty - M.y) * 0.12;
        M.el.style.transform = 'translate3d(' + M.x.toFixed(2) + 'px, ' + M.y.toFixed(2) + 'px, 0)';
      }
    }

    /* Focus recentring: the browser default parks focus barely on screen,
       where the cue has not opened yet. Recentring is instant, because the
       page sets scroll-behavior smooth and a glide would carry focus away. */
    function initFocus() {
      on(document, 'focusin', function (e) {
        var el = e.target;
        if (!el || !el.closest) return;
        var cue = el.closest('[data-sc-cue]');
        if (!cue) return;
        if (parseFloat(getComputedStyle(cue).opacity || '1') > 0.85) return;
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      });
    }

    /* --- Layout ------------------------------------------------------------ */

    function layout() {
      vh = global.innerHeight || 0;
      vw = global.innerWidth || 0;
      var sy = global.scrollY || global.pageYOffset || 0;
      var i, a;
      for (i = 0; i < acts.length; i++) {
        a = acts[i];
        if (a.pinned) a.el.style.height = (a.span * 100) + 'vh';
      }
      for (i = 0; i < acts.length; i++) {
        a = acts[i];
        var rect = a.el.getBoundingClientRect();
        a.top = rect.top + sy;
        a.height = rect.height;
        if (a.pinned && a.stage && !a.warned && global.getComputedStyle) {
          if (global.getComputedStyle(a.stage).position !== 'sticky') {
            a.warned = true;
            console.warn('[smooth-scroll] act ' + (a.el.id || a.kind) + ' will not pin: stage is not sticky');
          }
        }
        for (var s = 0; s < a.seqs.length; s++) sizeSequence(a.seqs[s]);
      }
      for (i = 0; i < worlds.length; i++) {
        var W = worlds[i];
        var wrect = W.el.getBoundingClientRect();
        W.top = wrect.top + sy;
        if (W.spacer) W.spacer.style.height = Math.round((W.total + 1) * vh) + 'px';
      }
      needsLayout = false;
    }

    function onResize() {
      if (innerWidth === lastW && isMobile()) { vh = innerHeight; return; }
      lastW = innerWidth;
      needsLayout = true;
      read();
    }

    function onScroll() {
      if (readQueued) return;
      readQueued = true;
      requestAnimationFrame(function () {
        readQueued = false;
        read();
      });
    }

    /* --- Read: scroll position into progress -------------------------------- */

    function read() {
      if (scDead) return;
      if (needsLayout) layout();
      y = global.scrollY || global.pageYOffset || 0;
      var maxY = Math.max((document.body || document.documentElement).scrollHeight - vh, 0);

      for (var i = 0; i < acts.length; i++) {
        var a = acts[i];
        var travel = Math.max(a.height - vh, 1);
        var raw;
        if (a.pinned) raw = clamp01((y - a.top) / travel);
        else raw = clamp01((y + vh - a.top) / (a.height + vh));
        a.raw = raw;
        a.p = dwell(raw, a.dwell);
        a.el.style.setProperty('--sc-p', a.p.toFixed(4));

        /* Clip time is NOT cue time. Cues use p; the clip uses a second
           value, vp, mapped across the stage's entire on-screen life — one
           viewport before the pin starts, one after it ends — with both
           ends clamped to scroll that actually exists. */
        if (a.pinned && !a.clipTravel) {
          var startY = a.top - Math.min(vh, a.top);
          var endY = Math.min(a.top + a.height, maxY);
          var vraw = clamp01((y - startY) / Math.max(endY - startY, 1));
          a.vp = dwell(vraw, a.dwell);
        } else {
          a.vp = a.p;
        }
        if (a.clip) {
          a.clip.target = a.vp;
          var warm = (y > a.top - vh * 3) && (y < a.top + a.height + vh * 1.5);
          a.clip.live = warm;
          if (warm) loadClip(a.clip);
        }

        a.live = (y > a.top - vh * 1.25) && (y < a.top + a.height + vh * 1.25);
        if (!a.live) {
          /* Out-of-range acts park their cues once, so a "hold" cue cannot
             stay hit-testable over a later section. */
          if (!a.parked) {
            a.parked = true;
            for (var pq = 0; pq < a.cues.length; pq++) {
              a.cues[pq].el.style.opacity = '0';
              a.cues[pq].el.style.pointerEvents = 'none';
            }
          }
          continue;
        }
        a.parked = false;

        /* Pan: vertical scroll, lateral travel. The rail travels exactly
           its overflow, plus the configured extra as a multiplier. */
        if (a.kind === 'pan' && a.rail) {
          var over = a.rail.scrollWidth - vw;
          if (over > 0) {
            var extra = over * (a.railExtra || 0);
            a.rail.style.transform = reduce ? '' : 'translate3d(' + (-(over + extra) * a.p).toFixed(2) + 'px, 0, 0)';
          }
        }

        /* Cues: opacity and rise keyed to p, with a plateau in the middle
           so the line is at full strength for a stretch, not an instant. */
        for (var c = 0; c < a.cues.length; c++) {
          var q = a.cues[c];
          var vis;
          if (q.single) {
            vis = smooth((a.p - q.from) / 0.18);
          } else {
            var cspan = q.to - q.from;
            var inEnd = q.from + cspan * q.rIn;
            var outStart = q.to - cspan * q.rOut;
            if (a.p <= q.from) vis = 0;
            else if (a.p >= q.to) vis = 0;
            else if (a.p < inEnd) vis = smooth((a.p - q.from) / Math.max(cspan * q.rIn, 0.0001));
            else if (a.p > outStart) vis = 1 - smooth((a.p - outStart) / Math.max(cspan * q.rOut, 0.0001));
            else vis = 1;
          }
          if (q.units) {
            q.el.style.opacity = '1';
            var n = q.units.length;
            for (var u = 0; u < n; u++) {
              var uStart = (u / Math.max(n, 1)) * 0.62;
              var uv = smooth(clamp01((vis - uStart) / (1 - 0.62 + 0.001)));
              q.units[u].style.opacity = uv.toFixed(3);
              q.units[u].style.transform = reduce ? 'none' : 'translate3d(0, ' + ((1 - uv) * 100).toFixed(2) + '%, 0)';
            }
          } else {
            q.el.style.opacity = vis.toFixed(3);
            q.el.style.transform = reduce ? 'none' : 'translate3d(0, ' + ((1 - vis) * 2.4 * q.rise).toFixed(2) + 'vh, 0)';
          }
          var on = vis > 0.5;
          if (on !== q.state) {
            q.state = on;
            q.el.style.pointerEvents = on ? '' : 'none';
          }
        }

        /* Reveals: a clip-path wipe driven by p. */
        for (var r = 0; r < a.reveals.length; r++) {
          var rv = a.reveals[r];
          var t = smooth((a.p - rv.from) / (rv.to - rv.from));
          var clip;
          if (rv.kind === 'iris') clip = 'circle(' + (t * 78).toFixed(2) + '% at 50% 50%)';
          else if (rv.kind === 'up') clip = 'inset(' + ((1 - t) * 100).toFixed(2) + '% 0 0 0)';
          else if (rv.kind === 'down') clip = 'inset(0 0 ' + ((1 - t) * 100).toFixed(2) + '% 0)';
          else if (rv.kind === 'left') clip = 'inset(0 ' + ((1 - t) * 100).toFixed(2) + '% 0 0)';
          else clip = 'inset(0 0 0 ' + ((1 - t) * 100).toFixed(2) + '%)';
          rv.el.style.clipPath = reduce ? 'none' : clip;
        }

        /* Parallax: rate * (p - 0.5) * 100px. Negative rate recedes. */
        for (var x = 0; x < a.parallax.length; x++) {
          var pp = a.parallax[x];
          pp.el.style.transform = reduce ? 'none' : 'translate3d(0, ' + (pp.rate * (a.p - 0.5) * 100).toFixed(2) + 'px, 0)';
        }

        /* Counters inside an act are scrubbed by p. */
        for (var n = 0; n < a.counts.length; n++) {
          var cn = a.counts[n];
          var kt = smooth((a.p - cn.atFrom) / (cn.atTo - cn.atFrom));
          cn.el.textContent = formatNum(lerp(cn.from, cn.to, kt), cn.template);
        }

        /* Image sequences: frame index follows p; unchanged frames and
           incomplete frames are skipped. */
        for (var s = 0; s < a.seqs.length; s++) {
          var sq = a.seqs[s];
          var fi = Math.round(a.p * (sq.count - 1));
          if (fi === sq.drawn) continue;
          var fr = sq.frames[fi];
          if (!fr || !fr.complete) continue;
          drawCover(sq.el, fr);
          sq.drawn = fi;
        }
      }

      /* Progress bar: a single element scaling with whole-page scroll. */
      if (progressEl) {
        progressEl.style.transform = 'scaleX(' + clamp01(y / Math.max((document.body || document.documentElement).scrollHeight - vh, 1)).toFixed(4) + ')';
      }

      /* Drift: the page ground interpolates toward the first act that is
         part-way through; an act fully past sets its colour outright. */
      for (var d = 0; d < drifts.length; d++) {
        var D = drifts[d];
        if (D.act.raw > 0 && D.act.raw < 1) {
          var driftT = smooth(D.act.raw / 0.35);
          var driftB = drifts[d - 1] || D;
          docEl.style.setProperty('--sc-canvas', mixColor(driftB.color, D.color, driftT));
          break;
        }
        if (D.act.raw >= 1) {
          docEl.style.setProperty('--sc-canvas', 'rgb(' + D.color[0] + ', ' + D.color[1] + ', ' + D.color[2] + ')');
        }
      }

      for (var w = 0; w < worlds.length; w++) readWorld(worlds[w]);
    }

    /* --- Worldflight ------------------------------------------------------- */

    function readWorld(W) {
      if (!W.segs.length) return;
      var S = W.seam;
      var t = clamp((y - W.top) / vh, 0, W.total);
      var pr = W.total > 0 ? t / W.total : 0;
      /* Current leg: the last segment whose crossfade has begun. */
      var k = 0;
      for (var i = 0; i < W.segs.length; i++) {
        if (t >= W.segs[i].c0 - S / 2) k = i;
      }
      var cur = W.segs[k];
      cur.local = clamp01((t - cur.c0) / cur.w);
      W.el.style.setProperty('--sc-seg', String(k));
      docEl.style.setProperty('--sc-seg', String(k));
      W.el.style.setProperty('--sc-segp', cur.local.toFixed(4));
      docEl.style.setProperty('--sc-segp', cur.local.toFixed(4));

      /* The crossfade is one-sided: the incoming leg fades UP over the
         outgoing one, which holds at full strength underneath until it is
         completely covered. Fading both sides would put the page ground
         through the middle of the seam and read as a flash. */
      for (var i = 0; i < W.segs.length; i++) {
        var s = W.segs[i];
        var op;
        if (i === k) op = i === 0 ? 1 : smooth((t - (s.c0 - S / 2)) / S);
        else if (i > k) op = 0;
        else op = t < s.c1 + S / 2 ? 1 : 0;
        s.op = op;
        s.el.style.opacity = op.toFixed(3);
        s.el.style.visibility = op === 0 ? 'hidden' : '';
        s.el.style.zIndex = i === k ? '120' : String(100 + Math.round(op * 10));
        var local = clamp01((t - s.c0) / s.w);
        s.local = local;
        if (s.clip) {
          s.clip.target = lingerEase(local, s.linger);
          var inReach = t >= s.c0 - 1.6 && t <= s.c1 + 1.6;
          s.clip.live = inReach;
          if (inReach) loadClip(s.clip);
        }
        /* Until a real frame has painted, the poster carries the move with
           a slow push-in. Posters are never unmounted. */
        if (s.poster) {
          s.poster.style.transform = reduce ? '' : 'scale(' + (1.03 + local * 0.14).toFixed(4) + ')';
        }
      }

      /* Copy windows run on fractions of the WHOLE track, with the same
         plateau ramp as cues. The only transform is a drift capped at
         4 vh across the window. */
      for (var q = 0; q < W.copies.length; q++) {
        var cp = W.copies[q];
        var cspan = cp.to - cp.from;
        var inEnd = cp.from + cspan * cp.rIn;
        var outStart = cp.to - cspan * cp.rOut;
        var wp;
        if (pr <= cp.from) wp = 0;
        else if (pr >= cp.to) wp = 0;
        else if (pr < inEnd) wp = smooth((pr - cp.from) / Math.max(cspan * cp.rIn, 0.0001));
        else if (pr > outStart) wp = 1 - smooth((pr - outStart) / Math.max(cspan * cp.rOut, 0.0001));
        else wp = 1;
        cp.el.style.opacity = wp.toFixed(3);
        cp.el.style.transform = reduce ? 'none' : 'translate3d(0, ' + ((0.5 - wp) * 4).toFixed(2) + 'vh, 0)';
        var on = wp > 0.5;
        if (on !== cp.state) {
          cp.state = on;
          cp.el.style.pointerEvents = on ? '' : 'none';
        }
      }

      if (k !== W.k) {
        W.k = k;
        W.el.dispatchEvent(new CustomEvent('sc:waypoint', {
          bubbles: true,
          detail: { index: k, count: W.segs.length, label: cur.label, el: cur.el, progress: pr }
        }));
      }
    }

    /* --- Mount sequence ---------------------------------------------------- */

    collectActs();
    collectWorlds();
    registerStandaloneCounts();
    initFlowReveals();
    initPointer();
    initFocus();

    on(global, 'scroll', onScroll, { passive: true });
    on(global, 'resize', onResize);
    on(document, 'touchstart', prime);
    on(document, 'touchend', prime);
    on(document, 'pointerdown', prime);
    on(document, 'click', prime);
    on(global, 'scroll', prime);

    docEl.classList.add('sc-ready');
    layout();
    splitKinetics();
    read();
    scTickFrame = requestAnimationFrame(tick);
    scPointerFrame = requestAnimationFrame(pointerTick);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (scDead) return;
        for (var i = 0; i < acts.length; i++) {
          for (var c = 0; c < acts[i].cues.length; c++) {
            var q = acts[i].cues[c];
            if (q.kinetic === 'lines' && q.splitDone) q.splitDone = false;
          }
        }
        splitKinetics();
        needsLayout = true;
        read();
      });
    }

    var api = {
      layout: layout,
      read: read,
      acts: acts,
      worlds: worlds,
      clips: playheads,
      lerp: LERP,
      destroy: null
    };

    /* Teardown: idempotent. Removes exactly the listeners this mount
       registered, cancels both rAF loops, disconnects both observers,
       pauses clips and revokes blob URLs, splices the instance out, and
       drops sc-ready only when the last instance is gone. A page that
       never calls destroy() behaves as before. */
    api.destroy = function () {
      if (scDead) return;
      scDead = true;
      cancelAnimationFrame(scTickFrame);
      cancelAnimationFrame(scPointerFrame);
      if (io) io.disconnect();
      if (cio) cio.disconnect();
      for (var i = 0; i < scListeners.length; i++) {
        var L = scListeners[i];
        L[0].removeEventListener(L[1], L[2], L[3]);
      }
      for (var p = 0; p < playheads.length; p++) {
        var V = playheads[p];
        if (V.el) {
          V.el.pause();
          if (V.objectURL) {
            V.el.removeAttribute('src'); V.el.load();
            URL.revokeObjectURL(V.objectURL);
            V.objectURL = null;
          }
        }
      }
      var at = global.ScrollCraft.instances.indexOf(api);
      if (at >= 0) global.ScrollCraft.instances.splice(at, 1);
      if (!global.ScrollCraft.instances.length) document.documentElement.classList.remove('sc-ready');
    };

    global.ScrollCraft.instances.push(api);
    return api;
  }

  global.ScrollCraft = { mount: mount, reduce: reduce, instances: [] };
})(window);
