// The live 3D Gardi: every .meet-stage on the page (hero, final section, support, 404).
// This file is small and loads with the page. The heavy part (three.js + Gardi code, assets/gardi3d.js, and the model,
// assets/gardi.glb) is fetched once and shared: for the hero soon after the first paint, for the other stages only when
// they come within about one viewport of the screen. Until then, under reduced motion in the hero, and without WebGL,
// the 3D still (poster) stays. Each live Gardi renders only while its stage is on screen.
// The seven eggs are one collection (localStorage 'gardi-found'), whichever Gardi they were found on; the list and the
// medal live in the final section (#get). All visible texts come from the page (language files via the template).
// Day and night: a stage marked data-asleep starts dozing only at night (22:00 to 06:00 by the visitor's clock); by day he
// stands awake at his post and nods off only once left alone for a while (the 'doze' egg). The page head sets
// html.gardi-night before the first paint, so the matching still (awake or asleep) and the "Psst" hint show from the start.
// Test URL: ?gardi-hour=23 (or any hour 0..23).
(() => {
  const stages = [...document.querySelectorAll('.meet-stage')].filter(s => s.querySelector('.meet-canvas'));
  if (!stages.length) return;
  const here = document.currentScript && document.currentScript.src;
  const Q = new URLSearchParams(location.search);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('reduced');
  const KEY = 'gardi-found';
  const panelRoot = document.getElementById('get');
  const eggItems = panelRoot ? [...panelRoot.querySelectorAll('li[data-egg]')] : [];
  const IDS = eggItems.length ? eggItems.map(li => li.dataset.egg) : ['salute', 'hat', 'dizzy', 'watch', 'doze', 'night', 'jump'];
  const TOTAL = IDS.length;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const hour = (h => (h && !isNaN(+h) ? +h : new Date().getHours()))(Q.get('gardi-hour') || Q.get('hour'));
  const night = hour >= 22 || hour < 6;
  document.documentElement.classList.toggle('gardi-night', night);

  // ---- found eggs (localStorage, never fatal). Test URL: ?gardi=all shows the all-found state, ?gardi=fresh ignores storage; neither writes.
  const test = Q.get('gardi');
  const found = new Set();
  if (test === 'all') IDS.forEach(id => found.add(id));
  else if (test !== 'fresh') { try { JSON.parse(localStorage.getItem(KEY) || '[]').filter(x => IDS.includes(x)).forEach(id => found.add(id)); } catch (e) {} }

  const $ = id => document.getElementById(id);
  const count = $('meet-count'), medal = $('meet-medal');
  function paint() {
    eggItems.forEach(li => {
      const on = found.has(li.dataset.egg);
      li.classList.toggle('found', on);
      li.firstElementChild.textContent = on ? '✓' : '';
    });
    if (count) count.textContent = found.size + ' / ' + TOTAL;
    if (medal) medal.hidden = found.size < TOTAL;
  }
  paint();

  const toastText = (panelRoot && panelRoot.dataset.toast) || '';
  const onFoundIn = toast => id => {
    found.add(id);
    if (!test) { try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch (e) {} }
    paint();
    const li = eggItems.find(x => x.dataset.egg === id);
    if (toast && li && toastText) {
      toast.textContent = toastText.replace('{name}', li.querySelector('b').textContent).replace('{n}', found.size).replace('{total}', TOTAL);
      placeToast(toast);
      toast.classList.add('on');
      clearTimeout(toast._t); toast._t = setTimeout(() => toast.classList.remove('on'), 2600);
    }
  };

  // the toast is centred over its stage, but shifted to stay fully inside the viewport and the section; where it would
  // cover the stage's data-avoid elements (the hero's headline and buttons) it moves down towards his feet to the first free spot
  function placeToast(toast) {
    toast.style.setProperty('--dx', '0px'); toast.style.setProperty('--dy', '0px');
    const stage = toast.parentElement, r = toast.getBoundingClientRect(), st = stage.getBoundingClientRect();
    const sec = (toast.closest('section, main') || document.body).getBoundingClientRect(), W = document.documentElement.clientWidth, M = 8;
    const L = Math.max(M, sec.left + M), R = Math.min(W - M, sec.right - M);
    const left = st.left + st.width / 2 - r.width / 2;
    const x = Math.min(Math.max(left, L), Math.max(L, R - r.width));
    const obst = stage.dataset.avoid ? [...document.querySelectorAll(stage.dataset.avoid)].map(e => e.getBoundingClientRect()).filter(q => q.width) : [];
    const hit = top => obst.reduce((a, q) => a + Math.max(0, Math.min(x + r.width, q.right) - Math.max(x, q.left)) * Math.max(0, Math.min(top + r.height, q.bottom) - Math.max(top, q.top)), 0);
    const top0 = st.top + toast.offsetTop, top1 = Math.min(st.bottom - r.height * 0.5, sec.bottom - M - r.height);   // (from the layout, not the rect: the toast may be mid-animation)
    let top = top0;
    if (hit(top0)) {                                   // walk down from his hat to his feet for the first free spot
      const steps = 10, cand = Array.from({ length: steps + 1 }, (_, k) => top0 + (top1 - top0) * k / steps);
      top = cand.find(t => !hit(t)) ?? cand.reduce((a, t) => (hit(t) < hit(a) ? t : a), top0);
    }
    const dy = top - top0;
    toast.style.setProperty('--dx', Math.round(x - left) + 'px'); toast.style.setProperty('--dy', Math.round(dy) + 'px');
  }

  // what he says: the egg list (index pages), else the stage's own data-say-* (support, 404), else the final section's
  const sayFor = stage => {
    const say = {};
    ['salute', 'hat', 'dizzy', 'watch', 'jump', 'startle', 'night'].forEach(id => {
      const li = eggItems.find(x => x.dataset.egg === id), k = 'say' + cap(id);
      say[id] = (li && li.dataset.say) || stage.dataset[k] || (panelRoot && panelRoot.dataset[k]) || '';
    });
    return say;
  };

  // ---- WebGL at all? (checked once, the test context is released straight away)
  const gl = (() => {
    try {
      const c = document.createElement('canvas');
      const x = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'));
      if (!x) return false;
      const lose = x.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      return true;
    } catch (e) { return false; }
  })();

  // ---- one download of code and model for every stage
  const v = (stages.find(s => s.dataset.bundleV) || panelRoot || {}).dataset?.bundleV;
  const url = name => new URL('assets/' + name, here || location.href).href + (v ? '?v=' + v : '');
  let bundle = null;
  const load = () => bundle || (bundle = Promise.all([
    new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = url('gardi3d.js'); s.async = true;
      s.onload = () => (window.GardiEmbed ? res(window.GardiEmbed) : rej(new Error('no bundle')));
      s.onerror = rej;
      document.head.appendChild(s);
    }),
    fetch(url('gardi.glb')).then(r => { if (!r.ok) throw new Error('glb ' + r.status); return r.arrayBuffer(); }),
  ]));

  // ---- one stage
  function mount(stage) {
    const canvas = stage.querySelector('.meet-canvas');
    const bubble = stage.querySelector('.meet-bubble');
    const toast = stage.querySelector('.meet-toast');
    const hero = stage.hasAttribute('data-hero');
    const frame = stage.dataset.frame ? (([x, y, h]) => ({ x, y, h }))(stage.dataset.frame.split(',').map(Number)) : null;
    const asleep = stage.hasAttribute('data-asleep') && night;   // data-asleep: dozes at his post at night
    let hint = stage.dataset.hint ? document.querySelector(stage.dataset.hint) : null;
    if (hint && !asleep) { hint.remove(); hint = null; }            // "Psst" only while he really sleeps
    if (asleep && stage.dataset.labelNight) canvas.setAttribute('aria-label', stage.dataset.labelNight);
    let handle = null, settled = false, readyRes;
    const ready = new Promise(r => { readyRes = r; });
    const fail = e => {
      if (e) console.warn('Gardi 3D unavailable:', e && e.message ? e.message : e);
      stage.classList.remove('live'); stage.classList.add('meet-nogl'); canvas.hidden = true;
      if (!hero && panelRoot && stage.closest('#get')) panelRoot.classList.add('meet-nogl');
      if (hint) hint.remove();                 // "give him a tap" means nothing on a still
      readyRes(false);
    };
    const settle = () => {                     // show the live Gardi in place of the still (a soft cross-fade)
      settled = true;
      ready.then(ok => { if (!ok) return; stage.classList.add('live'); handle.intro(); });
    };
    const start = () => {
      load().then(([E, glb]) => {
        canvas.hidden = false;
        handle = E.init({
          canvas, stage, bubble, glbData: glb, say: sayFor(stage), found, query: Q, frame,
          floor: !hero, holdIntro: hero, asleep, hour,
          onWake: () => { if (hint) { hint.classList.add('gone'); setTimeout(() => hint.remove(), 450); } },
          onFound: onFoundIn(toast),
          onReady: () => { readyRes(true); if (!hero) stage.classList.add('live'); },
          onFail: fail,
        });
      }).catch(fail);
    };
    let walking = false;
    const ctl = {
      ready, settle,
      arrive() {                               // hero: show the canvas at once (he is still beyond the left edge) and let him walk in
        walking = true;
        stage.classList.add('live', 'now');
        requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('now')));
        return handle.arrive().then(() => { walking = false; });
      },
      // skip: straight to the final state. Mid-walk he is faded out and back in at his post (never a jump cut);
      // otherwise the still and the live Gardi cross-fade in place as in settle().
      finish() {
        if (!walking) { settle(); return; }
        walking = false; settled = true;
        stage.classList.add('blink');
        setTimeout(() => { handle.intro(); requestAnimationFrame(() => stage.classList.remove('blink')); }, 200);
      },
    };
    if (!gl || (hero && reduce)) { fail(); return ctl; }
    if (hero) {
      // soon after the first paint, without competing with the scene picture for the first bytes
      const art = document.querySelector('.scene-art');
      let go = false; const kick = () => { if (!go) { go = true; start(); } };
      if (art && !art.complete) { art.addEventListener('load', kick, { once: true }); art.addEventListener('error', kick, { once: true }); setTimeout(kick, 900); }
      else requestAnimationFrame(() => setTimeout(kick, 0));
      // motion.js runs the arrival; without it (or once it gave up waiting) he simply takes over from the still
      ready.then(ok => { if (ok && !settled && !window.__sgMotion) settle(); });
    } else if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '100% 0px 100% 0px' });
      io.observe(stage);
    }                                          // without IntersectionObserver the still simply stays
    return ctl;
  }

  const ctls = stages.map(s => [s, mount(s)]);
  const heroCtl = (ctls.find(([s]) => s.hasAttribute('data-hero')) || [])[1] || null;
  window.GardiMeet = { hero: heroCtl };
})();
