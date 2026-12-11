// ScreenGuard landing page: motion. Loaded after landing.js; the page reads fine without it.
// Hero arrival (p1, with the live 3D Gardi from gardi-meet.js), headlines that write themselves (p2), the medal row,
// dusk that follows the scroll (p5), the queue at the gate and lantern and tilt (p9).
// The classes p1, p2, p5, p6 on <html> are set by an inline script in the page head, and only when the
// visitor has not asked for reduced motion. Under reduced motion every effect below shows a still or its final state.
(() => {
  window.__sgMotion = true;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const has = n => root.classList.contains('p' + n);
  const near = (els, onNear, onFar, margin = '300px 0px') => {
    if (!('IntersectionObserver' in window)) { els.forEach(e => onNear(e)); return; }
    const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? onNear : (onFar || (() => {})))(e.target)), { rootMargin: margin });
    els.forEach(e => io.observe(e));
  };

  // ───────── 1 Hero arrival ─────────
  // The live 3D Gardi (gardi-meet.js) walks in from beyond the left edge, turns to the front and salutes; then the
  // headline writes itself and the lede, the App Store badge and the note rise together (the nav's download button
  // fades in with them). Nothing that asks for the download shows before he has arrived.
  // If the 3D is not ready in time (slow line, no WebGL), the 3D still fades in where he stands and the live one
  // cross-fades in on the same spot later. First visit: the typed intro (intro.js) hands over through
  // window.__sgIntroGate. A skip ('sg-skip' from intro.js) lands on the final state at once (quick fades only).
  const initHero = () => {
    const g = $('#hero-gardi'), ctl = window.GardiMeet && window.GardiMeet.hero;
    if (!has(1) || !g) return;
    const WAIT = 3000;        // ms the scene waits for the live Gardi (no intro)
    const COPY_DELAY = 400;   // ms after he turns to the front until the headline writes itself (his hand is then at his hat)
    let skipped = false, shown = false;
    const settled = ms => setTimeout(() => document.dispatchEvent(new Event('sg-settled')), ms);
    const showCopy = quick => {
      if (shown) return; shown = true;
      root.classList.toggle('p1-quick', !!quick);
      root.classList.add('p1-show');
      const h = $('.hero h1[data-w]'); if (h) h.classList.add('go');
      settled(quick ? 500 : 1800);
    };
    const toFinal = () => {                          // skip: the settled page, at once
      if (skipped) return; skipped = true;
      root.classList.remove('p1-pre', 'p1-hide');
      if (ctl) ctl.finish(); else g.classList.add('fade-in');
      if (shown) settled(0); else showCopy(true);
    };
    document.addEventListener('sg-skip', toFinal);
    const play = async () => {
      root.classList.add('p1-pre', 'p1-hide');
      root.classList.remove('p1-show');
      if (window.__sgIntroGate) {
        const how = await window.__sgIntroGate;
        if (how === 'skip') { toFinal(); return; }
        if (skipped) return;
        root.classList.remove('p1-pre', 'p1-hide');   // lamps come on as the dark lifts
        if (how === 'handover' && ctl) {
          await ctl.arrive();                         // he is ready: intro.js waited for it
          if (!skipped) setTimeout(() => { if (!skipped) showCopy(); }, COPY_DELAY);
        } else {                                      // late or no 3D: the lift reveals him standing at his post
          if (ctl) ctl.settle();
          setTimeout(() => { if (!skipped) showCopy(); }, 1300);
        }
        return;
      }
      const ok = ctl ? await Promise.race([ctl.ready, sleep(WAIT).then(() => false)]) : false;
      await sleep(150);
      root.classList.remove('p1-pre');                // lamps come on (0.6 s); he starts beyond the edge and is in view after about half a second
      if (ok) {
        root.classList.remove('p1-hide');
        await ctl.arrive();
        setTimeout(() => showCopy(), COPY_DELAY);
      } else {
        g.classList.add('fade-in');
        root.classList.remove('p1-hide');
        if (ctl) ctl.settle();
        setTimeout(() => showCopy(), 400);
      }
    };
    play();
  };

  // ───────── 2 Headlines write themselves ─────────
  const initWrite = () => {
    if (!has(2) || !('IntersectionObserver' in window)) return;
    const heads = $$('h2:not(.group-h)');
    const lead = $('.hero h1, .subhead h1');
    if (lead) heads.unshift(lead);
    const heroH1 = has(1) ? $('.hero h1') : null;   // with the hero arrival, initHero says when it writes
    const wrap = h => {
      h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());   // \s also covers &nbsp;
      let n = 0;
      for (const node of [...h.childNodes]) {
        if (node.nodeType !== 3) continue;
        const frag = document.createDocumentFragment();
        for (const tok of node.textContent.split(/([ \t\n\r]+)/)) {
          if (!tok) continue;
          if (/^[ \t\n\r]+$/.test(tok)) { frag.append(' '); continue; }
          const w = document.createElement('span');
          w.className = 'w';
          w.setAttribute('aria-hidden', 'true');
          for (const c of tok) {                      // keeps &nbsp; inside the word
            const s = document.createElement('span');
            s.className = 'ch';
            s.style.setProperty('--i', n++);
            s.textContent = c;
            w.append(s);
          }
          frag.append(w);
        }
        node.replaceWith(frag);
      }
      h.style.setProperty('--step', Math.min(28, 1200 / Math.max(n, 1)) + 'ms');
      h.dataset.w = '';
    };
    const todo = heads.filter(Boolean);
    todo.forEach(wrap);
    // Writes when a good part of the headline is on screen (also after a reload half way down the page).
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) e.target.classList.add('go');
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.35 });
    // Blank again only when it left through the bottom of the screen (the visitor scrolled back up
    // past it): on the way down it then writes anew and draws the eye. Left through the top, it
    // stays written, so scrolling back up to re-read never makes anyone wait for the letters.
    const out = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) e.target.classList.remove('go');
    }), { rootMargin: '40px 0px 40px 0px', threshold: 0 });
    todo.forEach(h => { if (h !== heroH1) { io.observe(h); out.observe(h); } });
    if (heroH1 && root.classList.contains('p1-show')) heroH1.classList.add('go');
  };

  // (3 Gardi per section: 3D stills in the HTML, no script.)

  // ───────── 4 Medal row ─────────
  const initMedals = () => {
    const row = $('#medal-row');
    if (!row) return;
    if (reduce || !('IntersectionObserver' in window)) { row.classList.add('in'); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      row.classList.add('in');
      io.disconnect();
    }), { threshold: 0.35 });
    io.observe(row);
  };

  // ───────── 5 Dusk follows the scroll ─────────
  let duskTick = false;
  const duskUpdate = () => {
    duskTick = false;
    if (!has(5)) return;
    const max = root.scrollHeight - innerHeight;
    root.style.setProperty('--dusk', (max > 0 ? clamp(scrollY / max) : 0).toFixed(3));
  };
  const initDusk = () => {
    if (reduce) return;
    const kick = () => { if (!duskTick) { duskTick = true; requestAnimationFrame(duskUpdate); } };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    duskUpdate();
  };

  // (6 Startle on tap: the live 3D Gardi in the final section wakes up himself, gardi-meet.js; p6 only shows the hint.)

  // ───────── 8 The queue at the gate (CSS only; JS pauses it off screen) ─────────
  const initQueue = () => {
    const stage = $('.gate-stage');
    if (!stage) return;
    near([stage], el => el.classList.add('live'), el => el.classList.remove('live'), '80px 0px');
  };

  // ───────── 9 Lantern and tilt (pointer devices only) ─────────
  const initLight = () => {
    if (reduce || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    root.classList.add('p9t');
    const MAX = 6, LAG = 0.14;                         // degrees, easing per frame
    const items = [];
    let running = false;
    const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    const frame = () => {
      let busy = false;
      for (const it of items) {
        const dx = it.tx - it.x, dy = it.ty - it.y;
        it.x += dx * LAG; it.y += dy * LAG;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) busy = true;
        if (it.lamp) it.el.style.transform = 'translate3d(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px,0)';
        else { it.el.style.setProperty('--tx', it.y.toFixed(2) + 'deg'); it.el.style.setProperty('--ty', it.x.toFixed(2) + 'deg'); }
      }
      if (busy) requestAnimationFrame(frame); else running = false;
    };
    // lantern: one soft light per hero / dusk section
    $$('#hero, .dusk').forEach(sec => {
      const el = document.createElement('div');
      el.className = 'lantern';
      el.setAttribute('aria-hidden', 'true');
      const before = $('.hero-inner', sec);
      if (before) sec.insertBefore(el, before); else sec.prepend(el);
      const it = { el, lamp: true, x: 0, y: 0, tx: 0, ty: 0, seen: false };
      items.push(it);
      const to = e => {
        const r = sec.getBoundingClientRect();
        it.tx = e.clientX - r.left; it.ty = e.clientY - r.top;
        if (!it.seen) { it.seen = true; it.x = it.tx; it.y = it.ty; }
        el.classList.add('on'); kick();
      };
      sec.addEventListener('pointerenter', to);
      sec.addEventListener('pointermove', to);
      sec.addEventListener('pointerleave', () => { el.classList.remove('on'); it.seen = false; });
    });
    // tilt: every phone mock-up
    $$('figure.phone').forEach(el => {
      const it = { el, lamp: false, x: 0, y: 0, tx: 0, ty: 0 };   // x = rotateY deg, y = rotateX deg
      items.push(it);
      const to = e => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        it.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1) * MAX;
        it.ty = -clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1) * MAX;
        kick();
      };
      el.addEventListener('pointermove', to);
      el.addEventListener('pointerenter', to);
      el.addEventListener('pointerleave', () => { it.tx = 0; it.ty = 0; kick(); });
    });
  };

  // Each effect stands alone: one that fails on some browser must not take the others with it.
  for (const init of [initHero, initWrite, initMedals, initDusk, initQueue, initLight]) {
    try { init(); } catch (e) { console.error(e); }
  }
})();
