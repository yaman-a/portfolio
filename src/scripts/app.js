// Screen switching, screen-to-screen transitions, the travelling emblem,
// menus and filters. Every screen is a <section data-screen="name">; a link
// to #name opens it.
{
  const body = document.body;
  const root = document.documentElement;
  const screens = new Map([...document.querySelectorAll('[data-screen]')].map((s) => [s.dataset.screen, s]));
  const stamp = document.querySelector('.stamp');
  const switchBtn = document.getElementById('switch');
  const label = switchBtn.querySelector('.switch-to');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canFlow = !!document.startViewTransition && !reduced;
  const names = { engineering: 'Creative', creative: 'Engineering' };
  let current = null;
  let busy = false;

  // Number the items of every list so CSS can bring them in one by one
  const LISTS = '.tabs, .cards, .timeline, .skills, .grid, .gallery, .meta, .filters, .links, .home-menu';
  for (const list of document.querySelectorAll(LISTS)) {
    [...list.children].forEach((el, i) => el.style.setProperty('--i', i));
  }

  // Replay a CSS entrance animation on an element
  const replay = (el, cls = 'enter', ms = 1400) => {
    el.classList.remove(cls);
    void el.offsetWidth;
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
      const from = t, start = performance.now(), dur = 750 * Math.abs(target - from);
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
    function place(screen, instant) {
      const slot = screen.querySelector('.emblem-slot');
      const r = slot && slot.offsetParent ? slot.getBoundingClientRect() : null;
      el.classList.toggle('still', !!instant);
      if (!r || !r.width) { el.style.opacity = 0; return; }
      el.style.left = `${r.left + scrollX}px`;
      el.style.top = `${r.top + scrollY}px`;
      el.style.width = `${r.width}px`;
      el.style.opacity = 1;
    }

    draw(0);
    return { morphTo, place, set: (v) => { t = v; draw(v); } };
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

  function swap(next, mode) {
    if (current) current.classList.remove('on', 'enter');
    body.dataset.mode = mode;
    body.dataset.view = next.classList.contains('detail') ? 'detail' : next.classList.contains('hub') ? 'hub' : 'home';
    label.textContent = names[mode] ? 'Switch to ' + names[mode] : 'Switch';
    next.classList.add('on');
    replay(next);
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

    if (first || !canFlow) {
      swap(next, mode);
      Emblem.place(next, first);
      emblemFor(next);
    } else {
      const shared = pairs(prev, next);
      shared.forEach(([a, , n]) => name(a, n));
      root.classList.add('vt');
      const vt = document.startViewTransition(() => {
        shared.forEach(([a, b, n]) => { name(a, ''); name(b, n); });
        swap(next, mode);
        Emblem.place(next);
        emblemFor(next);
      });
      try { await vt.finished; } catch { /* skipped */ }
      shared.forEach(([, b]) => name(b, ''));
      root.classList.remove('vt');
    }
    current = next;
    busy = false;
    const want = decodeURIComponent(location.hash.slice(1)) || 'home';
    if (want !== next.dataset.screen && screens.has(want)) show(want);
  }

  const route = (first) => show(decodeURIComponent(location.hash.slice(1)) || 'home', first);
  addEventListener('hashchange', () => route(false));
  addEventListener('resize', () => current && Emblem.place(current, true));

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
    picks.forEach((p, j) => p.classList.toggle('sel', j === sel));
    if (body.dataset.mode === 'home') Emblem.morphTo(sel);
  };
  picks.forEach((p, i) => {
    p.addEventListener('mouseenter', () => select(i));
    p.addEventListener('focus', () => select(i));
  });
  select(0);

  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const mode = body.dataset.mode;
    if (mode === 'home') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(sel + (e.key === 'ArrowDown' ? 1 : -1)); }
      else if (e.key === 'Enter' && !e.target.closest('a, button')) { picks[sel].click(); }
    } else if (e.key === 'q' || e.key === 'Q') {
      flip();
    } else if (e.key === 'Escape') {
      const back = current.querySelector('.back');
      location.hash = back ? back.getAttribute('href').slice(1) : 'home';
    }
  });

  // Hub tabs (Projects / Experience / ...)
  for (const list of document.querySelectorAll('.tabs')) {
    const tabs = [...list.querySelectorAll('[data-tab]')];
    const hub = list.closest('.hub');
    const open = (tab, animate) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        const panel = hub.querySelector(`[data-panel="${t.dataset.tab}"]`);
        panel.hidden = !on;
        if (on && animate) replay(panel);
      });
      if (animate) setStamp(hub);
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => open(t, true));
      t.addEventListener('keydown', (e) => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        n.focus();
        open(n, true);
      });
    });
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
      items.forEach((it) => { it.hidden = b.dataset.filter !== 'all' && it.dataset.kind !== b.dataset.filter; });
      replay(panel);
    });
  }

  route(true);
}
