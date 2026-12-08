// Screen switching, transitions, menus and filters.
// Every screen is a <section data-screen="name">; a link to #name opens it.
{
  const body = document.body;
  const screens = new Map([...document.querySelectorAll('[data-screen]')].map((s) => [s.dataset.screen, s]));
  const wipe = document.querySelector('.wipe');
  const stamp = document.querySelector('.stamp');
  const switchBtn = document.getElementById('switch');
  const label = switchBtn.querySelector('.switch-to');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
  const names = { engineering: 'Creative', creative: 'Engineering' };
  let current = null;
  let busy = false;

  // Number the items of every list so CSS can bring them in one by one
  const LISTS = '.tabs, .cards, .timeline, .skills, .grid, .gallery, .meta, .filters, .links, .home-menu';
  for (const list of document.querySelectorAll(LISTS)) {
    [...list.children].forEach((el, i) => el.style.setProperty('--i', i));
  }

  // Replay an entrance animation on an element
  const replay = (el, cls = 'enter', ms = 1400) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove(cls), ms);
  };

  // Section stamp in the bottom-right corner, in cut-out letters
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

  async function show(name, first) {
    const next = screens.get(name) || screens.get('home');
    if (!next || next === current || busy) return;
    const mode = next.dataset.mode;
    const modeChange = !first && mode !== body.dataset.mode;
    busy = true;

    // 1. Old screen snaps out (and the shard sweeps in, when changing portfolio)
    if (current) current.classList.add('leave');
    if (modeChange) {
      wipe.className = 'wipe in';
      await wait(500);
    } else if (current) {
      await wait(200);
    }

    // 2. Swap screens behind the shard
    if (current) current.classList.remove('on', 'enter', 'leave');
    body.dataset.mode = mode;
    label.textContent = names[mode] ? 'Switch to ' + names[mode] : 'Switch';
    next.classList.add('on');
    // When the shard is sweeping off, hold the entrance a moment so it plays in view
    next.style.setProperty('--d0', modeChange ? '.2s' : '0s');
    replay(next);
    setStamp(next);
    window.scrollTo(0, 0);
    current = next;

    // 3. Shard sweeps off while the new screen builds itself
    if (modeChange) {
      wipe.className = 'wipe out';
      await wait(520);
      wipe.className = 'wipe';
    }
    busy = false;
    const want = decodeURIComponent(location.hash.slice(1)) || 'home';
    if (want !== next.dataset.screen && screens.has(want)) show(want);
  }

  const route = (first) => show(decodeURIComponent(location.hash.slice(1)) || 'home', first);
  addEventListener('hashchange', () => route(false));

  // Switch button and Q key: jump to the other portfolio
  const flip = () => {
    location.hash = body.dataset.mode === 'engineering' ? 'creative' : 'engineering';
  };
  switchBtn.addEventListener('click', flip);

  // Title-screen menu: hover or arrow keys move the selection
  const picks = [...document.querySelectorAll('[data-pick]')];
  let sel = 0;
  const select = (i) => {
    sel = (i + picks.length) % picks.length;
    picks.forEach((p, j) => p.classList.toggle('sel', j === sel));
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
