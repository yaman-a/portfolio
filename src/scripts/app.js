// Screen switching, screen-to-screen transitions, the travelling emblem,
// menus and filters. Every screen is a <section data-screen="name">; a link
// to #name opens it.
{
  const body = document.body;
  // Phone-sized screens (matches the 820px breakpoint in global.css)
  const phone = matchMedia('(max-width: 820px)');
  const touchOnly = matchMedia('(hover: none)');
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
  const SOUNDED = 'a.card, a.tile, .zoom, .btn, .filter, [data-pick], [role="tab"], .set-btn, .switch, .logo, .back, .prose a';
  let ticked = null;
  const tick = (el) => { if (el && el !== ticked) { ticked = el; Sound.play('move'); } };
  // (mouse and pen only: a finger has no hover, so on touch screens a tap makes just its one press sound,
  //  and a scroll that starts on a button makes none)
  addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') tick(e.target.closest?.(SOUNDED)); });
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

  /* ───────── Emblem: a gear (0, Engineering), a camera aperture (1, Creative) or an
     "info" badge (2, About this site). It morphs straight from any shape to any other. ───────── */
  const Emblem = (() => {
    const el = document.querySelector('.emblem');
    const q = (s) => el.querySelector(s);
    const outer = q('.em-outer'), dots = q('.em-dots'), ring = q('.em-ring'), hub = q('.em-hub');
    const core = q('.em-core'), code = q('.em-code'), star = q('.em-star'), info = q('.em-info'), spin = q('.em-spin');
    const blades = [...el.querySelectorAll('.em-blades polyline')];
    const rad = (d) => (d * Math.PI) / 180;
    const P = ([r, a]) => `${(r * Math.cos(rad(a))).toFixed(2)},${(r * Math.sin(rad(a))).toFixed(2)}`;
    const mix = (a, b, t) => a + (b - a) * t;
    const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

    // Each shape as plain numbers: [radius, angle] points, sizes and opacities
    function shape(s) {
      const g = s === 0, a = s === 1, b = s === 2;
      return {
        // Outer edge, 48 points: 12 gear teeth / a circle / a 24-point starburst
        outer: range(48, (j) => {
          const i = j >> 2, k = j & 3, deg = i * 30;
          if (g) return [k === 0 || k === 3 ? 37 : 47, deg + [-11, -6, 6, 11][k]];
          if (a) return [46, deg + [-11, -6, 6, 11][k]];
          return [j % 2 ? 39 : 47, j * 7.5 - 11];
        }),
        ow: g ? 3 : a ? 4 : 3.5,
        // Centre, 12 points: a circle / a hexagon / a diamond
        core: range(12, (i) => {
          if (g) return [21, i * 30 + 15];
          if (a) return [i % 2 ? 14.72 : 17, i * 30 + 15];
          const t = rad(i * 30);
          return [24 / (Math.abs(Math.cos(t)) + Math.abs(Math.sin(t))), i * 30];
        }),
        cw: g ? 0 : 3,
        hub: g ? 26 : a ? 18 : 31,
        // Aperture blades sweep out from the centre like an opening iris
        blades: range(6, (i) => { const d = i * 60 + 15; return a ? [17, d, 44, d + 72] : [17, d, 17, d]; }),
        bo: a ? 1 : 0,
        ring: g ? 0 : 1, ringR: b ? 33 : 38,
        code: g ? 1 : 0, codeS: g ? 1 : .3,
        star: a ? 1 : 0, starS: a ? 1 : .2, starR: a ? 0 : -90,
        info: b ? 1 : 0, infoS: b ? 1 : .3,
        spin: g ? 0 : a ? 120 : 270,
      };
    }
    // Blend two shapes. Parts that fade out go in the first half, parts that fade in in the second.
    const OPACITY = ['bo', 'ring', 'code', 'star', 'info'];
    function blend(A, B, e) {
      const out = {};
      for (const k in A) {
        if (Array.isArray(A[k])) out[k] = A[k].map((p, i) => p.map((v, j) => mix(v, B[k][i][j], e)));
        else if (OPACITY.includes(k) && A[k] !== B[k]) out[k] = mix(A[k], B[k], A[k] > B[k] ? Math.min(1, e * 2.2) : Math.max(0, e * 2 - 1));
        else out[k] = mix(A[k], B[k], e);
      }
      return out;
    }
    function render(v) {
      const outline = v.outer.map(P).join(' ');
      outer.setAttribute('points', outline);
      outer.setAttribute('stroke-width', v.ow);
      dots.setAttribute('points', outline);
      core.setAttribute('points', v.core.map(P).join(' '));
      core.setAttribute('stroke-width', v.cw);
      hub.setAttribute('r', v.hub);
      blades.forEach((el, i) => {
        const [r1, a1, r2, a2] = v.blades[i];
        el.setAttribute('points', `${P([r1, a1])} ${P([r2, a2])}`);
        el.setAttribute('opacity', v.bo);
      });
      ring.setAttribute('opacity', v.ring);
      ring.setAttribute('r', v.ringR);
      code.setAttribute('opacity', v.code);
      code.setAttribute('transform', `scale(${v.codeS})`);
      star.setAttribute('opacity', v.star);
      star.setAttribute('transform', `scale(${v.starS}) rotate(${v.starR})`);
      // the "i" stays upright however far the emblem has turned
      info.setAttribute('opacity', v.info);
      info.setAttribute('transform', `rotate(${-v.spin}) scale(${v.infoS})`);
      spin.style.transform = `rotate(${v.spin}deg)`;
    }

    let now = shape(0), anim = 0;
    function morphTo(target) {
      cancelAnimationFrame(anim);
      const from = now, to = shape(target);
      if (reduced) { now = to; render(now); return; }
      const start = performance.now(), dur = 420;
      const step = (t) => {
        const k = Math.min(1, (t - start) / dur);
        now = blend(from, to, ease(k));
        render(now);
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }

    // Move to the .emblem-slot of a screen (hidden if the screen has none)
    // (During a View Transition the browser animates the move itself.)
    function place(screen) {
      const slot = screen.querySelector('.emblem-slot');
      const r = slot && slot.getClientRects().length ? slot.getBoundingClientRect() : null;
      if (!r || !r.width) { el.style.opacity = 0; return; }
      // A slot pinned to the screen (phones: the corner badge) pins the emblem too
      const pinned = getComputedStyle(slot).position === 'fixed';
      el.style.position = pinned ? 'fixed' : '';
      // The emblem keeps one size (240px) and is scaled to fit the slot, so moving
      // between screens is a pure transform the GPU can animate on its own.
      el.style.left = `${r.left + (pinned ? 0 : scrollX) + (r.width - 240) / 2}px`;
      el.style.top = `${r.top + (pinned ? 0 : scrollY) + (r.height - 240) / 2}px`;
      el.style.setProperty('--es', (r.width / 240).toFixed(4));
      el.style.opacity = 1;
    }

    render(now);
    // A still copy of the emblem in a given shape (used by the loading screen and the secret card)
    function snapshot(v) {
      render(shape(v));
      const copy = el.querySelector('svg').cloneNode(true);
      copy.querySelector('defs').remove();
      copy.querySelector('.em-spin').style.transform = '';
      render(now);
      return copy;
    }
    const set = (v) => { cancelAnimationFrame(anim); now = shape(v); render(now); };

    return { el, morphTo, place, snapshot, set };
  })();
  // Which emblem a screen shows: its portfolio's, or on the title screen the highlighted option's
  const emblemOf = (mode) => ({ engineering: 0, creative: 1, site: 2 })[mode] ?? sel;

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
    stamp.querySelector('.stamp-sub').textContent = screen.dataset.sub || mode;
    main.replaceChildren(...[...text].map((ch, i) => {
      const c = ch.charCodeAt(0);
      const span = document.createElement('span');
      span.className = `r r${(i * 7 + c) % 4} f${(i + c) % 3}`;
      span.style.setProperty('--rot', `${((i * 37 + c) % 9) - 4}deg`);
      span.style.setProperty('--i', i);
      span.textContent = ch === ' ' ? ' ' : ch;
      return span;
    }));
    fitStamp();
    replay(stamp, 'flip', 800);
  }
  // A long section name shrinks to fit (on screen at any width; on wide screens, at most
  // about 42% of the width, so it never runs off the edge or across the page)
  function fitStamp() {
    const main = stamp.querySelector('.stamp-main');
    main.style.fontSize = '';
    const room = phone.matches ? innerWidth - 40 : innerWidth * .42;
    const w = main.scrollWidth;
    if (w > room) main.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(main).fontSize) * room / w)}px`;
  }
  addEventListener('resize', () => fitStamp());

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
      // the card / tile itself (its frame and text) steps back behind the picture as it lifts off
      out.push([t1, t2, 'hero-title'], [b1, b2, 'hero-box'], [card(from, to), null, 'hero-card']);
    } else if (hubOf(from) === to) {
      // Going back: the card / tile is simply there, text and highlight included. Only its
      // picture flies back into place, and only when both ends have one.
      const link = card(to, from);
      const b1 = from.querySelector('.detail-cover'), b2 = link.querySelector('.visual');
      if (b1 && b2) out.push([b1, b2, 'hero-box']);
      // its frame comes up to meet the picture as it lands (not already waiting, with a hole in it)
      out.push([null, link, 'hero-card']);
    }
    // Title-screen pick  <->  hub title
    const pick = (hub) => document.querySelector(`.home-menu a[href="#${hub.dataset.screen}"]`);
    if (from.dataset.screen === 'home' && to.classList.contains('hub')) out.push([pick(to), null, 'side-title']);
    if (to.dataset.screen === 'home' && from.classList.contains('hub')) out.push([null, pick(from), 'side-title']);
    return out;
  }
  const name = (el, n) => { if (el) el.style.viewTransitionName = n; };

  function swap(next, mode, flowing, prev) {
    if (current) current.classList.remove('on', 'enter', 'flow');
    Preview.stop();
    body.dataset.mode = mode;
    body.dataset.view = next.classList.contains('detail') ? 'detail' : next.classList.contains('hub') ? 'hub' : 'home';
    label.textContent = names[mode] || '';   // "Switch to " comes from CSS (dropped on phones)
    switchBtn.setAttribute('aria-label', names[mode] ? `Switch to ${names[mode]}` : 'Switch portfolio');
    next.classList.add('on');
    // Back from a project / work to its list: the list is shown already scrolled to its card
    // (and, for keyboard users, with the card already picked), with no entrance animation.
    const card = prev && hubOf(prev) === next ? next.querySelector(`a[href="#${prev.dataset.screen}"]`) : null;
    // .enter = full entrance animation; .flow = only the lists (the View Transition moves the rest)
    if (!card) replay(next, flowing ? 'flow' : 'enter', flowing ? 900 : 1200, true);
    hints(next);
    next.classList.toggle('zone-items', !!(card && usingKeys));
    next.classList.toggle('zone-menu', !(card && usingKeys));
    // Whether the section dims while you're on the menu, decided before the new screen is shown,
    // so keyboard users see it dimmed from the start (not bright, then dimming)
    if (next.classList.contains('hub')) next.classList.toggle('has-items', hubParts(next).items.length > 0 || tallPage());
    setStamp(next);
    if (card) {
      if (usingKeys) card.focus({ preventScroll: true });
      reveal(card, hubParts(next).items, 'instant');
    } else window.scrollTo({ top: 0, behavior: 'instant' });   // straight to the top (the page's smooth scrolling would visibly scroll up mid-transition)
  }

  function emblemFor(screen) {
    const mode = screen.dataset.mode;
    Emblem.morphTo(emblemOf(mode));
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
      swap(next, mode, false, prev);
      Emblem.place(next);
      emblemFor(next);
    } else {
      const shared = pairs(prev, next);
      shared.forEach(([a, , n]) => name(a, n));
      const vt = document.startViewTransition(() => {
        shared.forEach(([a, b, n]) => { name(a, ''); name(b, n); });
        swap(next, mode, true, prev);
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
    if (usingKeys && prev && hubOf(prev) === next) { /* already on its card (swap) */ }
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
  // (Only between the two portfolios: the title screen and "About this site" aren't part of it.)
  const flip = () => {
    const mode = body.dataset.mode;
    if (mode !== 'engineering' && mode !== 'creative') return;
    location.hash = mode === 'engineering' ? 'creative' : 'engineering';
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

    // The viewer shows a frame: the photo, with its caption (alt text) in a box right under it.
    // fit() sizes the two together so they always fit the space above the buttons.
    const shape = (m) => {
      if (m.tagName === 'IFRAME') return 16 / 9;
      if (m.tagName === 'VIDEO') return m.videoWidth ? m.videoWidth / m.videoHeight : 16 / 9;
      const w = Number(m.getAttribute('width')) || m.naturalWidth, h = Number(m.getAttribute('height')) || m.naturalHeight;
      return w && h ? w / h : 1.5;
    };
    // A video tile opens a player: YouTube / Vimeo in their own player, a file in the browser's.
    // It only loads now, and it's thrown away (so it stops) when you move on or close.
    function player(btn) {
      const { embed, video, poster } = btn.dataset;
      let m;
      if (embed) {
        m = document.createElement('iframe');
        m.src = embed;
        m.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
        m.allowFullscreen = true;
      } else {
        m = document.createElement('video');
        m.src = video;
        if (poster) m.poster = poster;
        m.controls = true; m.autoplay = true; m.playsInline = true;
        m.addEventListener('loadedmetadata', fit, { once: true });   // now its real shape is known
      }
      m.className = 'visual';
      m.title = btn.getAttribute('aria-label').replace(/^Play video: /, '');
      return m;
    }
    function fit() {
      const frame = fig.firstElementChild;
      if (!frame) return;
      const media = frame.firstElementChild, capEl = frame.querySelector('.lb-caption');
      const W = fig.clientWidth, H = fig.clientHeight, r = shape(media);
      let w = Math.min(W, H * r);
      for (let n = 0; n < 3; n++) {   // the caption's height depends on its width, and the other way round
        if (capEl) capEl.style.width = `${Math.max(w, Math.min(W, 260))}px`;
        w = Math.min(W, Math.max(40, H - (capEl ? capEl.offsetHeight : 0)) * r);
      }
      media.style.width = `${w}px`;
      media.style.height = `${w / r}px`;
    }
    addEventListener('resize', () => { if (dlg.open) fit(); });

    // Stop any video in the viewer for good (a removed video would otherwise keep playing),
    // and let the background music know it can come back
    function stopMedia() {
      for (const v of fig.querySelectorAll('video')) { v.pause(); v.removeAttribute('src'); v.load(); }
      for (const f of fig.querySelectorAll('iframe')) f.src = 'about:blank';
      document.dispatchEvent(new Event('media-stopped'));
    }

    // Full-screen versions of photos, fetched (and decoded) ahead of time, so they're ready
    // before they're shown. Key: the photo's srcset (or src).
    const big = new Map();
    function warm(img) {
      if (!img || img.tagName !== 'IMG') return null;
      const set = img.getAttribute('srcset'), key = set || img.getAttribute('src');
      if (!key) return null;
      if (!big.has(key)) {
        const pre = new Image();
        if (set) { pre.sizes = '100vw'; pre.srcset = set; }   // the size the viewer will ask for
        pre.src = img.getAttribute('src');
        big.set(key, pre.decode().then(() => pre, () => pre));
        if (big.size > 40) big.delete(big.keys().next().value);
      }
      return big.get(key);
    }
    const warmZoom = (btn) => btn && !btn.matches('.zoom-video') && warm(btn.querySelector('img.visual'));

    function fill(dir) {
      stopMedia();
      let copy;
      if (list[i].matches('.zoom-video')) copy = player(list[i]);
      else {
        const shown = list[i].querySelector('.visual');
        copy = shown.cloneNode(true);
        copy.classList.remove('detail-cover');
        copy.removeAttribute('loading');
        const set = shown.getAttribute?.('srcset');
        if (set && shown.complete && shown.naturalWidth && shown.currentSrc) {
          // Start with the copy already on the page (loaded and decoded: no blank moment),
          // then switch to the sharp full-screen one once it's fully ready
          copy.removeAttribute('srcset');
          copy.removeAttribute('sizes');
          copy.decoding = 'sync';
          copy.src = shown.currentSrc;
          warm(shown).then(() => { if (copy.isConnected) { copy.sizes = '100vw'; copy.srcset = set; } });
        } else if (set) copy.sizes = '100vw';   // not loaded yet: its blurred copy shows until it arrives
      }
      const frame = document.createElement('div');
      frame.className = 'lb-frame';
      frame.append(copy);
      // Caption: the photo's alt text (coverAlt, or alt on a gallery photo), if it has one
      const text = list[i].dataset.caption || '';
      if (text) {
        const capEl = document.createElement('p');
        capEl.className = 'lb-caption';
        capEl.setAttribute('aria-hidden', 'true');   // screen readers already get it as the photo's alt
        capEl.textContent = text;
        frame.append(capEl);
      }
      fig.replaceChildren(frame);
      fit();
      if (copy.tagName === 'IMG' && !copy.getAttribute('width') && !copy.complete) copy.addEventListener('load', fit, { once: true });
      count.textContent = `${i + 1} / ${list.length}`;
      // get the photos on either side ready, so ← → are instant
      if (list.length > 1) { warmZoom(list[(i + 1) % list.length]); warmZoom(list[(i - 1 + list.length) % list.length]); }
      dlg.classList.toggle('single', list.length < 2);
      if (dir) replay(fig, dir > 0 ? 'slide-next' : 'slide-prev', 350);
    }
    function open(btn) {
      opener = btn;
      list = [...btn.closest('.screen').querySelectorAll('.zoom')];
      i = list.indexOf(btn);
      const go = () => { dlg.showModal(); fill(0); dlg.querySelector('.lb-close').focus(); hints(); };
      if (!canFlow) return go();
      zoomFlow(btn, () => { go(); return fig.firstElementChild.firstElementChild; });   // the photo itself flies
    }
    // Only the photo moves in these transitions (.vt-zoom switches off every other shared part)
    function zoomFlow(from, update, out) {
      const root = document.documentElement;
      root.classList.add('vt-zoom');
      root.classList.toggle('vt-zoom-out', !!out);
      from.classList.add('vt-hero');
      const vt = document.startViewTransition(() => {
        from.classList.remove('vt-hero');
        update().classList.add('vt-hero');
      });
      vt.finished.finally(() => {
        root.classList.remove('vt-zoom', 'vt-zoom-out');
        document.querySelectorAll('.vt-hero').forEach((el) => el.classList.remove('vt-hero'));
      });
    }
    function close() {
      if (!dlg.open || closing) return;
      closing = true;
      Sound.play('back');
      const back = list[i] || opener;
      const done = () => {
        dlg.close(); closing = false;
        stopMedia();
        fig.replaceChildren();
        back.focus({ preventScroll: true });
        // closed on a different photo than you opened? bring that one into view (straight away,
        // so the photo flies back to the right spot)
        if (!inView(back)) back.scrollIntoView({ block: 'center', behavior: 'instant' });
        hints();
      };
      if (!canFlow) return done();
      zoomFlow(fig.firstElementChild.firstElementChild, () => { done(); return back; }, true);
    }
    const step = (d) => { if (list.length < 2) return; i = (i + d + list.length) % list.length; fill(d); Sound.play('move'); };

    document.addEventListener('click', (e) => {
      const z = e.target.closest('.zoom');
      if (z) open(z);
      // a work's Watch button plays its main video (the first video tile)
      else if (e.target.closest('[data-play]')) { const v = current.querySelector('.zoom-video'); if (v) open(v); }
    });
    dlg.querySelector('.lb-close').addEventListener('click', close);
    dlg.querySelector('.lb-prev').addEventListener('click', () => step(-1));
    dlg.querySelector('.lb-next').addEventListener('click', () => step(1));
    fig.addEventListener('click', (e) => { if (e.target === fig) close(); });   // beside the photo
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });   // the dark area around
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });    // Esc

    // Phones: swipe the photo left/right for the next/previous one, or down to close.
    // The photo follows the finger; a short swipe springs back. Two fingers = pinch zoom, left alone.
    let sx = 0, sy = 0, dx = 0, dy = 0, swiping = false;
    fig.addEventListener('touchstart', (e) => {
      // (not on a video: its own controls need the finger)
      swiping = e.touches.length === 1 && !e.target.closest('video') && (!window.visualViewport || visualViewport.scale < 1.05);
      if (!swiping) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = dy = 0;
    }, { passive: true });
    fig.addEventListener('touchmove', (e) => {
      if (!swiping) return;
      if (e.touches.length > 1) { swiping = false; return; }
      dx = e.touches[0].clientX - sx; dy = e.touches[0].clientY - sy;
      const img = fig.firstElementChild;
      if (!img) return;
      const sideways = Math.abs(dx) > Math.abs(dy);
      img.style.transition = 'none';
      img.style.translate = sideways ? `${list.length > 1 ? dx : dx * .25}px 0` : `0 ${Math.max(0, dy)}px`;
      img.style.opacity = sideways ? '' : String(Math.max(.4, 1 - Math.max(0, dy) / 500));
    }, { passive: true });
    const endSwipe = () => {
      if (!swiping) return;
      swiping = false;
      const img = fig.firstElementChild;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) && list.length > 1) { step(dx < 0 ? 1 : -1); return; }
      if (dy > 90 && dy > Math.abs(dx)) { close(); return; }
      if (img) { img.style.transition = 'translate .2s var(--ease), opacity .2s'; img.style.translate = ''; img.style.opacity = ''; }
    };
    fig.addEventListener('touchend', endSwipe);
    fig.addEventListener('touchcancel', endSwipe);

    // ← → also move the highlight to the matching button (one lit button at a time;
    // Enter then presses it again). The button gives a little kick so the press shows.
    const flash = (sel) => { const btn = dlg.querySelector(sel); btn.focus(); replay(btn, 'flash', 320); };

    // Get photos ready before they're needed: a photo you highlight or point at (its full-screen
    // version), and the page behind a card or tile you highlight or point at (its cover)
    let warmTimer = 0;
    function warmFor(el) {
      const z = el?.closest?.('.zoom');
      if (z) { warmZoom(z); return; }
      const a = el?.closest?.('a.card, a.tile');
      const cover = a && screens.get(a.getAttribute('href').slice(1))?.querySelector('img.detail-cover');
      if (cover && cover.loading !== 'eager') { cover.loading = 'eager'; cover.decode().catch(() => {}); }
    }
    addEventListener('pointerover', (e) => { clearTimeout(warmTimer); const t = e.target; warmTimer = setTimeout(() => warmFor(t), 120); });
    addEventListener('focusin', (e) => warmFor(e.target));

    return {
      isOpen: () => dlg.open,
      many: () => list.length > 1,
      key(e) {
        // Using the video player itself: its keys are its own (arrows seek, space pauses); Esc / C still close
        if (e.target.closest?.('video')) {
          if (((e.key === 'c' || e.key === 'C') && shortcuts) || e.key === 'Escape') { e.preventDefault(); close(); }
          return;
        }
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
  // Scrolled down? (phones use it to tuck the section stamp away and give the top bar a backing)
  let scrollTick = false;
  addEventListener('scroll', () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => { scrollTick = false; body.classList.toggle('scrolled', scrollY > 40); });
  }, { passive: true });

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
  // Scroll an item into view: the first row of a list goes to the very top of the page,
  // the last row to the very bottom (so the footer shows), anything else just far enough.
  // how = 'instant' to jump straight there (used while a screen is being swapped in).
  function reveal(el, list, how = behavior()) {
    if (list && list.length > 1) {
      const rects = list.map((x) => x.getBoundingClientRect());
      const r = el.getBoundingClientRect();
      if (r.top <= Math.min(...rects.map((x) => x.top)) + 4) return scrollTo({ top: 0, behavior: how });
      if (r.bottom >= Math.max(...rects.map((x) => x.bottom)) - 4) return scrollTo({ top: document.documentElement.scrollHeight, behavior: how });
    }
    el.scrollIntoView({ block: 'nearest', behavior: how });
  }
  const focusItem = (el, list) => {
    if (!el) return;
    el.focus({ preventScroll: true });
    reveal(el, list);
  };
  // Project / work pages: everything the arrow keys can land on, in the order you see it:
  // the cover, the project's links, links in the write-up, then the gallery photos
  const detailItems = (screen) => {
    const q = (sel) => [...screen.querySelectorAll(sel)];
    return [...q('.zoom-cover'), ...q('.detail-head .links :is(a, button)'), ...q('.prose a'), ...q('.gallery .zoom'), ...q('.videos .zoom')];
  };

  // Where an item sits in the page's layout, ignoring tilts, lifts and wobbles (CSS transforms),
  // so a highlighted or tilted tile still counts as being in its own row
  function layoutBox(el) {
    let x = 0, y = 0;
    for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y, cx: x + el.offsetWidth / 2 };
  }
  // ↑↓ in a list or grid: the next row that way (rows = items whose tops line up), at the item
  // closest across. Worked out from the layout at the moment of the key press, so it follows
  // however many tiles fit in a row at the current window size.
  // ←→: the next item in the same row (nothing if it's the row's end)
  function alongRow(from, items, dx) {
    const a = layoutBox(from);
    let best = null, bd = Infinity;
    for (const it of items) {
      if (it === from || !it.offsetParent) continue;
      const b = layoutBox(it), d = (b.cx - a.cx) * dx;
      if (Math.abs(b.y - a.y) <= 6 && d > 4 && d < bd) { best = it; bd = d; }
    }
    return best;
  }
  function rowBeyond(from, items, dy) {
    const a = layoutBox(from);
    const others = items.filter((it) => it !== from && it.offsetParent).map((it) => ({ it, b: layoutBox(it) }));
    const ahead = others.filter(({ b }) => (b.y - a.y) * dy > 6);
    if (!ahead.length) return null;
    const rowY = dy > 0 ? Math.min(...ahead.map(({ b }) => b.y)) : Math.max(...ahead.map(({ b }) => b.y));
    const row = ahead.filter(({ b }) => Math.abs(b.y - rowY) <= 6);
    return row.reduce((p, q) => (Math.abs(q.b.cx - a.cx) < Math.abs(p.b.cx - a.cx) ? q : p)).it;
  }

  // Key legend: only the keys that do something right now. (Esc works wherever C does.)
  const keysEl = document.querySelector('.keys');
  function hints(screen = current) {
    if (!screen) return;
    let list;
    if (settingsOpen()) list = [['↑↓', 'Move'], ['Enter', 'Toggle'], ['C', 'Close']];
    else if (Viewer.isOpen()) list = Viewer.many() ? [['←', 'Prev'], ['→', 'Next'], ['C', 'Close']] : [['C', 'Close']];
    else if (screen.classList.contains('detail')) {
      const items = detailItems(screen);
      const on = document.activeElement;
      const onZoom = on?.matches?.('.zoom');
      list = [];
      if (items.length) list.push(['↑↓', tallPage() ? 'Move / Scroll' : 'Move']);
      else if (tallPage()) list.push(['↑↓', 'Scroll']);
      if (items.length > 1) list.push(['←→', 'Move']);
      if (onZoom) list.push(['Enter', 'Expand']);
      else if (items.includes(on)) list.push(['Enter', 'Open']);
      list.push(['C', 'Back'], ['Q', 'Switch']);
    }
    else if (!screen.classList.contains('hub')) list = [['↑↓', 'Select'], ['Enter', 'Open']];
    else if (screen.querySelector('.hub-main').contains(document.activeElement)) {
      const on = document.activeElement;
      list = on.matches('.panel')
        ? [['↑↓', 'Scroll'], ['C', 'Menu'], ['Q', 'Switch']]    // reading a section with nothing to pick
        : [['←↑↓→', 'Move'], ['Enter', on.matches('.sort') ? 'Sort' : on.matches('.filter') ? 'Filter' : 'Open'], ['C', 'Menu'], ['Q', 'Switch']];
    } else {
      list = [['↑↓', 'Section']];
      if (hubParts(screen).items.length) list.push(['→', 'Browse']);
      else if (tallPage()) list.push(['→', 'Read']);
      list.push(['Q', 'Switch'], ['C', 'Title']);
    }
    // Q only switches between the two portfolios
    if (body.dataset.mode === 'site') list = list.filter(([k]) => k !== 'Q');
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

  // Holding a key down: arrows keep moving, but at a steady pace (about 7 steps a second);
  // every other key (Enter, Q, C, S, Esc ...) acts once per press. Runs before everything else.
  let lastRepeat = 0;
  addEventListener('keydown', (e) => {
    if (!e.repeat || e.target.closest?.('input, textarea, select')) return;
    const arrow = e.key.startsWith('Arrow');
    const now = performance.now();
    if (arrow && now - lastRepeat >= 140) { lastRepeat = now; return; }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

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
      // ↑↓ go through everything you can pick, in reading order, a row at a time. If the next one
      //    is far down a long write-up, the page scrolls a step first so you can read on the way.
      // ← → move along a row (links), or to the previous / next photo. Enter opens it.
      const items = detailItems(current);
      const zooms = items.filter((x) => x.matches('.zoom'));
      const on = items.includes(document.activeElement) ? document.activeElement : null;
      const vert = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0;
      const horiz = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0;
      if (vert) {
        e.preventDefault();
        // Rows, in reading order: the project's links share a row, and so do the photos (and videos)
        // that sit side by side on screen; everything else (the cover, each link in the write-up)
        // is a row of its own.
        const rows = [];
        const top = (el) => layoutBox(el).y;
        for (const it of items) {
          const last = rows[rows.length - 1]?.at(-1);
          const sameRow = last && (
            (last.closest('.links') && last.parentElement === it.parentElement) ||
            (it.closest('.gallery, .videos') && last.closest('.gallery, .videos') === it.closest('.gallery, .videos') && Math.abs(top(last) - top(it)) < 12));
          if (sameRow) rows[rows.length - 1].push(it); else rows.push([it]);
        }
        // in a row of photos, the one most directly above / below (by the middle of each)
        const mid = (el) => layoutBox(el).cx;
        const under = (row, from) => row.reduce((a, b) => (Math.abs(mid(b) - mid(from)) < Math.abs(mid(a) - mid(from)) ? b : a));
        let n = null;
        if (on) {
          const row = rows[rows.findIndex((x) => x.includes(on)) + vert];
          // a row of links starts from its first link; a row of photos from the one in line with you
          if (row) n = row[0].closest('.links') ? row[0] : under(row, on);
          // past the last / first: loop round to the other end
          else if (items.length > 1) { focusItem(vert > 0 ? items[0] : items[items.length - 1], items); return; }
        } else {
          const seen = items.filter(inView);
          n = vert > 0 ? seen[0] : seen[seen.length - 1];
        }
        const reach = innerHeight * .45;   // one scroll step
        const close = n && (vert > 0 ? n.getBoundingClientRect().top < innerHeight - 70 + reach : n.getBoundingClientRect().bottom > 90 - reach);
        if (close) focusItem(n, items);
        else if (n || tallPage()) {
          // nothing near enough: scroll on (to the very top / bottom once there's nothing left to pick)
          if (n) scrollStep(vert);
          else if (vert > 0) scrollBottom();
          else scrollTop();
        }
      } else if (horiz && on) {
        e.preventDefault();
        // one step at a time through everything, in the same order as ↑↓ (links included), looping round
        const n = items[(items.indexOf(on) + horiz + items.length) % items.length];
        if (n !== on) focusItem(n, items);
      } else if (horiz && items.length && k === 'ArrowRight') {
        // nothing picked yet: start on the cover (or the first photo in view), else the first thing in view
        e.preventDefault();
        focusItem(zooms.find(inView) || items.find(inView) || items[0], items);
      } else if (back || k === 'Backspace' || (k === 'ArrowLeft' && !on)) {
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
      // along the filter row (All / … / Newest first), ← → go button to button
      const row = dir[0] && document.activeElement.closest('.filters');
      const sib = row && [...row.querySelectorAll('.filter')][[...row.querySelectorAll('.filter')].indexOf(document.activeElement) + dir[0]];
      // ↑↓ go to the next row that way (even if it isn't straight above / below, like the filter row
      // over a wide card), at the item closest across; only past the top / bottom row does it loop round
      const next = sib || (dir[1] ? rowBeyond(document.activeElement, items, dir[1]) : alongRow(document.activeElement, items, dir[0]));
      if (next) focusItem(next, items);
      else if (k === 'ArrowLeft') { Sound.play('back'); selTab.focus({ preventScroll: true }); scrollTop(); }
      // nothing further that way: wrap round (bottom of the list ↔ top)
      else if (dir[0] === 0 && items.length > 1) focusItem(dir[1] > 0 ? items[0] : items[items.length - 1], items);
      else if (dir[0] === 0) scrollStep(dir[1]);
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
      // Phones: the section you're leaving slides out (to the left) while the new one comes in,
      // instead of vanishing at once
      const leaving = animate && phone.matches && !reduced ? hub.querySelector('.panel:not([hidden])') : null;
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        const panel = hub.querySelector(`[data-panel="${t.dataset.tab}"]`);
        panel.hidden = !on;
        if (on && animate) replay(panel, 'enter', 1000, true);
      });
      if (leaving && leaving.hidden) {
        clearTimeout(leaving._out);
        leaving.hidden = false;
        leaving.inert = true;
        leaving.classList.add('panel-out');
        leaving._out = setTimeout(() => {
          leaving.classList.remove('panel-out');
          leaving.inert = false;
          leaving.hidden = !tabs.some((t) => t.dataset.tab === leaving.dataset.panel && t.getAttribute('aria-selected') === 'true');
        }, 240);
      }
      if (animate) { Sound.play(byKeys ? 'move' : 'ok'); scrollTop(); setStamp(hub); hints(hub); zone(); announce(hub); }
      // Phones: the tabs are one sideways-scrolling row, so bring the chosen one into view
      if (phone.matches) list.scrollTo({ left: tab.offsetLeft - 16, behavior: behavior() });
    };
    tabs.forEach((t) => t.addEventListener('click', (e) => open(t, true, e.detail === 0 && usingKeys)));
    open(tabs[0], false);
    // Phones: swipe sideways across a section to go to the next / previous tab
    const main = hub.querySelector('.hub-main');
    let sx = 0, sy = 0, st = 0;
    main.addEventListener('touchstart', (e) => {
      st = e.touches.length === 1 && !e.target.closest('iframe, video') ? performance.now() : 0;
      if (st) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    main.addEventListener('touchend', (e) => {
      if (!st || performance.now() - st > 600 || (window.visualViewport && visualViewport.scale > 1.05)) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') + (dx < 0 ? 1 : -1);
      if (tabs[i]) open(tabs[i], true, false);
    });
  }

  // Filters (Works: All / Photo / Film ...; Projects: All / Software / Electrical) and the
  // Newest first / Oldest first switch. An item can be of several kinds (data-kind="software electrical").
  for (const group of document.querySelectorAll('.filters')) {
    const panel = group.closest('.panel');
    const list = panel.querySelector('.grid, .cards');
    const renumber = () => {
      let n = 0;
      [...list.children].forEach((it, j) => {
        if (it.style.getPropertyValue('--tilt')) it.style.setProperty('--tilt', `${j % 2 ? 1.2 : -1.2}deg`);
        if (!it.hidden) it.style.setProperty('--i', n++);
      });
      replay(list, 'refilter', 900);
    };
    group.addEventListener('click', (e) => {
      const s = e.target.closest('[data-sort]');
      if (s) {
        const old = s.dataset.sort === 'new';
        s.dataset.sort = old ? 'old' : 'new';
        s.textContent = old ? 'Oldest first' : 'Newest first';
        s.setAttribute('aria-label', old ? 'Order: oldest first (press for newest first)' : 'Order: newest first (press for oldest first)');
        const key = old ? 'old' : 'new';
        const had = list.contains(document.activeElement) ? document.activeElement : null;
        [...list.children].sort((a, b) => a.dataset[key] - b.dataset[key]).forEach((li) => list.append(li));
        if (had) had.focus({ preventScroll: true });   // moving an element drops its focus
        renumber();
        return;
      }
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      group.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      const f = b.dataset.filter;
      for (const it of list.children) it.hidden = f !== 'all' && !(it.dataset.kind || '').split(' ').includes(f);
      renumber();
    });
  }

  // Links to other sites open in a new tab (this page, mail and downloads stay as they are)
  for (const a of document.querySelectorAll('a[href]')) {
    let u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch { continue; }
    if (/^https?:$/.test(u.protocol) && u.origin !== location.origin && !a.hasAttribute('download')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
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
      // No previews on touch screens: a tap opens the work, so the clip would only cost data
      if (!tile || !tile.dataset.preview || reduced || touchOnly.matches) return;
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
     playing, and stops at once when the page is hidden (another tab or app, phone
     locked, browser closed); it comes back when you return. Browsers only allow sound
     after a tap, click or key press, so a saved "on" starts at the first one, and if a
     browser refuses to start it (phones after a while in the background), the next tap does.
     The volume goes through Web Audio, because phones (iPhone especially) ignore an
     audio element's own volume: fading by that never finished there, so the music kept playing. */
  const Music = (() => {
    const src = body.dataset.music;
    const level = Math.min(1, Math.max(0, Number(body.dataset.musicVolume) || .35));
    let audio = null, ctx = null, gain = null, on = false, unlocked = false, stopTimer = 0, fadeTimer = 0;
    const loud = () => [...document.querySelectorAll('video')].some((v) => !v.paused && !v.muted && v.volume > 0);
    const want = () => on && unlocked && !loud() && document.visibilityState === 'visible';
    function make() {
      audio = new Audio(src);
      audio.loop = true;
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        ctx = new AC();
        gain = ctx.createGain();
        gain.gain.value = 0;
        ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
      } catch { ctx = gain = null; audio.volume = 0; }
    }
    // Volume to `to` over `secs` (Web Audio, or the element's own volume where there's no Web Audio)
    function fadeTo(to, secs) {
      clearInterval(fadeTimer);
      if (gain) {
        const t = ctx.currentTime, g = gain.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(to, t + secs);
        return;
      }
      const from = audio.volume, start = performance.now();
      fadeTimer = setInterval(() => {
        const k = Math.min(1, (performance.now() - start) / (secs * 1000));
        audio.volume = from + (to - from) * k;
        if (k >= 1) clearInterval(fadeTimer);
      }, 40);
    }
    function halt() {   // stop now, no fade
      clearTimeout(stopTimer);
      clearInterval(fadeTimer);
      if (!audio) return;
      audio.pause();
      if (gain) { gain.gain.cancelScheduledValues(0); gain.gain.value = 0; } else audio.volume = 0;
    }
    function update() {
      if (!src) return;
      if (want()) {
        clearTimeout(stopTimer);
        if (!audio) make();
        if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
        if (audio.paused) {
          if (gain) { gain.gain.cancelScheduledValues(0); gain.gain.value = 0; } else audio.volume = 0;
          // refused (no tap yet, or the phone's browser wants a fresh one): the next tap tries again
          audio.play().then(() => { if (want()) fadeTo(level, .7); else halt(); }).catch(() => {});
        } else fadeTo(level, .4);
      } else if (audio && !audio.paused) {
        if (document.visibilityState !== 'visible') { halt(); return; }
        fadeTo(0, .35);
        clearTimeout(stopTimer);
        stopTimer = setTimeout(() => { if (!want()) halt(); }, 380);
      }
    }
    // Taps, clicks and keys are what let a page play sound (on phones a tap counts when the finger lifts)
    const gesture = () => {
      unlocked = true;
      if (on && (!audio || audio.paused || (ctx && ctx.state !== 'running'))) update();
    };
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, gesture, true);
    // Media events don't bubble, so listen in the capture phase for every <video>
    for (const ev of ['play', 'pause', 'ended', 'volumechange']) document.addEventListener(ev, (e) => { if (e.target.tagName === 'VIDEO') update(); }, true);
    document.addEventListener('visibilitychange', update);
    addEventListener('pagehide', halt);                                   // leaving or closing the page
    addEventListener('pageshow', (e) => { if (e.persisted) update(); });  // back again from the browser's cache
    document.addEventListener('media-stopped', update);   // the viewer closed or moved off a video
    return { set(v) { on = v; if (!on) { clearTimeout(stopTimer); } update(); }, get on() { return on; }, has: !!src };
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
      slot.replaceChildren(Emblem.snapshot(body.dataset.mode === 'home' ? sel : emblemOf(body.dataset.mode)));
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
      Emblem.set(emblemOf(body.dataset.mode));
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
  // Phones get a shorter minimum (they are often on slower connections; no need to wait longer)
  const MIN_MS = phone.matches ? 600 : 900, MAX_MS = phone.matches ? 2200 : 3000;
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
