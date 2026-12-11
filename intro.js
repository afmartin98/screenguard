// ScreenGuard home: Gardi's typed introduction on the first visit (html.intro-on, set in the page head before the first paint).
// Four short lines type out on a dark screen with a typewriter caret; on the last one the dark gives way to the hero
// scene and Gardi walks in (motion.js waits for window.__sgIntroGate instead of starting his arrival at once).
// Any click, tap, key or scroll attempt, or the Skip button, ends it straight into the normal page.
// Typing: words come in small bursts of one strike per one to three letters, with short pauses between words, a longer
// one before a long word and a breath at each line's end, so the ear hears a calm typist (never more than about 9 strikes
// a second). Sound: a mechanical typewriter synthesised with Web Audio (no file); every strike is played at the moment
// its letters appear. Browsers keep audio off until the visitor has touched the page, so it only plays once the Sound
// button is pressed (or if the browser already allows audio); the choice is remembered. On an iPhone the ring/silent
// switch still mutes it, on purpose. Blocked audio or storage is never an error.
(() => {
  const root = document.documentElement;
  const box = document.getElementById('sg-intro');
  if (!root.classList.contains('intro-on') || !box) { if (box) box.remove(); return; }
  window.__sgIntro = true;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  store('sg-intro-seen', '1');

  let openGate; window.__sgIntroGate = new Promise(r => { openGate = r; });
  const lines = [...box.querySelectorAll('.intro-lines p')];
  const skipBtn = box.querySelector('.intro-skip'), soundBtn = box.querySelector('.intro-sound');
  const timers = new Set();
  const wait = ms => new Promise(r => { const t = setTimeout(() => { timers.delete(t); r(); }, ms); timers.add(t); });
  let done = false;

  // ---- each line: typed part, caret, rest (the rest is laid out but invisible, so words never jump at a wrap)
  const caret = document.createElement('span'); caret.className = 'intro-caret';
  const parts = lines.map(p => {
    const text = p.textContent; p.textContent = '';
    const typed = document.createElement('span'), rest = document.createElement('span');
    rest.className = 'intro-rest'; rest.textContent = text;
    p.append(typed, rest);
    return { p, text, typed, rest };
  });

  // ---- sound
  // The Sound tap itself (synchronously, nothing awaited before it) creates or resumes the context and plays a
  // one-sample buffer, which is what unlocks audio on iOS. The button shows "on" only while the context really runs;
  // a remembered "on" from an earlier visit still needs that tap where the browser asks for one.
  let ctx = null, soundOn = false, noise = null;
  const canRun = () => {
    try {
      if (navigator.getAutoplayPolicy) return navigator.getAutoplayPolicy('audiocontext') === 'allowed';
      return !!(navigator.userActivation && navigator.userActivation.hasBeenActive);
    } catch (e) { return false; }
  };
  const running = () => !!ctx && ctx.state === 'running';
  const show = () => soundBtn.setAttribute('aria-pressed', soundOn && running() ? 'true' : 'false');
  const wake = () => { try { const r = ctx && ctx.state !== 'closed' && ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) {} };
  const makeCtx = () => {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC();
      noise = makeNoise(ctx);
      ctx.onstatechange = () => { show(); if (soundOn && !running() && !document.hidden) wake(); };
    } catch (e) { ctx = null; }
    return ctx;
  };
  const unlock = () => {                              // only ever called inside the visitor's tap on Sound
    if (!makeCtx()) return;
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } catch (e) {}
    wake();
  };
  const setSound = on => {
    soundOn = on;
    store('sg-intro-sound', on ? 'on' : 'off');
    if (on) unlock();
    show();
  };

  // A typewriter, built per strike from short layers: the type-bar snap (band-passed noise around 3 kHz), a woody
  // resonance (about 1 kHz), a soft low thock and, a few ms later, the platen's dull knock. Four "keys" with their own
  // tunings, and per strike a little random pitch, level and brightness. Space bar: a lower, softer thump. Line end: a
  // small bell; a new line: the carriage sliding back with its ratchet and a soft stop. Everything runs through a bus
  // with a gentle low-pass (warmth), a hint of room and a soft compressor (no clipping).
  function makeNoise(ac) {
    const buf = ac.createBuffer(1, Math.round(ac.sampleRate * 0.5), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  const buses = new WeakMap();
  function bus(ac) {
    let b = buses.get(ac); if (b) return b;
    b = ac.createGain(); b.gain.value = 0.65;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 80;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.5;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.002; comp.release.value = 0.1;
    const room = ac.createConvolver(), ir = ac.createBuffer(2, Math.round(ac.sampleRate * 0.35), ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { y += 0.35 * ((Math.random() * 2 - 1) - y); d[i] = y * Math.exp(-i / (ac.sampleRate * 0.06)); } }
    room.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.14;
    b.connect(hp).connect(lp).connect(comp).connect(ac.destination);
    lp.connect(room).connect(wet).connect(comp);
    buses.set(ac, b); return b;
  }
  const KEYS = [[3200, 1050, 210], [3650, 1180, 235], [2900, 960, 190], [3400, 1260, 250]];   // snap, wood, thock (Hz)
  function strike(ac, t, kind, nz, rnd = Math.random) {
    const out = ac.createGain(); out.connect(bus(ac));
    const lvl = 0.85 + rnd() * 0.3, br = 0.88 + rnd() * 0.24, pt = 0.94 + rnd() * 0.12;
    const env = (at, peak, atk, dec) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + atk); g.gain.exponentialRampToValueAtTime(0.0001, at + atk + dec); g.connect(out); return g; };
    const hiss = (at, type, f, q, peak, atk, dec) => {
      const s = ac.createBufferSource(); s.buffer = nz; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      s.connect(fl).connect(env(at, peak, atk, dec)); s.start(at, rnd() * 0.3); s.stop(at + atk + dec + 0.02); return fl;
    };
    const tone = (at, type, f0, f1, peak, atk, dec) => {
      const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + atk + dec);
      o.connect(env(at, peak, atk, dec)); o.start(at); o.stop(at + atk + dec + 0.02);
    };
    if (kind === 'key' || kind === 'end') {
      const k = KEYS[Math.floor(rnd() * KEYS.length)];
      hiss(t, 'bandpass', k[0] * br, 1.1, 0.42 * lvl, 0.0008, 0.018);          // type-bar snap
      hiss(t, 'highpass', 5200 * br, 0.7, 0.07 * lvl, 0.0006, 0.006);          // its edge
      hiss(t, 'bandpass', k[1] * pt, 6, 0.34 * lvl, 0.001, 0.035);             // wood / metal resonance
      tone(t, 'sine', k[2] * pt, k[2] * pt * 0.7, 0.11 * lvl, 0.002, 0.05);    // body thock
      hiss(t + 0.007 + rnd() * 0.004, 'lowpass', 380, 0.7, 0.1 * lvl, 0.002, 0.03);   // platen
    }
    if (kind === 'space') {
      tone(t, 'sine', 125 * pt, 85, 0.13 * lvl, 0.003, 0.07);
      hiss(t, 'bandpass', 540 * br, 1.5, 0.16 * lvl, 0.002, 0.045);
      hiss(t, 'bandpass', 1900 * br, 1.2, 0.07 * lvl, 0.001, 0.012);
    }
    if (kind === 'end') {                                                        // the margin bell, quietly
      const f = 2093 * (1 + (rnd() - 0.5) * 0.006), at = t + 0.06;
      tone(at, 'sine', f, f, 0.045, 0.002, 1.1); tone(at, 'sine', f * 2, f * 2, 0.01, 0.002, 0.45); tone(at, 'sine', f * 2.76, f * 2.76, 0.006, 0.002, 0.3);
    }
    if (kind === 'return') {                                                     // carriage return: slide, ratchet, stop
      const fl = hiss(t, 'bandpass', 900, 2.5, 0.05, 0.05, 0.3); fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(2200, t + 0.3);
      for (let i = 0, at = t + 0.03; i < 8; i++, at += 0.032 + rnd() * 0.006) hiss(at, 'bandpass', 3000 * br, 3, 0.04, 0.0006, 0.006);
      const st = t + 0.34;
      tone(st, 'sine', 160, 110, 0.09, 0.002, 0.06); hiss(st, 'lowpass', 420, 0.7, 0.08, 0.002, 0.04); hiss(st, 'bandpass', 1500, 3, 0.05, 0.001, 0.02);
    }
  }
  const click = kind => {
    if (!soundOn || !ctx || !kind) return;
    if (!running()) { wake(); return; }                 // interrupted (a call, another app) or suspended: try again, skip this one
    try { strike(ctx, ctx.currentTime + 0.005, kind, noise); } catch (e) {}
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && soundOn) wake(); });
  const pref = store('sg-intro-sound');
  if (pref === 'on' && canRun() && makeCtx()) { soundOn = true; wake(); }   // remembered, and the browser lets it play without a tap
  show();
  soundBtn.addEventListener('click', e => { e.stopPropagation(); setSound(!soundOn); });

  // ---- the typing schedule: one event per strike, { t ms from the start, li line, upto letters shown, kind sound }
  function plan(texts, rnd) {
    const ev = []; let t = 0;
    texts.forEach((text, li) => {
      if (li) { t += 170 + rnd() * 50; ev.push({ t, li, upto: 0, kind: 'return' }); t += 270 + rnd() * 60; }
      else { ev.push({ t, li, upto: 0, kind: null }); t += 260; }
      const words = text.match(/\S+\s*/g) || []; let pos = 0;
      words.forEach((w, wi) => {
        const core = w.trimEnd(), sp = w.length - core.length;
        const long = !!words[wi + 1] && words[wi + 1].replace(/[^\p{L}]/gu, '').length >= 7;
        let i = 0;
        if (wi && rnd() < 0.07) t += 80;                 // the odd hesitation
        while (i < core.length) {
          const left = core.length - i, n = left <= 3 ? left : left === 4 ? 2 : rnd() < 0.7 ? 3 : 2;
          i += n; pos += n;
          const last = i >= core.length;
          if (last && sp && !long) pos += sp;            // the space comes with the word's last strike
          ev.push({ t, li, upto: pos, kind: 'key' });
          t += 86 + rnd() * 28;
          if (last && sp) t += /[,;:]$/.test(core) ? 160 : 20 + rnd() * 40;
        }
        if (sp && long) { t += 50 + rnd() * 30; pos += sp; ev.push({ t, li, upto: pos, kind: 'space' }); t += 120 + rnd() * 50; }   // a breath before a long word
      });
      ev[ev.length - 1].kind = 'end';
    });
    return ev;
  }
  const seeded = a => () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  window.__sgIntroSound = { plan, strike, makeNoise, seeded, texts: parts.map(x => x.text), state: () => (ctx ? ctx.state : 'none'), on: () => soundOn };

  // ---- end. The gate (motion.js waits for it) opens with how the hero should come in:
  //   'handover'  the live Gardi is ready (loaded, compiled, one frame drawn): the first three lines fade, the last one
  //               lingers a moment, the dark lifts while he is already walking in from beyond the left edge;
  //   'fallback'  he was not ready in time: the same lift, onto the scene with him standing at his post;
  //   'skip'      quick fade straight to the settled page.
  // A skip (click, key, scroll, button) after the gate has opened, while he is still on his way, is passed on as the
  // 'sg-skip' event; motion.js answers with 'sg-settled' once the page has reached its final state.
  const finish = how => {
    if (done) return; done = true;
    timers.forEach(clearTimeout); timers.clear();
    box.classList.remove('intro-hold');
    box.classList.add('out', how === 'skip' ? 'intro-skip' : 'intro-handover');
    if (how === 'skip') off();
    // he sets off once the last line has begun to go (at a narrow width his path crosses it)
    if (how === 'skip') openGate(how); else setTimeout(() => openGate(how), 350);
    setTimeout(() => { root.classList.remove('intro-on'); box.remove(); }, how === 'skip' ? 400 : 2300);
  };
  const skip = () => {
    if (!done) { finish('skip'); return; }
    off();
    if (box.isConnected) box.classList.add('intro-skip');   // a lift still under way finishes quickly
    document.dispatchEvent(new Event('sg-skip'));
  };
  const onKey = e => { if (e.key === 'Tab' || e.key === 'Shift' || e.target === soundBtn && (e.key === 'Enter' || e.key === ' ')) return; skip(); };
  const onPointer = e => { if (soundBtn.contains(e.target)) return; skip(); };
  const evs = [['pointerdown', onPointer], ['keydown', onKey], ['wheel', skip], ['touchmove', skip]];
  let listening = true;
  const off = () => { if (!listening) return; listening = false; evs.forEach(([n, f]) => removeEventListener(n, f, { capture: true })); };
  evs.forEach(([n, f]) => addEventListener(n, f, { capture: true, passive: true }));
  document.addEventListener('sg-settled', off);
  skipBtn.addEventListener('click', skip);
  setTimeout(() => finish('skip'), 16000);           // never longer than this, whatever happens
  setTimeout(off, 24000);

  // the live hero Gardi: resolves true once he is ready to be seen, false if he cannot come (no WebGL, failed load)
  const heroReady = () => { const h = window.GardiMeet && window.GardiMeet.hero; return h ? h.ready : Promise.resolve(false); };
  const HOLD = 2600;                                 // ms the last line may wait (caret blinking) for a late Gardi

  // ---- typing: the schedule above, played against the clock (so timer jitter never accumulates)
  const run = async () => {
    await wait(300);
    const ev = plan(parts.map(x => x.text), seeded((Math.random() * 4294967296) >>> 0));
    const t0 = performance.now(); let cur = -1;
    for (const e of ev) {
      const d = e.t - (performance.now() - t0); if (d > 0) await wait(d);
      if (done) return;
      const { text, typed, rest, p } = parts[e.li];
      if (e.li !== cur) {
        if (cur >= 0) { parts[cur].typed.textContent = parts[cur].text; parts[cur].rest.textContent = ''; }
        p.classList.add('on'); rest.before(caret); cur = e.li;
      }
      // the caret is the next character, kept invisible, with the typewriter's underscore under it: it sits exactly
      // where the next letter lands, also at a line wrap (an empty marker could drift to the wrong line)
      typed.textContent = text.slice(0, e.upto); caret.textContent = text.charAt(e.upto); rest.textContent = text.slice(e.upto + 1);
      click(e.kind);
    }
    if (done) return;
    let ok = null;
    heroReady().then(v => { ok = v; });
    await wait(320);
    if (ok === null) {
      box.classList.add('intro-hold');
      for (let t = 0; ok === null && t < HOLD && !done; t += 50) await wait(50);
    }
    if (done) return;
    finish(ok ? 'handover' : 'fallback');
  };
  run();
})();
