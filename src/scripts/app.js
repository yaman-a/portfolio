// Screen switching, screen-to-screen transitions, the travelling emblem,
// menus and filters. Every screen is a <section data-screen="name">; a link
// to #name opens it.
{
  const body = document.body;
  const screens = new Map([...document.querySelectorAll('[data-screen]')].map((s) => [s.dataset.screen, s]));
  const stamp = document.querySelector('.stamp');
  const switchBtn = document.getElementById('switch');
  const label = switchBtn.querySelector('.switch-to');
  const root = document.documentElement;
  // Motion and shortcut settings: footer toggles (see "Settings" below). The <head>
  // script already applied the saved choices as the .calm / .no-shortcuts classes.
  let reduced = root.classList.contains('calm');
  let canFlow = !!document.startViewTransition && !reduced;
  let shortcuts = !root.classList.contains('no-shortcuts');
  const siteName = document.querySelector('.logo').textContent.trim();
  const announcer = document.getElementById('announce');
  const settingsEl = document.getElementById('settings');
  const controlsEl = document.getElementById('controls');
  const pops = [settingsEl, controlsEl];
  const isOpenPop = (p) => { try { return p.matches(':popover-open'); } catch { return false; } };
  const settingsOpen = () => pops.some(isOpenPop);   // Settings or Controls panel is open

  /* ───────── Menu sounds (off until switched on in Settings) ─────────
     Made on the fly with Web Audio, so there are no files to download. To use
     your own, list files under identity.sounds in content/site.yaml. Sounds:
     move (highlight changes), ok (open / pick), back, switch (portfolio), info (secret card). */
  const Sound = (() => {
    const files = JSON.parse(body.dataset.sounds || '{}');
    const buffers = {};
    let on = false, ctx = null, out = null, last = 0, lastBig = 0;
    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        out = ctx.createGain();
        out.gain.value = .7;
        out.connect(ctx.destination);
        for (const [k, url] of Object.entries(files)) {
          fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => { buffers[k] = buf; }).catch(() => {});
        }
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    // A blip whose pitch slides from f0 to f1, with a fast attack and decay
    function tone(type, f0, f1, t, dur, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + .004);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + dur + .02);
    }
    // A burst of noise through a sweeping filter (swishes and clicks)
    function noise(t, dur, vol, f0, f1) {
      const len = Math.ceil(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf;
      f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(f0, t);
      f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      src.connect(f).connect(g).connect(out);
      src.start(t);
    }
    const synth = {
      move: (t) => { tone('square', 1900, 1200, t, .03, .025); noise(t, .02, .04, 5000, 5000); },
      ok: (t) => { noise(t, .03, .06, 3500, 3500); tone('square', 660, 700, t, .05, .04); tone('square', 990, 1500, t + .045, .09, .04); },
      back: (t) => { tone('triangle', 640, 200, t, .13, .09); noise(t, .1, .04, 2500, 500); },
      switch: (t) => { noise(t, .24, .12, 400, 6000); tone('sine', 150, 55, t, .18, .18); },
      info: (t) => {
        noise(t, .35, .08, 600, 7000);
        [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f * 1.01, t + .05 + i * .07, .16, .035));
        tone('sine', 110, 50, t, .3, .2);
      },
    };
    function play(k) {
      if (!on || !ensure()) return;
      const now = ctx.currentTime;
      if (k === 'move' && (now - last < .035 || now - lastBig < .15)) return;   // no machine-gun ticks, no tick on top of a select / back
      last = now;
      if (k !== 'move') lastBig = now;
      if (buffers[k]) {
        const src = ctx.createBufferSource();
        src.buffer = buffers[k];
        src.connect(out);
        src.start();
      } else synth[k](now + .005);
    }
    // Browsers only start audio after a click or key press
    const wake = () => { if (on) ensure(); };
    addEventListener('pointerdown', wake, true);
    addEventListener('keydown', wake, true);
    return { play, set(v) { on = v; }, get on() { return on; } };
  })();
  // A tick whenever the highlight lands on something new (mouse or keyboard)
  const SOUNDED = 'a.card, a.tile, .zoom, .btn, .filter, [data-pick], [role="tab"], .set-btn, .switch, .logo, .back';
  let ticked = null;
  const tick = (el) => { if (el && el !== ticked) { ticked = el; Sound.play('move'); } };
  addEventListener('pointerover', (e) => tick(e.target.closest?.(SOUNDED)));
  const names = { engineering: 'Creative', creative: 'Engineering' };
  let current = null;
  let busy = false;

  // Number the items of every list so CSS can bring them in one by one
  const LISTS = '.tabs, .cards, .timeline, .skills, .grid, .gallery, .meta, .filters, .links, .home-menu';
  for (const list of document.querySelectorAll(LISTS)) {
    [...list.children].forEach((el, i) => el.style.setProperty('--i', i));
  }

  // Replay a CSS entrance animation on an element. `fresh` = the element was
  // hidden until now, so no forced re-layout is needed to restart it.
  const replay = (el, cls = 'enter', ms = 1400, fresh = false) => {
    if (!fresh) { el.classList.remove(cls); void el.offsetWidth; }
    el.classList.add(cls);
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove(cls), ms);
  };

  /* ───────── Emblem: a gear (0) that morphs into a camera aperture (1) ───────── */
  const Emblem = (() => {
    const el = document.querySelector('.emblem');
    const q = (s) => el.querySelector(s);
    const outer = q('.em-outer'), dots = q('.em-dots'), ring = q('.em-ring'), hub = q('.em-hub');
    const core = q('.em-core'), code = q('.em-code'), star = q('.em-star'), spin = q('.em-spin');
    const blades = [...el.querySelectorAll('.em-blades polyline')];
    const rad = (d) => (d * Math.PI) / 180;
    const P = (r, a) => `${(r * Math.cos(rad(a))).toFixed(2)},${(r * Math.sin(rad(a))).toFixed(2)}`;
    const mix = (a, b, t) => a + (b - a) * t;
    const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    let t = 0, anim = 0;

    function draw(k) {
      const e = ease(k);
      // Outer edge: 12 gear teeth (4 points each) flatten into a circle
      const pts = [];
      for (let i = 0; i < 12; i++) {
        const a = i * 30;
        pts.push(P(mix(37, 46, e), a - 11), P(mix(47, 46, e), a - 6), P(mix(47, 46, e), a + 6), P(mix(37, 46, e), a + 11));
      }
      const outline = pts.join(' ');
      outer.setAttribute('points', outline);
      outer.setAttribute('stroke-width', mix(3, 4, e));
      dots.setAttribute('points', outline);
      // Centre: red circle becomes a hexagon (12 points; odd ones sit on the hex edges)
      const c = [];
      for (let i = 0; i < 12; i++) c.push(P(mix(21, i % 2 ? 14.72 : 17, e), i * 30 + 15));
      core.setAttribute('points', c.join(' '));
      core.setAttribute('stroke-width', mix(0, 3, e));
      hub.setAttribute('r', mix(26, 18, e));
      // Aperture blades sweep out from the centre like an opening iris
      blades.forEach((b, i) => {
        const a = i * 60 + 15;
        b.setAttribute('points', `${P(17, a)} ${P(mix(17, 44, e), a + mix(0, 72, e))}`);
        b.setAttribute('opacity', Math.min(1, e * 2));
      });
      ring.setAttribute('opacity', e);
      code.setAttribute('opacity', Math.max(0, 1 - e * 2.2));
      code.setAttribute('transform', `scale(${mix(1, .3, e)})`);
      star.setAttribute('opacity', Math.max(0, e * 2 - 1));
      star.setAttribute('transform', `scale(${mix(.2, 1, e)}) rotate(${mix(-90, 0, e)})`);
      spin.style.transform = `rotate(${mix(0, 120, e)}deg)`;
    }

    function morphTo(target) {
      cancelAnimationFrame(anim);
      if (reduced) { t = target; draw(t); return; }
      const from = t, start = performance.now(), dur = 420 * Math.abs(target - from);
      if (!dur) return;
      const step = (now) => {
        const k = Math.min(1, (now - start) / dur);
        t = from + (target - from) * k;
        draw(t);
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }

    // Move to the .emblem-slot of a screen (hidden if the screen has none)
    // (During a View Transition the browser animates the move itself.)
    function place(screen) {
      const slot = screen.querySelector('.emblem-slot');
      const r = slot && slot.offsetParent ? slot.getBoundingClientRect() : null;
      if (!r || !r.width) { el.style.opacity = 0; return; }
      // The emblem keeps one size (240px) and is scaled to fit the slot, so moving
      // between screens is a pure transform the GPU can animate on its own.
      el.style.left = `${r.left + scrollX + (r.width - 240) / 2}px`;
      el.style.top = `${r.top + scrollY + (r.height - 240) / 2}px`;
      el.style.setProperty('--es', (r.width / 240).toFixed(4));
      el.style.opacity = 1;
    }

    draw(0);
    // A still copy of the emblem at a given state (used by the loading screen)
    function snapshot(v) {
      draw(v);
      const copy = el.querySelector('svg').cloneNode(true);
      copy.querySelector('defs').remove();
      copy.querySelector('.em-spin').style.transform = '';
      draw(t);
      return copy;
    }

    return { el, morphTo, place, snapshot, set: (v) => { t = v; draw(v); } };
  })();

  /* ───────── Section stamp in the bottom-right corner ───────── */
  function setStamp(screen) {
    const mode = screen.dataset.mode;
    let text = screen.dataset.label || '';
    const tab = screen.querySelector('[role="tab"][aria-selected="true"]');
    if (tab) text = tab.textContent.trim();
    const main = stamp.querySelector('.stamp-main');
    if (main.dataset.text === text && stamp.dataset.mode === mode) return;
    main.dataset.text = text;
    stamp.dataset.mode = mode;
    stamp.querySelector('.stamp-sub').textContent = mode;
    main.replaceChildren(...[...text].map((ch, i) => {
      const c = ch.charCodeAt(0);
      const span = document.createElement('span');
      span.className = `r r${(i * 7 + c) % 4} f${(i + c) % 3}`;
      span.style.setProperty('--rot', `${((i * 37 + c) % 9) - 4}deg`);
      span.style.setProperty('--i', i);
      span.textContent = ch === ' ' ? ' ' : ch;
      return span;
    }));
    replay(stamp, 'flip', 800);
  }

  /* ───────── Shared elements between two screens ─────────
     Returns pairs [elementOnOldScreen, elementOnNewScreen, name]. Elements
     with the same name morph into each other during the transition. */
  const hubOf = (s) => s && s.classList.contains('detail') ? screens.get(s.dataset.mode) : null;
  function pairs(from, to) {
    const out = [];
    if (!from) return out;
    // Card / tile on a hub  <->  its detail screen
    const card = (hub, detail) => hub.querySelector(`a[href="#${detail.dataset.screen}"]`);
    const parts = (link) => [link.querySelector('.card-title, .tile-title'), link.querySelector('.visual') || link];
    const detailParts = (d) => [d.querySelector('.detail-head > .ransom'), d.querySelector('.detail-cover')];
    if (hubOf(to) === from) {
      const [t1, b1] = parts(card(from, to)), [t2, b2] = detailParts(to);
      out.push([t1, t2, 'hero-title'], [b1, b2, 'hero-box']);
    } else if (hubOf(from) === to) {
      const [t1, b1] = detailParts(from), [t2, b2] = parts(card(to, from));
      out.push([t1, t2, 'hero-title'], [b1, b2, 'hero-box']);
    }
    // Title-screen pick  <->  hub title
    const pick = (hub) => document.querySelector(`.home-menu a[href="#${hub.dataset.screen}"]`);
    if (from.dataset.screen === 'home' && to.classList.contains('hub')) out.push([pick(to), null, 'side-title']);
    if (to.dataset.screen === 'home' && from.classList.contains('hub')) out.push([null, pick(from), 'side-title']);
    return out;
  }
  const name = (el, n) => { if (el) el.style.viewTransitionName = n; };

  function swap(next, mode, flowing) {
    if (current) current.classList.remove('on', 'enter', 'flow');
    Preview.stop();
    body.dataset.mode = mode;
    body.dataset.view = next.classList.contains('detail') ? 'detail' : next.classList.contains('hub') ? 'hub' : 'home';
    label.textContent = names[mode] || '';   // "Switch to " comes from CSS (dropped on phones)
    switchBtn.setAttribute('aria-label', names[mode] ? `Switch to ${names[mode]}` : 'Switch portfolio');
    next.classList.add('on');
    // .enter = full entrance animation; .flow = only the lists (the View Transition moves the rest)
    replay(next, flowing ? 'flow' : 'enter', flowing ? 900 : 1200, true);
    hints(next);
    next.classList.remove('zone-items');
    next.classList.add('zone-menu');
    setStamp(next);
    window.scrollTo(0, 0);
  }

  function emblemFor(screen) {
    const mode = screen.dataset.mode;
    Emblem.morphTo(mode === 'creative' ? 1 : mode === 'engineering' ? 0 : sel);
  }

  async function show(id, first) {
    const next = screens.get(id) || screens.get('home');
    if (!next || next === current || busy) return;
    const mode = next.dataset.mode;
    const prev = current;
    busy = true;
    if (!first && prev) {
      const depth = (sc) => (sc.classList.contains('detail') ? 2 : sc.classList.contains('hub') ? 1 : 0);
      const d = depth(next) - depth(prev);
      Sound.play(d > 0 ? 'ok' : d < 0 ? 'back' : 'switch');
    }

    if (first || !canFlow) {
      swap(next, mode, false);
      Emblem.place(next);
      emblemFor(next);
    } else {
      const shared = pairs(prev, next);
      shared.forEach(([a, , n]) => name(a, n));
      const vt = document.startViewTransition(() => {
        shared.forEach(([a, b, n]) => { name(a, ''); name(b, n); });
        swap(next, mode, true);
        Emblem.place(next);
        emblemFor(next);
      });
      try { await vt.finished; } catch { /* skipped */ }
      shared.forEach(([, b]) => name(b, ''));
    }
    current = next;
    announce(next, !first);
    // Keyboard users coming back from a project land on its card again;
    // otherwise focus goes to the new screen's heading (screen readers start reading there)
    if (usingKeys && prev && hubOf(prev) === next) focusItem(next.querySelector(`a[href="#${prev.dataset.screen}"]`));
    else if (!first) focusHeading(next);
    zone();
    busy = false;
    const want = decodeURIComponent(location.hash.slice(1)) || 'home';
    if (want !== next.dataset.screen && screens.has(want)) show(want);
  }

  /* ───────── Screen names: page title, screen-reader announcement, heading focus ───────── */
  const titleOf = (screen) => {
    const h = screen.querySelector('h1, h2');
    return (h && (h.getAttribute('aria-label') || h.textContent) || '').trim();
  };
  function announce(screen, speak = true) {
    let text, title;
    if (screen.classList.contains('hub')) {
      const tab = screen.querySelector('[role="tab"][aria-selected="true"]');
      text = `${titleOf(screen)}, ${tab ? tab.textContent.trim() : ''}`;
      title = `${titleOf(screen)} | ${siteName}`;
    } else if (screen.classList.contains('detail')) {
      text = `${titleOf(screen)}, ${screen.dataset.label}`;
      title = `${titleOf(screen)} | ${titleOf(screens.get(screen.dataset.mode))} | ${siteName}`;
    } else {
      text = 'Title screen';
      title = `${siteName} | Portfolio`;
    }
    document.title = title;
    if (speak) announcer.textContent = text;
  }
  function focusHeading(screen) {
    const h = screen.querySelector('h1, h2');
    if (!h) return;
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  // "Skip to content" (first Tab stop): straight to the current screen's heading
  document.querySelector('.skip').addEventListener('click', () => current && focusHeading(current));

  const route = (first) => show(decodeURIComponent(location.hash.slice(1)) || 'home', first);
  addEventListener('hashchange', () => route(false));
  addEventListener('resize', () => current && Emblem.place(current));

  // Switch button and Q key: jump to the other portfolio
  const flip = () => {
    location.hash = body.dataset.mode === 'engineering' ? 'creative' : 'engineering';
  };
  switchBtn.addEventListener('click', flip);

  // Title-screen menu: hover or arrow keys move the selection; the emblem follows it
  const picks = [...document.querySelectorAll('[data-pick]')];
  let sel = 0;
  const select = (i) => {
    sel = (i + picks.length) % picks.length;
    if (current) tick(picks[sel]);
    picks.forEach((p, j) => p.classList.toggle('sel', j === sel));
    if (body.dataset.mode === 'home') Emblem.morphTo(sel);
  };
  picks.forEach((p, i) => {
    p.addEventListener('mouseenter', () => select(i));
    p.addEventListener('focus', () => select(i));
  });
  select(0);

  /* ───────── Photo viewer ─────────
     Opens from any .zoom button: the photo grows out of its spot (View
     Transition) into a full-screen <dialog>. ← → browse the photos of that
     page, Esc / C / Close / clicking outside the photo closes it, and focus
     returns to the photo you opened. */
  const Viewer = (() => {
    const dlg = document.querySelector('.lightbox');
    const fig = dlg.querySelector('.lb-fig');
    const count = dlg.querySelector('.lb-count');
    let list = [], i = 0, opener = null, closing = false;

    function fill(dir) {
      const src = list[i].querySelector('.visual');
      const copy = src.cloneNode(true);
      copy.classList.remove('detail-cover');
      copy.removeAttribute('loading');
      if (copy.sizes) copy.sizes = '100vw';   // full screen: let the browser pick the biggest size
      fig.replaceChildren(copy);
      count.textContent = `${i + 1} / ${list.length}`;
      dlg.classList.toggle('single', list.length < 2);
      if (dir) replay(fig, dir > 0 ? 'slide-next' : 'slide-prev', 350);
    }
    function open(btn) {
      opener = btn;
      list = [...btn.closest('.screen').querySelectorAll('.zoom')];
      i = list.indexOf(btn);
      const go = () => { fill(0); dlg.showModal(); dlg.querySelector('.lb-close').focus(); hints(); };
      if (!canFlow) return go();
      zoomFlow(btn, () => { go(); return fig.firstElementChild; });
    }
    // Only the photo moves in these transitions (.vt-zoom switches off every other shared part)
    function zoomFlow(from, update) {
      const root = document.documentElement;
      root.classList.add('vt-zoom');
      from.classList.add('vt-hero');
      const vt = document.startViewTransition(() => {
        from.classList.remove('vt-hero');
        update().classList.add('vt-hero');
      });
      vt.finished.finally(() => {
        root.classList.remove('vt-zoom');
        document.querySelectorAll('.vt-hero').forEach((el) => el.classList.remove('vt-hero'));
      });
    }
    function close() {
      if (!dlg.open || closing) return;
      closing = true;
      Sound.play('back');
      const back = list[i] || opener;
      const done = () => { dlg.close(); closing = false; back.focus({ preventScroll: true }); hints(); };
      if (!canFlow) return done();
      zoomFlow(fig.firstElementChild, () => { done(); return back; });
    }
    const step = (d) => { if (list.length < 2) return; i = (i + d + list.length) % list.length; fill(d); Sound.play('move'); };

    document.addEventListener('click', (e) => { const z = e.target.closest('.zoom'); if (z) open(z); });
    dlg.querySelector('.lb-close').addEventListener('click', close);
    dlg.querySelector('.lb-prev').addEventListener('click', () => step(-1));
    dlg.querySelector('.lb-next').addEventListener('click', () => step(1));
    fig.addEventListener('click', (e) => { if (e.target === fig) close(); });   // beside the photo
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });   // the dark area around
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });    // Esc

    // ← → also move the highlight to the matching button (one lit button at a time;
    // Enter then presses it again). The button gives a little kick so the press shows.
    const flash = (sel) => { const btn = dlg.querySelector(sel); btn.focus(); replay(btn, 'flash', 320); };
    return {
      isOpen: () => dlg.open,
      many: () => list.length > 1,
      key(e) {
        if (e.key === 'ArrowRight' && list.length > 1) { e.preventDefault(); step(1); flash('.lb-next'); }
        else if (e.key === 'ArrowLeft' && list.length > 1) { e.preventDefault(); step(-1); flash('.lb-prev'); }
        else if (((e.key === 'c' || e.key === 'C') && shortcuts) || e.key === 'Escape') { e.preventDefault(); close(); }
      },
    };
  })();

  /* ───────── Keyboard ─────────
     Title:  ↑↓ choose, Enter open.
     Hub:    ↑↓ change section, → or Enter browse the items, Esc title.
     Items:  arrows move (grid-aware), Enter open, ← at the edge or Esc back to the menu.
     Detail: Esc / ← / Backspace back.   Anywhere in a portfolio: Q switch. */
  let usingKeys = false;
  addEventListener('pointerdown', () => { usingKeys = false; body.classList.remove('kb'); });
  // Only one thing is ever highlighted. While you use the keyboard, hovering does
  // nothing (CSS: body:not(.kb) ... :hover). Moving the mouse takes over: the item
  // under it gets the focus, so the keyboard highlight moves there instead of doubling up.
  const HIGHLIGHT = 'a.card, a.tile, .zoom, .btn, .filter, [data-pick]';
  let lastPoint = '';
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || settingsOpen()) return;
    const point = `${e.screenX},${e.screenY}`;
    if (point === lastPoint) return;              // scrolling under a still mouse is not a move
    lastPoint = point;
    usingKeys = false;
    body.classList.remove('kb');
    const el = e.target.closest?.(HIGHLIGHT);
    const on = document.activeElement;
    if (el && el !== on && on && on.matches(HIGHLIGHT)) el.focus({ preventScroll: true });
  }, { passive: true });
  const hubParts = (hub) => {
    const tabs = [...hub.querySelectorAll('[data-tab]')];
    const panel = hub.querySelector('.panel:not([hidden])');
    const items = [...panel.querySelectorAll('.reel .btn, .filter, a.card, li:not([hidden]) > a.tile, .links a')];
    return { tabs, panel, items };
  };
  /* Scrolling while you use the keyboard:
     - the highlighted item is always fully on screen, clear of the top bar and the key legend
       (CSS scroll-margin), and the page only moves when it has to;
     - the top row of a list scrolls to the very top (headings in view), the bottom row to the
       very bottom (footer in view);
     - back on the section headings, the page returns to the top;
     - ↑↓ scroll long pages when there's nothing to highlight in that direction. */
  const behavior = () => (reduced ? 'auto' : 'smooth');
  const scrollTop = () => scrollTo({ top: 0, behavior: behavior() });
  const scrollBottom = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: behavior() });
  const scrollStep = (dy) => scrollBy({ top: dy * Math.round(innerHeight * .45), behavior: behavior() });
  const tallPage = () => document.documentElement.scrollHeight > innerHeight + 4;
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 90 && r.top < innerHeight - 70; };
  const focusItem = (el, list) => {
    if (!el) return;
    el.focus({ preventScroll: true });
    if (list && list.length > 1) {
      const rects = list.map((x) => x.getBoundingClientRect());
      const r = el.getBoundingClientRect();
      if (r.top <= Math.min(...rects.map((x) => x.top)) + 4) return scrollTop();
      if (r.bottom >= Math.max(...rects.map((x) => x.bottom)) - 4) return scrollBottom();
    }
    el.scrollIntoView({ block: 'nearest', behavior: behavior() });
  };
  // Nearest item in a direction, by on-screen position
  function nearest(from, items, dx, dy) {
    const a = from.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, score = Infinity;
    for (const it of items) {
      if (it === from) continue;
      const b = it.getBoundingClientRect();
      const vx = b.left + b.width / 2 - ax, vy = b.top + b.height / 2 - ay;
      const along = vx * dx + vy * dy;
      const side = Math.abs(vx * dy - vy * dx);
      if (along <= 4 || along < side * .5) continue; // must lie roughly in that direction
      const sc = along + side * 2.5;
      if (sc < score) { score = sc; best = it; }
    }
    return best;
  }

  // Key legend: only the keys that do something right now. (Esc works wherever C does.)
  const keysEl = document.querySelector('.keys');
  function hints(screen = current) {
    if (!screen) return;
    let list;
    if (settingsOpen()) list = [['↑↓', 'Move'], ['Enter', 'Toggle'], ['C', 'Close']];
    else if (Viewer.isOpen()) list = Viewer.many() ? [['←', 'Prev'], ['→', 'Next'], ['C', 'Close']] : [['C', 'Close']];
    else if (screen.classList.contains('detail')) {
      const zooms = screen.querySelectorAll('.zoom').length;
      const onZoom = document.activeElement?.matches?.('.zoom');
      list = [];
      if (tallPage()) list.push(['↑↓', 'Scroll']);
      if (zooms) list.push([tallPage() ? '←→' : '←↑↓→', 'Photos']);
      if (onZoom) list.push(['Enter', 'Expand']);
      list.push(['C', 'Back'], ['Q', 'Switch']);
    }
    else if (!screen.classList.contains('hub')) list = [['↑↓', 'Select'], ['Enter', 'Open']];
    else if (screen.querySelector('.hub-main').contains(document.activeElement)) {
      const on = document.activeElement;
      list = on.matches('.panel')
        ? [['↑↓', 'Scroll'], ['C', 'Menu'], ['Q', 'Switch']]    // reading a section with nothing to pick
        : [['←↑↓→', 'Move'], ['Enter', on.matches('.filter') ? 'Filter' : 'Open'], ['C', 'Menu'], ['Q', 'Switch']];
    } else {
      list = [['↑↓', 'Section']];
      if (hubParts(screen).items.length) list.push(['→', 'Browse']);
      else if (tallPage()) list.push(['→', 'Read']);
      list.push(['Q', 'Switch'], ['C', 'Title']);
    }
    // Everywhere except inside a panel or the viewer: S Settings and ? Controls
    if (!settingsOpen() && !Viewer.isOpen()) list.push(['S', 'Settings'], ['?', 'Controls']);
    // Shortcut keys off: no letter keys, and Esc instead of C
    if (!shortcuts) list = list.filter(([k]) => !['Q', 'S', '?'].includes(k)).map(([k, t]) => [k === 'C' ? 'Esc' : k, t]);
    const key = list.flat().join('|');
    if (keysEl.dataset.key === key) return;
    keysEl.dataset.key = key;
    keysEl.replaceChildren(...list.map(([k, t]) => {
      const span = document.createElement('span');
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      span.append(kbd, t);
      return span;
    }));
  }
  // Mark which zone of a hub has the keyboard: the section menu or the items
  function zone() {
    if (!current || !current.classList.contains('hub')) return;
    // Sections you can enter (items to pick, or a long text to read with → ) dim while you're on the headings
    current.classList.toggle('has-items', hubParts(current).items.length > 0 || tallPage());
    const inItems = current.querySelector('.hub-main').contains(document.activeElement);
    current.classList.toggle('zone-items', inItems);
    current.classList.toggle('zone-menu', !inItems);
  }
  addEventListener('focusin', (e) => { hints(); zone(); if (usingKeys) tick(e.target.closest?.(SOUNDED)); });
  // Pressing a button: a confirm sound (links make theirs when the screen changes).
  // Not for keyboard section changes (↑↓ on tabs), Switch, or the closing buttons (they sound "back").
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b === switchBtn || b.matches('.lb-close, .set-done, .lb-prev, .lb-next, [role="tab"], [popovertarget], [data-open]')) return;
    Sound.play('ok');
  });

  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey || busy) return;
    if (Secret.key(e)) return;
    if (settingsOpen()) { panelKey(e); return; }
    usingKeys = true;
    body.classList.add('kb');
    if (Viewer.isOpen()) { Viewer.key(e); return; }
    const k = e.key;
    if (shortcuts && (k === 's' || k === 'S')) { e.preventDefault(); settingsEl._byKey = true; settingsEl.showPopover(); return; }
    if (shortcuts && (k === '?' || k === '/')) { e.preventDefault(); controlsEl._byKey = true; controlsEl.showPopover(); return; }
    const mode = body.dataset.mode;
    if (mode === 'home') {
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); select(sel + (k === 'ArrowDown' ? 1 : -1)); picks[sel].focus({ preventScroll: true }); }
      else if (k === 'Enter' && !e.target.closest('a, button')) { picks[sel].click(); }
      return;
    }
    if ((k === 'q' || k === 'Q') && shortcuts) { flip(); return; }
    const back = k === 'Escape' || ((k === 'c' || k === 'C') && shortcuts);

    if (current.classList.contains('detail')) {
      // ↑↓ scroll the page, and step onto photos as they come into view; ← → move between photos; Enter opens one
      const zooms = [...current.querySelectorAll('.zoom')];
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      const on = zooms.includes(document.activeElement) ? document.activeElement : null;
      if (dir && dir[0] === 0) {
        e.preventDefault();
        const seen = zooms.filter(inView);
        const n = on && inView(on) ? nearest(on, zooms, ...dir) : (dir[1] > 0 ? seen[0] : seen[seen.length - 1]);
        if (n && inView(n)) focusItem(n, zooms);
        else {
          if (on) document.activeElement.blur();
          scrollStep(dir[1]);
        }
      } else if (dir && zooms.length) {
        e.preventDefault();
        if (!on) focusItem(zooms.find(inView) || zooms[0], zooms);
        else { const n = nearest(on, zooms, ...dir); if (n) focusItem(n, zooms); }
      } else if (back || k === 'Backspace' || (k === 'ArrowLeft' && !zooms.length)) {
        e.preventDefault();
        location.hash = current.querySelector('.back').getAttribute('href').slice(1);
      }
      return;
    }

    // Hub
    const { tabs, items } = hubParts(current);
    const inItems = current.querySelector('.hub-main').contains(document.activeElement);
    const selTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    if (!inItems) {
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        const n = tabs[(tabs.indexOf(selTab) + (k === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length];
        n.click();
        n.focus({ preventScroll: true });
      } else if (k === 'ArrowRight' || (k === 'Enter' && (!e.target.closest('a, button') || e.target.matches('[role="tab"]')))) {
        e.preventDefault();
        const panel = current.querySelector('.panel:not([hidden])');
        if (items[0]) { Sound.play('ok'); focusItem(items[0], items); }
        else if (tallPage()) {
          Sound.play('ok');
          panel.tabIndex = -1;
          panel.focus({ preventScroll: true });
          panel.addEventListener('blur', () => panel.removeAttribute('tabindex'), { once: true });
        }   // nothing to pick: read it with ↑↓
      } else if (back) {
        location.hash = 'home';
      }
      return;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (dir) {
      e.preventDefault();
      const next = nearest(document.activeElement, items, ...dir);
      if (next) focusItem(next, items);
      else if (k === 'ArrowLeft') { Sound.play('back'); selTab.focus({ preventScroll: true }); scrollTop(); }
      else if (dir[0] === 0) scrollStep(dir[1]);   // nothing further that way: scroll instead
    } else if (back) {
      Sound.play('back');
      selTab.focus({ preventScroll: true });
      scrollTop();
    }
  });

  // Hub tabs (Projects / Experience / ...)
  for (const list of document.querySelectorAll('.tabs')) {
    const tabs = [...list.querySelectorAll('[data-tab]')];
    const hub = list.closest('.hub');
    const open = (tab, animate, byKeys) => {
      if (animate && tab.getAttribute('aria-selected') === 'true') return;
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        const panel = hub.querySelector(`[data-panel="${t.dataset.tab}"]`);
        panel.hidden = !on;
        if (on && animate) replay(panel, 'enter', 1000, true);
      });
      if (animate) { Sound.play(byKeys ? 'move' : 'ok'); scrollTop(); setStamp(hub); hints(hub); zone(); announce(hub); }
    };
    tabs.forEach((t) => t.addEventListener('click', (e) => open(t, true, e.detail === 0 && usingKeys)));
    open(tabs[0], false);
  }

  // Creative filters (All / Photo / Film ...)
  for (const group of document.querySelectorAll('.filters')) {
    const panel = group.closest('.panel');
    const items = panel.querySelectorAll('[data-kind]');
    group.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      group.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      let n = 0;
      items.forEach((it) => {
        it.hidden = b.dataset.filter !== 'all' && it.dataset.kind !== b.dataset.filter;
        if (!it.hidden) it.style.setProperty('--i', n++);
      });
      replay(panel.querySelector('.grid'), 'refilter', 900);
    });
  }

  /* ───────── Showreel: plays (muted, looping) while it's on screen ─────────
     Not with Reduce motion on. The Pause / Play button always works, and a
     reel you paused stays paused. */
  const reelVideo = document.querySelector('video.reel-video');
  const reelBtn = document.querySelector('.reel-btn');
  let reelSeen = false, reelPaused = false;
  function reelUpdate() {
    if (!reelVideo) return;
    if (reelSeen && !reelPaused && !reduced) reelVideo.play().catch(() => {});
    else reelVideo.pause();
    reelBtn.textContent = reelVideo.paused && (reelPaused || reduced || !reelSeen) ? 'Play' : 'Pause';
  }
  if (reelVideo) {
    new IntersectionObserver(([en]) => { reelSeen = en.isIntersecting; reelUpdate(); }).observe(reelVideo);
    reelVideo.addEventListener('play', () => { reelBtn.textContent = 'Pause'; });
    reelVideo.addEventListener('pause', () => { reelBtn.textContent = 'Play'; });
    reelBtn.addEventListener('click', () => {
      if (reelVideo.paused) { reelPaused = false; reelVideo.play().catch(() => {}); }
      else { reelPaused = true; reelVideo.pause(); }
    });
  }

  /* ───────── Film previews: a tile with `preview:` plays its clip while highlighted ───────── */
  const Preview = (() => {
    let on = null;
    function stop() {
      if (!on) return;
      on.classList.remove('playing');
      on.querySelector('.tile-vid')?.pause();
      on = null;
    }
    function start(tile) {
      if (tile === on) return;
      stop();
      if (!tile || !tile.dataset.preview || reduced) return;
      on = tile;
      let v = tile.querySelector('.tile-vid');
      if (!v) {
        v = document.createElement('video');
        v.className = 'tile-vid';
        v.src = tile.dataset.preview;
        v.muted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('aria-hidden', 'true');
        tile.querySelector('.tile-media').append(v);
      }
      v.currentTime = 0;
      v.play().then(() => { if (on === tile) tile.classList.add('playing'); }).catch(() => {});
    }
    addEventListener('pointerover', (e) => {
      const t = e.target.closest?.('a.tile');
      if (t) start(t);
      else stop();   // the mouse left the tile
    });
    addEventListener('focusin', (e) => start(e.target.closest?.('a.tile')));
    return { stop };
  })();

  /* ───────── Background music (identity.music in site.yaml; off until switched on) ─────────
     Loops quietly and fades in and out. It pauses while any video with sound is
     playing (or the tab is hidden) and comes back afterwards. Browsers only allow
     sound after a click or key press, so a saved "on" waits for the first one. */
  const Music = (() => {
    const src = body.dataset.music;
    const level = Math.min(1, Math.max(0, Number(body.dataset.musicVolume) || .35));
    let audio = null, on = false, fade = 0, unlocked = false;
    const loud = () => [...document.querySelectorAll('video')].some((v) => !v.paused && !v.muted && v.volume > 0);
    function ramp(to, done) {
      clearInterval(fade);
      const step = (to - audio.volume) / 16;
      fade = setInterval(() => {
        const v = audio.volume + step;
        if ((step >= 0 && v >= to) || (step < 0 && v <= to)) { audio.volume = to; clearInterval(fade); done && done(); }
        else audio.volume = Math.min(1, Math.max(0, v));
      }, 40);
    }
    function update() {
      if (!src) return;
      const want = on && unlocked && !loud() && !document.hidden;
      if (want) {
        if (!audio) { audio = new Audio(src); audio.loop = true; audio.volume = 0; }
        if (audio.paused) audio.play().catch(() => {});
        ramp(level);
      } else if (audio && !audio.paused) {
        ramp(0, () => audio.pause());
      }
    }
    const unlock = () => { if (!unlocked) { unlocked = true; update(); } };
    addEventListener('pointerdown', unlock, true);
    addEventListener('keydown', unlock, true);
    // Media events don't bubble, so listen in the capture phase for every <video>
    for (const ev of ['play', 'pause', 'ended', 'volumechange']) document.addEventListener(ev, (e) => { if (e.target.tagName === 'VIDEO') update(); }, true);
    document.addEventListener('visibilitychange', update);
    return { set(v) { on = v; update(); }, get on() { return on; }, has: !!src };
  })();

  /* ───────── Secret: ↑ ↑ ↓ ↓ ← → ← → B A shows a calling card ───────── */
  const Secret = (() => {
    const CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
    const el = document.querySelector('.card-call');
    const msg = document.getElementById('secret-msg');
    let typed = [], showing = false, timer = 0;
    function show() {
      showing = true;
      const slot = el.querySelector('.cc-emblem');
      slot.replaceChildren(Emblem.snapshot(body.dataset.mode === 'creative' ? 1 : 0));
      el.classList.remove('out');
      el.classList.add('show');
      Sound.play('info');
      msg.textContent = `Secret found: ${el.querySelector('.ransom').getAttribute('aria-label')}`;
      clearTimeout(timer);
      timer = setTimeout(hide, 3200);
    }
    function hide() {
      if (!showing) return;
      showing = false;
      clearTimeout(timer);
      el.classList.add('out');
      setTimeout(() => { if (!showing) el.classList.remove('show', 'out'); }, reduced ? 0 : 450);
    }
    el.addEventListener('click', hide);
    return {
      // Returns true when the key was used up (closing the card)
      key(e) {
        if (showing) { e.preventDefault(); hide(); return true; }
        typed = [...typed, e.key.toLowerCase()].slice(-CODE.length);
        if (typed.join() === CODE.join()) { typed = []; show(); }
        return false;
      },
    };
  })();

  /* ───────── Settings (Settings button in the top bar, remembered on this device) ─────────
     Reduce motion: no screen-to-screen flow, no wobble, no drifting shapes.
     Shortcut keys: single-letter keys (Q switch, C back). Off = Esc only. */
  // The panel is a native popover: the Settings button opens it, Esc / Done / a click outside closes it.
  // Focus goes into the panel when it opens and back to the button when it closes.
  // Same for the Controls panel (? key, or "Keyboard controls" in Settings).
  const setBtn = document.querySelector('.set-btn');
  const visible = (el) => el && el.isConnected && el.getClientRects().length > 0 && !el.closest('.pop');
  for (const pop of pops) {
    pop.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') pop._from = document.activeElement; });
    // Opened with S / ? : the place to go back to is what you were on (or the screen's heading)
    pop.addEventListener('toggle', (e) => {
      const open = e.newState === 'open';
      if (pop === settingsEl) setBtn.setAttribute('aria-expanded', open);
      if (open) { Sound.play('ok'); (pop.querySelector('.pref') || pop.querySelector('.set-done')).focus(); }
      else {
        if (!settingsOpen()) Sound.play('back');
        const a = document.activeElement;
        const byKey = pop._byKey;
        pop._byKey = false;
        if (pop._to) { pop._to.focus({ preventScroll: true }); pop._to = null; }
        else if (pop.contains(a) || a === document.body || !a || byKey) {
          const from = pop._from;
          if (visible(from) && !(byKey && from === setBtn)) from.focus({ preventScroll: true });
          else if (byKey && current) {
            if (current.dataset.screen === 'home') picks[sel].focus({ preventScroll: true });
            else focusHeading(current);
          } else setBtn.focus({ preventScroll: true });
        }
      }
      keysEl.dataset.key = '';
      hints();
    });
  }
  // Inside a panel: ↑ ↓ (or ← →) move between its buttons, Enter / Space press them, Esc closes.
  function panelKey(e) {
    const pop = pops.find(isOpenPop);
    const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    usingKeys = true;
    body.classList.add('kb');
    if ((e.key === 'c' || e.key === 'C') && shortcuts) { e.preventDefault(); pop.hidePopover(); return; }
    if (!dir) return;
    e.preventDefault();
    const btns = [...pop.querySelectorAll('button')];
    const at = btns.indexOf(document.activeElement);
    btns[at < 0 ? 0 : (at + dir + btns.length) % btns.length].focus();
  }
  document.querySelector('[data-open="controls"]').addEventListener('click', () => {
    settingsEl.hidePopover();
    controlsEl.showPopover();
    controlsEl._to = setBtn;   // closing Controls returns to the Settings button
  });
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
  const prefs = [...document.querySelectorAll('[data-pref]')];
  function showPrefs() {
    for (const b of prefs) {
      const on = { motion: reduced, shortcuts, sound: Sound.on, music: Music.on }[b.dataset.pref];
      b.setAttribute('aria-pressed', on);
      b.querySelector('.pref-state').textContent = on ? 'On' : 'Off';
    }
    document.querySelector('.k-close').textContent = shortcuts ? 'C' : 'Esc';
    controlsEl.classList.toggle('keys-off', !shortcuts);
    keysEl.dataset.key = '';
    hints();
  }
  try {
    Sound.set(localStorage.getItem('sound') === 'on');
    if (localStorage.getItem('music') === 'on') { Music.set(true); }
  } catch { /* storage blocked */ }
  prefs.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.pref === 'motion') {
      reduced = !reduced;
      canFlow = !!document.startViewTransition && !reduced;
      root.classList.toggle('calm', reduced);
      reelUpdate();
      if (reduced) Preview.stop();
      store('motion', reduced ? 'calm' : 'full');
      Emblem.set(body.dataset.mode === 'creative' ? 1 : body.dataset.mode === 'engineering' ? 0 : sel);
    } else if (b.dataset.pref === 'music') {
      Music.set(!Music.on);
      store('music', Music.on ? 'on' : 'off');
    } else if (b.dataset.pref === 'sound') {
      Sound.set(!Sound.on);
      store('sound', Sound.on ? 'on' : 'off');
    } else {
      shortcuts = !shortcuts;
      root.classList.toggle('no-shortcuts', !shortcuts);
      store('shortcuts', shortcuts ? 'on' : 'off');
    }
    showPrefs();
  }));
  showPrefs();

  route(true);

  /* ───────── Loader: shown once per browser session ─────────
     While the emblem flips, the site gets itself ready so the first visit to
     every screen is as smooth as the second: fonts, each screen laid out once,
     and every image downloaded and decoded. Then the loader hands the emblem
     over to the title screen. Shown for at least MIN_MS, at most MAX_MS. */
  const MIN_MS = 900, MAX_MS = 3000;
  const loader = document.querySelector('.loader');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  async function prepare() {
    // 1. Fonts
    const fonts = ['400 1em Anton', '400 1em "Archivo Black"', '600 1em "Barlow Condensed"', '800 1em "Barlow Condensed"',
      'italic 800 1em "Barlow Condensed"', '400 1em Barlow', '600 1em Barlow'];
    if (document.fonts) await Promise.all(fonts.map((f) => document.fonts.load(f).catch(() => {})));
    // 2. Lay out every other screen once, behind the loader
    for (const sc of screens.values()) {
      if (sc === current) continue;
      sc.classList.add('warm');
      await frame();
      sc.classList.remove('warm');
    }
    // 3. Images: download and decode now instead of mid-transition
    const imgs = [...document.querySelectorAll('main img')];
    imgs.forEach((img) => { img.loading = 'eager'; });
    await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
  }

  async function runLoader() {
    busy = true;
    body.setAttribute('aria-busy', 'true');
    const flip = loader.querySelector('.load-flip');
    loader.querySelector('.load-gear').append(Emblem.snapshot(0));
    loader.querySelector('.load-lens').append(Emblem.snapshot(1));
    const start = performance.now();
    await Promise.race([prepare(), sleep(MAX_MS)]);
    await sleep(Math.max(0, MIN_MS - (performance.now() - start)));
    try { sessionStorage.setItem('loaded', '1'); } catch { /* storage blocked: loader shows next time too */ }

    const finish = () => {
      loader.remove();
      replay(current, 'enter', 1200);
      Emblem.place(current);
    };
    if (canFlow) {
      // The flipping emblem flies into its spot on the screen underneath
      flip.classList.add('stop');
      flip.style.viewTransitionName = 'emblem';
      Emblem.el.style.viewTransitionName = 'none';
      const vt = document.startViewTransition(() => {
        finish();
        Emblem.el.style.viewTransitionName = '';
      });
      try { await vt.finished; } catch { /* skipped */ }
    } else {
      loader.classList.add('out');
      await sleep(300);
      finish();
    }
    body.removeAttribute('aria-busy');
    busy = false;
  }

  if (loader && !document.documentElement.classList.contains('no-loader')) runLoader();
  else if (loader) loader.remove();
}
