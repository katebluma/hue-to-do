/* Match: the screen, tiles and effects. The rules are in match-engine.js, the levels in match-levels.js.
   Uses the small helpers from game.js ($, el, store, buzz, ease...), so nothing here may run before Match.open(). */
const Match = (() => {
  const E = MatchEngine;
  const HUES = [
    { name: 'sun', a: '#ffe08a', b: '#ffa53d', deep: '#e07a00' }, { name: 'heart', a: '#ff9dbb', b: '#e8426b', deep: '#d42a58' },
    { name: 'leaf', a: '#a9e88c', b: '#35a878', deep: '#1f8a5f' }, { name: 'drop', a: '#8fd6ff', b: '#3f7df0', deep: '#2a63d8' },
    { name: 'moon', a: '#cbaaff', b: '#6f50e2', deep: '#5a3ad0' }];
  const RAINBOW = ['#ffd166', '#ff9a5a', '#ff6b8b', '#9fdc9a', '#e8a0b8', '#c86adf', '#4fd0c8', '#5a9cf5', '#6a5cff'];
  const TIPS = { h: ['Stripe', 'clears a row or column'], b: ['Burst', 'blows up what’s around it'], f: ['Butterfly', 'flies to a goal'], p: ['Hue tile', 'clears a whole colour'] };
  const PRAISE = ['', '', 'Lovely!', 'Radiant!', 'Glorious!', 'Hue-mongous!'];

  /* ---------- tile pictures: drawn once per size, then stamped. Units: a tile is 42 wide, a slot 48 ---------- */
  const shapes = {};
  const path = d => (shapes[d] ||= new Path2D(d));
  const ICONS = [null,
    'M12 20.5C5 15.6 2.8 12.4 2.8 8.9 2.8 6 5 4 7.5 4c1.9 0 3.5 1 4.5 2.7C13 5 14.6 4 16.5 4 19 4 21.2 6 21.2 8.9c0 3.500-2.200 6.700-9.200 11.600z',
    'M4 20C3 10 9 3.500 20.500 3.500 20.500 15 14 21 6.500 18.500L4 20z',
    'M12 2.500c3.600 4.400 6.800 8 6.800 12a6.800 6.800 0 0 1-13.600 0c0-4 3.200-7.600 6.800-12z',
    'M20.500 14.500A9 9 0 1 1 9.500 3.500a7.200 7.200 0 0 0 11 11z'];
  function icon(x, k, size, color) {
    x.save(); x.scale(size / 24, size / 24); x.translate(-12, -12); x.fillStyle = x.strokeStyle = color;
    if (k) x.fill(path(ICONS[k]));
    else {
      x.beginPath(); x.arc(12, 12, 4.6, 0, 7); x.fill(); x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.moveTo(12 + Math.cos(a) * 7.6, 12 + Math.sin(a) * 7.6); x.lineTo(12 + Math.cos(a) * 9.4, 12 + Math.sin(a) * 9.4); }
      x.stroke();
    }
    x.restore();
  }
  const box = (x, s, r, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(-s / 2, -s / 2, s, s, r); x.fill(); };
  const slope = (x, a, b, r = 21) => { const g = x.createLinearGradient(-r, -r, r, r); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const fade = (c, a) => c + Math.round(a * 255).toString(16).padStart(2, '0');
  function halo(x, cx, cy, r, c, a) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, fade(c, a)); g.addColorStop(0.62, fade(c, a)); g.addColorStop(1, fade(c, 0));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  }
  const ARROW = 'M-26 0L-14.500-13.500Q-13-15-11-15H11Q13-15 14.500-13.500L26 0 14.500 13.500Q13 15 11 15H-11Q-13 15-14.500 13.500z';
  const WINGS = ['M2 3C3-13 12-23 21-21.500 28-20 26-4 19 1.500 14 5 7 5 2 3z', 'M2 3C9 2 18 4 19 10.500 20 18 12 22 7.500 17.500 4 14 2.500 9 2 3z', 'M8-3C10-11 15-16 19.500-15.500 22-13 20-6 16-3 13.500-1 10-1 8-3z'];
  const star = (R, r, turn = 0) => {
    const p = new Path2D();
    for (let i = 0; i < 20; i++) { const t = (i * Math.PI) / 10 - Math.PI / 2 + turn, z = i % 2 ? r : R; p.lineTo(Math.cos(t) * z, Math.sin(t) * z); }
    p.closePath(); return p;
  };
  function art(x, k, sp, f) {
    const H = HUES[k];
    x.lineJoin = x.lineCap = 'round';
    if (f) { // colour drained out
      const dark = night.matches;
      box(x, 42, 10, dark ? '#8d8072' : '#d9cfc0');
      if (f === 3) { box(x, 38, 8.5, dark ? '#4a4038' : '#93836f'); box(x, 30, 7, dark ? '#8d8072' : '#d9cfc0'); box(x, 22, 5.5, dark ? '#4a4038' : '#93836f'); box(x, 12, 3.5, dark ? '#8d8072' : '#d9cfc0'); }
      else if (f === 2) { box(x, 38, 8.5, dark ? '#655a4f' : '#b9ab98'); box(x, 24, 6, dark ? '#8d8072' : '#d9cfc0'); } else box(x, 24, 6, dark ? '#a39687' : '#e9e1d5');
    } else if (sp === 'g') { box(x, 46, 13, '#fff'); box(x, 43.5, 12, slope(x, '#ffc2dc', '#b9a8ff')); }
    else if (sp === 'p') {
      [['#ffc23d', -1, -1], ['#ff5a80', 1, -1], ['#2fcabf', -1, 1], ['#6a5cff', 1, 1]].forEach(([c, a, b]) => halo(x, a * 13, b * 13, 20, c, 0.8));
      box(x, 46, 12.5, '#fff');
      RAINBOW.forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.roundRect(((i % 3) - 1) * 13.4 - 6.2, (Math.floor(i / 3) - 1) * 13.4 - 6.2, 12.4, 12.4, 3.6); x.fill(); });
      x.fillStyle = 'rgba(255,255,255,.28)'; x.fill(path('M-19.600-12.500v-2.500a4.600 4.600 0 0 1 4.600-4.600h30a4.600 4.600 0 0 1 4.600 4.600v2.500q-19.600 6-39.200 0z'));
      x.fillStyle = '#fff'; for (const [a, b, r] of [[20, -20, 8], [-20.5, 19.5, 6]]) { x.beginPath(); x.moveTo(a, b - r); for (const [c, d] of [[r, 0], [0, r], [-r, 0], [0, -r]]) x.quadraticCurveTo(a, b, a + c, b + d); x.fill(); }
    } else if (sp === 'h' || sp === 'v') {
      halo(x, 0, 0, 30, H.b, 0.45);
      x.save(); if (sp === 'v') x.rotate(Math.PI / 2);
      x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(path(ARROW)); x.fillStyle = H.b; x.fill(path(ARROW));
      x.fillStyle = H.a; x.fill(path('M-14.200-9.500H14.200L17.600-5.200H-17.600z')); x.fill(path('M-17.600 5.200H17.600L14.200 9.500H-14.200z'));
      x.lineWidth = 3; x.stroke(path('M-17-5L-21.500 0-17 5M17-5L21.500 0 17 5')); x.restore();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 10.5, 0, 7); x.fill(); icon(x, k, 15, H.deep);
    } else if (sp === 'b') {
      halo(x, 0, 0, 33, H.b, 0.6);
      const s = star(24, 17); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(s); x.fillStyle = H.b; x.fill(s);
      x.fillStyle = H.a; x.fill(star(18.5, 13, Math.PI / 10));
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(0, 0, 12.5, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 10.5, 0, 7); x.fill(); icon(x, k, 15, H.deep);
    } else if (sp === 'f') {
      halo(x, 0, 2, 29, H.b, 0.4);
      for (const outline of [true, false]) for (const d of [-1, 1]) {
        x.save(); x.scale(d, 1);
        if (outline) { x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(path(WINGS[0])); x.stroke(path(WINGS[1])); }
        else {
          x.fillStyle = slope(x, H.a, H.b); x.fill(path(WINGS[0])); x.fillStyle = H.b; x.fill(path(WINGS[1]));
          x.fillStyle = 'rgba(255,255,255,.5)'; x.fill(path(WINGS[2])); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(12.5, 11.5, 2.6, 0, 7); x.fill();
        }
        x.restore();
      }
      x.strokeStyle = '#28231e'; x.lineWidth = 1.8; x.stroke(path('M-2-10C-3-17-6-20-9-21M2-10C3-17 6-20 9-21'));
      x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 1, 9.5, 0, 7); x.fill(); x.translate(0, 1); icon(x, k, 14, H.deep);
    } else {
      box(x, 42, 10, slope(x, H.a, H.b));
      x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.roundRect(-18, -18.5, 36, 15, 7); x.fill();
      icon(x, k, 23, 'rgba(255,255,255,.96)');
    }
  }
  const SPAN = 76; // room around a tile for its glow
  let sprites = {};
  function sprite(k, sp, f) {
    const key = f ? 'faded' + f : sp === 'p' || sp === 'g' ? sp : k + (sp || '');
    if (sprites[key]) return sprites[key];
    const P = Math.ceil((view.cell / 48) * SPAN * view.dpr), c = Object.assign(document.createElement('canvas'), { width: P, height: P }), x = c.getContext('2d');
    x.translate(P / 2, P / 2); x.scale(P / SPAN, P / SPAN); art(x, k, sp, f);
    return (sprites[key] = c);
  }

  /* ---------- state ---------- */
  let M = null, view = { w: 0, h: 0, dpr: 1, cell: 48, x: 0, y: 0 }, cv, ctx, ready = false;
  const solvedTo = () => store.get('match.done', 0); // how many levels are finished, in order
  /* best stars per level. A level finished before there were stars counts as 1. */
  const starsOf = i => store.get('match.stars', [])[i] || (i < solvedTo() ? 1 : 0);
  const starRow = (n, cls = '') => `<span class="stars ${cls}" aria-hidden="true">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 2.6c.7 0 1.200.4 1.500 1l2.200 4.600 5 .7c1.400.2 2 1.900.9 2.900l-3.600 3.500.9 5c.2 1.400-1.200 2.400-2.400 1.700L12 19.600l-4.500 2.400c-1.200.7-2.600-.3-2.400-1.700l.9-5-3.600-3.500c-1-1-.5-2.700.9-2.900l5-.7 2.200-4.600c.3-.6.8-1 1.500-1z"/></svg>`).join('')}</span>`;
  /* replaying an old level does not lose the board of the level you are on */
  const slot = n => (n < solvedTo() ? 'match.again' : 'match.board');
  let latest = null; // the level just played, so the journey opens there

  function setup() {
    if (ready) return; ready = true;
    cv = $('mboard'); ctx = cv.getContext('2d');
    addEventListener('resize', () => { if (M) { layout(); wake(); } });
    night.addEventListener('change', () => { if (M) { sprites = {}; M.base = null; wake(); } });
    const pad = $('mpad');
    pad.addEventListener('click', e => { if (e.target === pad && (!M || slotAt(e.clientX, e.clientY) === null)) e.preventDefault(); });
    pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', drag);
    for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { if (M) M.press = null; });
    cv.addEventListener('keydown', keys);
    $('mback').onclick = $('mleave').onclick = () => go('match');
    $('mrestart').onclick = () => { if (M && !M.over) begin(M.n); };
    $('magain').onclick = () => { if (M) begin(M.n); };
    $('mhint').onclick = () => { if (idle()) showHint(); };
    $('mnext').onclick = () => go(M.n + 1 < MATCHES.length ? `match/${M.n + 2}` : 'match');
    let again = false;
    $('lostGo').onclick = () => { again = true; $('lost').close(); };
    $('lost').addEventListener('close', () => { const retry = again; again = false; if (!M?.lost) return; if (retry) begin(M.n); else go('match'); });
  }

  /* ---------- the journey ---------- */
  function journey() {
    M = null; setup();
    const done = solvedTo(), W = Math.min(340, $('matchHome').clientWidth), gap = 124, X = i => W / 2 + Math.sin(i * 1.25) * (W / 2 - 72), Y = i => 58 + i * gap, H = Y(MATCHES.length - 1) + 78;
    const way = to => { let d = `M${X(0)} ${Y(0)}`; for (let i = 1; i <= to; i++) d += `C${X(i - 1)} ${Y(i - 1) + gap / 2} ${X(i)} ${Y(i) - gap / 2} ${X(i)} ${Y(i)}`; return d; };
    const last = MATCHES.length - 1;
    $('trail').style.height = H + 'px';
    $('trail').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="wayFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffc24a"/><stop offset=".5" stop-color="#ff6b8b"/><stop offset="1" stop-color="#6a5cff"/></linearGradient></defs><path class="way" d="${way(last)}"/><path class="gone" stroke="url(#wayFill)" d="${way(Math.min(done, last))}"/></svg>`;
    const list = el('ol');
    MATCHES.forEach((l, i) => {
      const li = el('li'), b = el('button', i < done ? 'past' : i === done ? 'now' : 'shut', i + 1), h = HUES[i % 5];
      li.style.left = X(i) + 'px'; li.style.top = Y(i) + 'px'; b.style.setProperty('--a', h.a); b.style.setProperty('--b', h.b);
      b.setAttribute('aria-label', `Level ${i + 1}${i < done ? `, finished, ${starsOf(i)} of 3 stars` : i > done ? ', locked' : ''}`);
      b.disabled = i > done; b.onclick = () => go(`match/${i + 1}`); li.append(b);
      if (i < done) b.insertAdjacentHTML('afterend', starRow(starsOf(i)));
      if (i === done) li.append(el('span', 'go', store.get('match.board', null)?.n === i ? 'Continue' : 'Play'));
      list.append(li);
    });
    $('trail').append(list);
    const total = MATCHES.reduce((sum, l, i) => sum + starsOf(i), 0);
    $('starTotal').innerHTML = starRow(3).replace(/<svg.*?<\/svg>/s, '').replace(/<svg.*?<\/svg>/s, '') + `<b>${total}</b>`;
    $('starTotal').setAttribute('aria-label', `${total} of ${MATCHES.length * 3} stars`);
    const to = latest === null || latest === done - 1 ? Math.min(done, last) : latest; latest = null;
    list.children[to].scrollIntoView({ block: 'center' });
    if (to < 3) scrollTo(0, 0);
  }

  function open(n) {
    setup();
    const i = n - 1;
    if (!MATCHES[i] || i > solvedTo()) return location.replace('#match');
    show('mgame');
    const saved = store.get(slot(i), null);
    begin(i, saved?.n === i && saved.map === MATCHES[i].map.join() && saved.S?.moves > 0 ? saved.S : null);
  }
  const save = () => store.set(M.slot, { n: M.n, map: M.level.map.join(), S: M.S });

  function begin(n, saved) {
    const level = MATCHES[n], S = saved || E.create(level, Math.floor(Math.random() * 2e9));
    latest = n;
    M = { n, level, S, slot: slot(n), prize: 0, T: 0, speed: 1, tiles: new Map(), glaze: [...S.glaze], jobs: [], sparks: [], fx: [], tokens: [], words: [], quake: 0,
      busy: true, over: false, lost: false, sel: null, cursor: null, press: null, hint: null, hintJob: 0, base: null, melt: 0, left: { ...S.goals }, moves: S.moves };
    $('prize').classList.remove('show'); $('mgame').classList.remove('won', 'skippable'); $('mdone').classList.remove('show'); $('mdone').inert = true;
    $('mtitle').textContent = $('mdoneName').textContent = `Level ${n + 1}`;
    $('mnext').textContent = n + 1 < MATCHES.length ? 'Next' : 'Journey';
    layout(); chips(); worth();
    S.at.forEach((t, i) => {
      if (!t) return;
      const [r, c] = rc(i), v = add(t, c, r);
      if (calm.matches) return;
      v.s = 0; tween(v, (c + r) * 28, 320, p => { v.s = back(p); });
    });
    later(calm.matches ? 0 : 640, () => { M.busy = false; remind(); });
    wake();
  }
  const rc = i => [Math.floor(i / M.S.cols), i % M.S.cols];
  const back = p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
  function add(t, x, y) {
    const v = { id: t.id, k: t.k, sp: t.sp, f: t.f, x, y, s: 1, a: 1, turn: 0, fit: 1, sx: 1, sy: 1, runs: [], z: t.sp ? 1 : 0 };
    M.tiles.set(t.id, v); return v;
  }

  function layout() {
    const b = $('mgame').getBoundingClientRect();
    const dpr = Math.min(3, devicePixelRatio || 1), top = 158, bottom = 96, { rows, cols } = M.S;
    const cell = Math.floor(Math.min((Math.min(b.width, 620) - 20) / cols, (b.height - top - bottom) / rows, 84));
    view = { w: b.width, h: b.height, dpr, cell, x: Math.round((b.width - cell * cols) / 2), y: Math.round(top + (b.height - top - bottom - cell * rows) / 2) };
    cv.width = Math.round(b.width * dpr); cv.height = Math.round(b.height * dpr);
    sprites = {}; M.base = null;
  }

  /* moves left and what is still to be cleared */
  function chips() {
    $('moves').textContent = M.moves; $('moves').parentElement.classList.toggle('few', M.moves <= 3 && !M.over);
    $('goals').replaceChildren(...Object.entries(M.left).map(([key, n]) => {
      const li = el('li'), c = el('canvas'), P = (c.width = c.height = 96), x = c.getContext('2d'), k = +key;
      x.translate(P / 2, P / 2); x.scale(P / 48, P / 48);
      art(x, k, key === 'glaze' ? 'g' : null, key === 'faded' ? 1 : 0);
      li.id = 'goal-' + key; li.append(c, el('b', '', n)); count(li, key, n); return li;
    }));
  }
  /* the stars you would get by finishing now */
  function worth() {
    const n = E.stars(M.level, M.moves); if (n === M.worth) return;
    const first = M.worth === undefined; M.worth = n;
    if (first) $('mworth').innerHTML = starRow(n);
    else [...$('mworth').querySelectorAll('svg')].forEach((s, i) => s.classList.toggle('on', i < n));
    $('mworth').setAttribute('aria-label', `${n} of 3 stars if you finish now`);
  }
  function count(li, key, n) {
    li.classList.toggle('met', n <= 0); li.lastElementChild.textContent = n > 0 ? n : '✓';
    li.setAttribute('aria-label', `${key === 'glaze' ? 'glaze' : key === 'faded' ? 'faded tiles' : HUES[key].name + ' tiles'}: ${n > 0 ? n + ' left' : 'done'}`);
  }
  function score(key) {
    const li = $('goal-' + key); if (!li || !(M.left[key] > 0)) return;
    count(li, key, --M.left[key]);
    if (!calm.matches) li.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 260);
  }

  /* ---------- the game clock: it stops with the page, and runs faster when skipping ---------- */
  const later = (ms, fn) => { M.jobs.push({ t: M.T + ms, fn }); wake(); };
  const wait = ms => new Promise(done => later(ms, done)); // forgotten along with M when the level is left
  const tween = (v, delay, dur, fn, end) => v.runs.push({ t: M.T + delay, dur, fn, end });

  /* ---------- playing back a move ---------- */
  const T = ms => (calm.matches ? ms * 0.6 : ms);
  async function playback(steps) {
    const me = M;
    for (const s of steps) {
      if (s.type === 'swap') await swapping(s.a, s.b);
      if (s.type === 'clear') await clearing(s);
      if (s.type === 'fall') await falling(s);
      if (s.type === 'mix') await mixing(s);
      if (s.type === 'place') await placing(s);
      if (M !== me) return;
    }
  }
  const at = i => { for (const v of M.tiles.values()) if (!v.gone && Math.round(v.x) === i % M.S.cols && Math.round(v.y) === Math.floor(i / M.S.cols)) return v; };
  function glide(v, i, delay, dur, curve = ease, end) {
    const x = v.x, y = v.y, [r, c] = rc(i);
    tween(v, delay, dur, p => { const q = curve(p); v.x = x + (c - x) * q; v.y = y + (r - y) * q; }, end);
  }
  async function swapping(a, b) {
    const A = at(a), B = at(b), z = A.z; A.z = 3;
    glide(A, b, 0, 170); glide(B, a, 0, 170); await wait(170); A.z = z;
  }
  async function refuse(a, b) {
    const A = at(a), B = at(b); M.busy = true;
    glide(A, b, 0, 130); glide(B, a, 0, 130); await wait(135);
    buzz([18, 40, 18]);
    glide(A, a, 0, 150); glide(B, b, 0, 150); await wait(155);
    M.busy = false; remind();
  }

  function clearing(s) {
    if (s.chain >= 2) praise(PRAISE[Math.min(s.chain, 5)]);
    const big = s.fx.length;
    buzz(big ? [30, 40, 30] : 16);
    for (const g of s.gone) {
      const v = M.tiles.get(g.id); if (!v) continue;
      v.gone = true;
      if (g.into !== null) { v.z = 2; glide(v, g.into, g.t, 170, ease); tween(v, g.t + 90, 90, p => { v.a = 1 - p; }, () => M.tiles.delete(v.id)); }
      else tween(v, g.t, 210, p => { v.s = p < 0.3 ? 1 + p * 0.6 : 1.18 * (1 - (p - 0.3) / 0.7); v.a = Math.min(1, 2.4 * (1 - p)); }, () => M.tiles.delete(v.id));
      later(g.t + 50, () => { shards(g.i, v.sp === 'p' ? RAINBOW : [HUES[v.k].a, HUES[v.k].b], big ? 6 : 8); if (v.sp !== 'p' && M.left[v.k] > 0) token(g.i, v.k, null, 0, v.k); });
    }
    for (const g of s.glaze) later(g.t + 60, () => { M.glaze[g.i] = 0; M.base = null; shards(g.i, ['#ffc2dc', '#b9a8ff', '#ffffff'], 5); token(g.i, 0, 'g', 0, 'glaze'); });
    for (const f of s.faded) later(f.t + 40, () => {
      const v = M.tiles.get(f.id); if (!v) return;
      shards(f.i, ['#d9cfc0', '#b9ab98', '#f1ebe0'], 9);
      if (f.left) { v.f = f.left; tween(v, 0, 260, p => { v.s = 1 + 0.16 * Math.sin(p * Math.PI); }); }
      else { v.gone = true; ring(f.i, '#ffffff', 0.9); tween(v, 0, 180, p => { v.s = 1 + p * 0.25; v.a = 1 - p; }, () => M.tiles.delete(v.id)); token(f.i, 0, null, 1, 'faded'); }
    });
    for (const t of s.turned) later(t.t, () => { const v = M.tiles.get(t.id); if (v) { v.sp = t.sp; v.z = 1; pop(v); } });
    for (const m of s.made) {
      later(150, () => { const [r, c] = rc(m.i), v = add(m.tile, c, r); v.s = 0; tween(v, 0, 300, p => { v.s = back(p) * (1 + 0.25 * Math.sin(p * Math.PI)); }); ring(m.i, m.tile.k >= 0 ? HUES[m.tile.k].b : '#c86adf', 1.1); buzz(24); tip(m.tile.sp); });
    }
    for (const f of s.fx) effect(f);
    return wait(s.end + (s.fx.length ? 300 : s.made.length ? 330 : 210));
  }
  const pop = v => tween(v, 0, 240, p => { v.s = 1 + 0.35 * Math.sin(p * Math.PI); });
  function tip(sp) {
    const key = sp === 'v' ? 'h' : sp, seen = store.get('match.tips', []);
    if (seen.includes(key) || M.over) return;
    store.set('match.tips', [...seen, key]); toast(...TIPS[key]);
  }

  const reached = tick => T(82) * tick ** 0.78; // later rows fall faster
  function falling(s) {
    let end = 0;
    for (const p of s.paths) {
      const first = p.path[0]; let v = M.tiles.get(p.id);
      if (p.tile) { v = add(p.tile, first[2], first[1]); v.a = 0; }
      if (!v) continue;
      const t0 = reached(first[0]), t1 = reached(p.path.at(-1)[0]), fresh = !!p.tile; end = Math.max(end, t1);
      tween(v, t0, t1 - t0, q => {
        const now = t0 + (t1 - t0) * q; let j = 1;
        while (j < p.path.length - 1 && reached(p.path[j][0]) < now) j++;
        const A = p.path[j - 1], B = p.path[j], a = reached(A[0]), e = clamp((now - a) / (reached(B[0]) - a || 1));
        v.y = A[1] + (B[1] - A[1]) * e; v.x = A[2] + (B[2] - A[2]) * e;
        if (fresh) v.a = clamp((v.y - first[1]) * 1.6);
      }, () => { v.a = 1; if (!calm.matches) tween(v, 0, 190, q => { const w = Math.sin(q * Math.PI) * (1 - q) * 0.26; v.sx = 1 + w; v.sy = 1 - w; }); });
    }
    return wait(end + 60);
  }
  async function mixing(s) {
    praise('Fresh mix!');
    const mid = [(M.S.rows - 1) / 2, (M.S.cols - 1) / 2];
    for (const t of s.to) { const v = M.tiles.get(t.id), x = v.x, y = v.y; tween(v, 0, 260, p => { const q = ease(p) * 0.75; v.x = x + (mid[1] - x) * q; v.y = y + (mid[0] - y) * q; v.s = 1 - 0.3 * q; }); }
    await wait(270);
    for (const t of s.to) { const v = M.tiles.get(t.id); v.k = t.k; v.sp = t.sp; glide(v, t.i, 0, 320, easeOut); tween(v, 0, 320, p => { v.s = 0.78 + 0.22 * p; }); }
    await wait(340);
  }
  function placing(s) {
    const gap = Math.min(130, 1100 / s.list.length), extra = s.moves - s.list.length;
    s.list.forEach((t, n) => later(n * gap, () => {
      const v = M.tiles.get(t.id); v.sp = t.sp; v.z = 1; pop(v); ring(t.i, HUES[v.k].b, 0.9); buzz(8);
      M.moves = Math.max(0, n === s.list.length - 1 ? 0 : s.moves - extra - n - 1); $('moves').textContent = M.moves;
    }));
    return wait(s.list.length * gap + 320);
  }

  /* ---------- effects ---------- */
  const mid = i => { const [r, c] = rc(i); return [view.x + (c + 0.5) * view.cell, view.y + (r + 0.5) * view.cell]; };
  function shards(i, colors, n) {
    if (calm.matches) return;
    const [x, y] = mid(i), u = view.cell / 48;
    for (let j = 0; j < n && M.sparks.length < 420; j++) {
      const a = Math.random() * 6.3, v = (60 + Math.random() * 170) * u;
      M.sparks.push({ x: x + Math.cos(a) * 9 * u, y: y + Math.sin(a) * 9 * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70 * u, r: Math.random() * 6, vr: Math.random() * 14 - 7, s: (3.5 + Math.random() * 7) * u, c: colors[j % colors.length], t: 0, life: 0.45 + Math.random() * 0.4 });
    }
  }
  const ring = (i, c, size) => M.fx.push({ type: 'ring', at: M.T, dur: 420, i, c, size });
  function effect(f) {
    const start = M.T + f.t;
    const dur = { beam: 460, burst: 440, fly: f.dur, reach: 0 }[f.type];
    if (f.type === 'reach') {
      const end = Math.max(0, ...f.hits.map(h => h.t)) + 260;
      f.hits.forEach((h, n) => later(h.t, () => { const v = at(h.i); if (v) pop(v); ring(h.i, RAINBOW[n % 9], 0.8); buzz(6); }));
      M.fx.push({ ...f, base: M.T, at: start, dur: Math.max(300, end - f.t) });
      later(end, () => { shake(5); });
      return;
    }
    M.fx.push({ ...f, at: start, dur });
    if (f.type === 'burst') later(f.t, () => shake(f.R > 1 ? 9 : 5));
    if (f.type === 'beam') later(f.t, () => shake(2.5));
    if (f.type === 'fly') later(f.t + f.dur, () => ring(f.to, HUES[f.k]?.b || '#fff', 1));
  }
  const shake = n => { if (!calm.matches) M.quake = Math.max(M.quake, n); };
  const praise = text => { M.words = [{ text, at: M.T }]; };
  /* a cleared goal piece flies up to its counter */
  function token(i, k, sp, f, key) {
    if (calm.matches || document.hidden) return score(key);
    const li = $('goal-' + key); if (!li) return;
    const b = li.firstElementChild.getBoundingClientRect(), g = $('mgame').getBoundingClientRect(), [x, y] = mid(i);
    M.tokens.push({ k, sp, f, key, x, y, tx: b.left - g.left + b.width / 2, ty: b.top - g.top + b.height / 2, at: M.T, dur: 520 + Math.random() * 160, side: Math.random() < 0.5 ? -1 : 1 });
  }

  /* ---------- making a move ---------- */
  const idle = () => M && !M.busy && !M.over;
  async function attempt(a, b) {
    if (!idle()) return;
    M.sel = null; quiet();
    const me = M, S = M.S;
    if (S.hole[b] || S.hole[a] || !S.at[a] || !S.at[b] || S.at[a].f || S.at[b].f) return nudge(S.at[a] && !S.at[a].f ? a : b);
    const steps = E.move(S, a, b);
    if (!steps) return refuse(a, b);
    M.busy = true; M.moves = S.moves; $('moves').textContent = S.moves; $('moves').parentElement.classList.toggle('few', S.moves <= 3);
    const win = E.won(S), lost = !win && S.moves <= 0; worth();
    if (win) {
      M.prize = E.stars(M.level, S.moves); M.spare = S.moves;
      const all = Array.from({ length: Math.max(solvedTo(), M.n + 1) }, (_, i) => starsOf(i)); all[M.n] = Math.max(all[M.n], M.prize);
      store.set('match.stars', all); store.set('match.done', all.length); store.set(M.slot, null);
    } else if (lost) store.set(M.slot, null); else save();
    if (win || lost) M.over = true;
    await playback(steps); if (M !== me) return;
    if (win || lost) { await wait(M.tokens.length ? 620 : 120); if (M !== me) return; }
    if (win) return finish();
    if (lost) return lose();
    $('mlive').textContent = `${S.moves} moves left. ` + Object.keys(S.goals).map(k => $('goal-' + k).getAttribute('aria-label')).join(', ');
    M.busy = false; remind();
  }
  function nudge(i) { const v = at(i); if (v) { const x = v.x; tween(v, 0, 260, p => { v.x = x + Math.sin(p * 18) * 0.06 * (1 - p); }, () => { v.x = x; }); } buzz(12); wake(); remind(); }

  function lose() {
    M.lost = true; buzz([40, 60, 40]);
    $('lostInfo').textContent = 'You were close. A new board is waiting.';
    const total = Object.values(E.aims(M.level)).reduce((a, b) => a + b, 0);
    const left = Object.values(M.S.goals).reduce((a, b) => a + b, 0);
    if (left / total > 0.3) $('lostInfo').textContent = 'Try making more special tiles. They clear the most.';
    $('lost').showModal();
  }
  async function finish() {
    const me = M;
    $('mgame').classList.add('won', 'skippable'); $('mlive').textContent = `Level ${M.n + 1} finished, ${M.prize} of 3 stars.`;
    praise('Beautiful!'); buzz([25, 70, 25, 70, 45]); M.skip = true;
    await wait(900); if (M !== me) return;
    M.speed = Math.max(M.speed, 1.35);
    await playback(E.finale(M.S)); if (M !== me) return;
    M.speed = 1; M.skip = false; $('mgame').classList.remove('skippable'); await wait(250); if (M !== me) return;
    M.melt = M.T; M.lookup = LEVELS.find(l => l.name === M.level.end) || LEVELS[0]; buzz(20);
    await wait(calm.matches ? 60 : 1250); if (M !== me) return;
    await award(); if (M !== me) return;
    $('mdone').inert = false; $('mdone').classList.add('show'); $('mnext').focus({ preventScroll: true, focusVisible: false });
  }

  /* the stars land one by one over the gradient */
  async function award() {
    const me = M, { prize, spare } = M, next = M.level.stars[prize - 1], moves = n => `${n} ${n === 1 ? 'move' : 'moves'}`;
    $('prizeStars').innerHTML = starRow(0);
    $('prizeText').textContent = prize === 3 ? `${moves(spare)} left` : `${spare ? moves(spare) : 'No moves'} left. ${next} gets you ${prize + 1} stars`;
    $('prize').classList.add('show');
    const list = [...$('prizeStars').querySelectorAll('svg')];
    for (let i = 0; i < prize; i++) {
      await wait(calm.matches ? 60 : i ? 330 : 420); if (M !== me) return;
      list[i].classList.add('on'); buzz(i === 2 ? [30, 40, 60] : 26);
      if (calm.matches) continue;
      const b = list[i].getBoundingClientRect(), g = $('mgame').getBoundingClientRect();
      for (let j = 0; j < (i === 2 ? 34 : 18); j++) { const a = Math.random() * 6.3, v = 110 + Math.random() * 250; M.sparks.push({ x: b.left - g.left + b.width / 2, y: b.top - g.top + b.height / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: a, vr: Math.random() * 14 - 7, s: 6 + Math.random() * 8, c: ['#ffd35c', '#ffffff', '#ff9d2e'][j % 3], t: 0, life: 0.6 + Math.random() * 0.5 }); }
    }
    await wait(calm.matches ? 60 : 380);
  }

  /* ---------- hints ---------- */
  function quiet() { M.hint = null; M.hintJob++; }
  function remind() { const n = ++M.hintJob, me = M; later(9000, () => { if (M === me && n === M.hintJob && idle() && M.sel === null) showHint(); }); }
  function showHint() { const best = E.rate(M.S)[0]; M.sel = null; M.hintJob++; if (best) { M.hint = { a: best.a, b: best.b, at: M.T }; $('mlive').textContent = `Hint: ${spot(best.a)}, swap with ${spot(best.b)}`; } wake(); }
  const spot = i => { const [r, c] = rc(i), t = M.S.at[i]; return `${t?.f ? 'faded tile' : t?.sp === 'p' ? 'hue tile' : t ? HUES[t.k].name : 'empty'} at row ${r + 1}, column ${c + 1}`; };

  /* ---------- input: swipe a tile, or tap two neighbours ---------- */
  const slotAt = (px, py) => {
    const g = $('mgame').getBoundingClientRect(), c = Math.floor((px - g.left - view.x) / view.cell), r = Math.floor((py - g.top - view.y) / view.cell);
    return c < 0 || r < 0 || c >= M.S.cols || r >= M.S.rows || M.S.hole[r * M.S.cols + c] ? null : r * M.S.cols + c;
  };
  function down(e) {
    if (!M || !e.isPrimary || e.button > 0) return;
    if (M.skip) { M.speed = 5; return; }
    if (!idle()) return;
    M.cursor = null;
    const s = slotAt(e.clientX, e.clientY);
    if (s === null) { M.sel = null; return wake(); }
    $('mpad').setPointerCapture(e.pointerId);
    if (M.sel !== null && M.sel !== s && E.near(M.S, M.sel).includes(s)) { const a = M.sel; return attempt(a, s); }
    choose(s); M.press = M.sel === null ? null : { s, x: e.clientX, y: e.clientY };
  }
  function choose(s) {
    quiet(); const t = M.S.at[s];
    if (!t || t.f) { M.sel = null; if (t) nudge(s); return wake(); }
    M.sel = M.sel === s ? null : s; if (M.sel === null) remind(); else buzz(10, true);
    wake();
  }
  function drag(e) {
    const p = M?.press; if (!p || !idle()) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < view.cell * 0.32) return;
    M.press = null;
    step(p.s, ...(Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0]));
  }
  function step(s, dr, dc) {
    const [r, c] = rc(s), y = r + dr, x = c + dc;
    if (y < 0 || x < 0 || y >= M.S.rows || x >= M.S.cols) { M.sel = null; return nudge(s); }
    attempt(s, y * M.S.cols + x);
  }
  function keys(e) {
    if (!M) return;
    if (M.skip && (e.key === ' ' || e.key === 'Enter')) { M.speed = 5; return e.preventDefault(); }
    if (!idle()) return;
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (d) {
      if (M.cursor === null) M.cursor = M.S.hole.indexOf(false);
      else if (M.sel !== null) { const s = M.sel; M.cursor = clamp(s + d[0] * M.S.cols + d[1], 0, M.S.at.length - 1); step(s, ...d); if (M.S.hole[M.cursor]) M.cursor = s; }
      else { let [r, c] = rc(M.cursor); do { r += d[0]; c += d[1]; } while (M.S.hole[r * M.S.cols + c] && r >= 0 && r < M.S.rows && c >= 0 && c < M.S.cols); if (r >= 0 && c >= 0 && r < M.S.rows && c < M.S.cols) M.cursor = r * M.S.cols + c; }
      if (M.cursor !== null) $('mlive').textContent = spot(M.cursor);
    } else if (e.key === ' ' || e.key === 'Enter') { if (M.cursor === null) M.cursor = M.S.hole.indexOf(false); else choose(M.cursor); }
    else if (e.key === 'Escape') M.sel = null; else return;
    e.preventDefault(); wake();
  }

  /* ---------- drawing ---------- */
  let raf = 0, last = 0, skipFrame = false;
  const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  function frame(now) {
    raf = 0;
    if (!M || $('mgame').hidden) return;
    const gone = last ? now - last : 16;
    const resting = !M.busy && !M.sparks.length && !M.fx.length && !M.tokens.length && !M.hint && M.sel === null && !M.melt;
    if (resting && (skipFrame = !skipFrame)) { raf = requestAnimationFrame(frame); return; } // half the frames are enough when little moves
    last = now;
    const dt = clamp(gone, 1, 50) * M.speed, me = M;
    M.T += dt;
    const due = M.jobs.filter(j => j.t <= M.T).sort((a, b) => a.t - b.t);
    if (due.length) { M.jobs = M.jobs.filter(j => j.t > M.T); for (const j of due) { j.fn(); if (M !== me) return wake(); } }
    for (const v of M.tiles.values()) if (v.runs.length) {
      const runs = v.runs; v.runs = [];
      for (const r of runs) { const p = (M.T - r.t) / r.dur; if (p < 0) { v.runs.push(r); continue; } r.fn(clamp(p)); if (p < 1) v.runs.push(r); else r.end?.(); }
    }
    draw(dt / 1000);
    raf = requestAnimationFrame(frame);
  }

  function baseLayer() { // the slots and the glaze, redrawn only when they change
    const c = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }), x = c.getContext('2d'), u = view.cell / 48;
    x.scale(view.dpr, view.dpr); x.fillStyle = night.matches ? '#4b3d33' : '#eee6d9';
    M.S.hole.forEach((h, i) => { if (h) return; const [a, b] = mid(i); x.beginPath(); x.roundRect(a - 23.5 * u, b - 23.5 * u, 47 * u, 47 * u, 13 * u); x.fill(); });
    M.glaze.forEach((g, i) => { if (g) stamp(x, sprite(0, 'g'), ...mid(i), 1); });
    return c;
  }
  function stamp(x, img, a, b, s, sy = s, turn = 0) {
    const w = (view.cell / 48) * SPAN;
    if (!turn) return x.drawImage(img, a - (w * s) / 2, b - (w * sy) / 2, w * s, w * sy);
    x.save(); x.translate(a, b); x.rotate(turn); x.drawImage(img, (-w * s) / 2, (-w * sy) / 2, w * s, w * sy); x.restore();
  }

  function draw(dt) {
    const { cell } = view, u = cell / 48, still = calm.matches;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.clearRect(0, 0, view.w, view.h);
    const melt = M.melt ? clamp((M.T - M.melt) / (still ? 1 : 1300)) : 0;
    if (M.quake > 0.2) { const a = Math.random() * 6.3; ctx.translate(Math.cos(a) * M.quake, Math.sin(a) * M.quake); M.quake *= Math.exp(-dt * 11); }
    if (melt < 1) {
      M.base ||= baseLayer(); ctx.drawImage(M.base, 0, 0, view.w, view.h);
      const h = M.hint;
      for (const v of [...M.tiles.values()].sort((a, b) => a.z - b.z)) {
        let x = view.x + (v.x + 0.5) * cell, y = view.y + (v.y + 0.5) * cell, sx = v.s * v.sx, sy = v.s * v.sy, turn = 0;
        const i = Math.round(v.y) * M.S.cols + Math.round(v.x), on = !v.sp && M.glaze[i] ? 0.87 : 1;
        v.fit += (on - v.fit) * Math.min(1, dt * 16); sx *= v.fit; sy *= v.fit;
        const t = M.T / 1000 + v.id * 0.7;
        if (!still && v.sp && !v.gone) {
          if (v.sp === 'f') sx *= 1 - 0.3 * Math.max(0, Math.sin(t * 9)) * (Math.sin(t * 0.9) > 0.35 ? 1 : 0.15);
          else if (v.sp === 'b') { const q = 1 + 0.05 * Math.sin(t * 3.4); sx *= q; sy *= q; }
          else if (v.sp === 'p') { const q = 1 + 0.035 * Math.sin(t * 2.4); sx *= q; sy *= q; turn = 0.05 * Math.sin(t * 1.7); }
          else { const q = 1.6 * u * Math.sin(t * 3); if (v.sp === 'h') x += q; else y += q; }
        }
        if (h && !v.gone && (i === h.a || i === h.b)) {
          const [r1, c1] = rc(i), [r2, c2] = rc(i === h.a ? h.b : h.a), q = (0.5 - 0.5 * Math.cos((M.T - h.at) / 150)) * 0.17 * cell;
          x += (c2 - c1) * q; y += (r2 - r1) * q; sx *= 1.05; sy *= 1.05;
        }
        if (M.sel === i && !v.gone) { sx *= 1.09; sy *= 1.09; }
        ctx.globalAlpha = clamp(v.a);
        if (sx > 0.01) stamp(ctx, sprite(v.k, v.sp, v.f), x, y, sx, sy, turn);
      }
      ctx.globalAlpha = 1;
      if (M.sel !== null) frameSlot(M.sel, night.matches ? '#fff' : '#28231e', 3);
      if (M.cursor !== null) frameSlot(M.cursor, night.matches ? '#f6ede1' : '#28231e', 3, 2);
    }
    M.fx = M.fx.filter(f => M.T < f.at + f.dur);
    for (const f of M.fx) if (M.T >= f.at) paintFx(f, (M.T - f.at) / f.dur, u);
    M.tokens = M.tokens.filter(k => {
      const p = (M.T - k.at) / k.dur; if (p >= 1) { score(k.key); return false; }
      const q = p * p * (3 - 2 * p), bend = Math.sin(q * Math.PI) * 46 * k.side;
      stamp(ctx, sprite(k.k, k.sp, k.f), k.x + (k.tx - k.x) * q + bend, k.y + (k.ty - k.y) * q, 0.8 - 0.3 * q); return true;
    });
    if (melt) meltAway(melt);
    M.sparks = M.sparks.filter(p => (p.t += dt) < p.life);
    for (const p of M.sparks) {
      p.vy += 520 * u * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      const s = p.s * (1 - (p.t / p.life) ** 2);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.beginPath(); ctx.roundRect(-s / 2, -s * 0.36, s, s * 0.72, s * 0.2); ctx.fill(); ctx.restore();
    }
    M.words = M.words.filter(w => M.T < w.at + 1000);
    for (const w of M.words) word(w.text, (M.T - w.at) / 1000);
  }
  function frameSlot(i, c, w, grow = 0) {
    const [a, b] = mid(i), s = view.cell / 2 - 1 + grow; ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.roundRect(a - s, b - s, 2 * s, 2 * s, s * 0.56); ctx.stroke();
  }
  function word(text, p) {
    const size = Math.min(60, view.w / (text.length * 0.62)), y = view.y + (view.cell * M.S.rows) * 0.4 - easeOut(p) * 26, s = calm.matches ? 1 : p < 0.22 ? back(p / 0.22) : 1;
    ctx.save(); ctx.globalAlpha = clamp((1 - p) * 4); ctx.translate(view.w / 2, y); ctx.scale(s, s);
    ctx.font = `700 ${size}px Outfit, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const w = ctx.measureText(text).width / 2, g = ctx.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, '#e8590c'); g.addColorStop(0.45, '#d6336c'); g.addColorStop(1, '#6a4dff');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = size * 0.2; ctx.strokeText(text, 0, 0); ctx.fillStyle = g; ctx.fillText(text, 0, 0); ctx.restore();
  }

  function paintFx(f, p, u) {
    const { cell } = view, out = 1 - p;
    if (f.type === 'ring') {
      const [x, y] = mid(f.i); ctx.globalAlpha = out; ctx.strokeStyle = f.c; ctx.lineWidth = 5 * u * out + 0.5;
      ctx.beginPath(); ctx.arc(x, y, cell * f.size * (0.3 + 0.7 * easeOut(p)), 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.type === 'beam') { // light racing out from the stripe to both ends
      const [x, y] = mid(f.i), [r, c] = rc(f.i), H = HUES[f.k], flat = f.dir === 'h', grow = easeOut(clamp(p * 2.4));
      const a = ((flat ? c : r) + 0.8) * cell * grow, b = ((flat ? M.S.cols - c : M.S.rows - r) - 0.2) * cell * grow, thin = 1 - clamp((p - 0.45) / 0.55) ** 2;
      ctx.save(); ctx.translate(x, y); if (!flat) ctx.rotate(Math.PI / 2);
      const bar = (h, fill, alpha) => { ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(-a, (-h * thin) / 2, a + b, h * thin, (h * thin) / 2); ctx.fill(); };
      bar(cell * 1.15, H.a, 0.28); bar(cell * 0.8, H.a, 0.45); bar(cell * 0.46, H.b, 0.75); bar(cell * 0.24, '#fff', 1);
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (f.type === 'burst') {
      const [x, y] = mid(f.i), H = HUES[f.k], R = cell * (f.R + 0.9), q = easeOut(p);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R * q + 1); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, H.a); g.addColorStop(1, fade(H.b, 0));
      ctx.globalAlpha = out; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * q + 1, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * u * out + 0.5; ctx.beginPath(); ctx.arc(x, y, R * q, 0, 7); ctx.stroke();
      ctx.strokeStyle = H.b; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(x, y, R * q * 1.12, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.type === 'fly') {
      const [x0, y0] = mid(f.i), [x1, y1] = mid(f.to), q = ease(p), d = Math.hypot(x1 - x0, y1 - y0), bend = Math.sin(q * Math.PI) * (d * 0.22 + cell * 0.7) * (f.to % 2 ? 1 : -1);
      const nx = d ? -(y1 - y0) / d : 0, ny = d ? (x1 - x0) / d : -1, x = x0 + (x1 - x0) * q + nx * bend, y = y0 + (y1 - y0) * q + ny * bend;
      const turn = f.px === undefined || Math.hypot(x - f.px, y - f.py) < 0.5 ? f.turn || 0 : Math.atan2(y - f.py, x - f.px) + Math.PI / 2; f.px = x; f.py = y; f.turn = turn;
      if (!calm.matches && Math.random() < 0.7) M.sparks.push({ x, y, vx: Math.random() * 30 - 15, vy: -20, r: 0, vr: 5, s: 5 * u, c: Math.random() < 0.5 ? HUES[f.k].a : '#ffffff', t: 0, life: 0.45 });
      if (f.carry) stamp(ctx, sprite(f.k, f.carry), x, y + 6 * u, 0.7);
      stamp(ctx, sprite(f.k, 'f'), x, y, (1.15 + 0.35 * Math.sin(p * Math.PI)) * (0.65 + 0.35 * Math.abs(Math.cos(M.T / 48))), 1.15 + 0.35 * Math.sin(p * Math.PI), turn);
    } else if (f.type === 'reach') { // threads of every colour
      const [x0, y0] = mid(f.i), now = M.T - f.base, end = clamp((1 - p) * 5);
      const pulse = cell * (0.75 + 0.12 * Math.sin(M.T / 40)); halo(ctx, x0, y0, pulse, '#ffffff', 0.7 * end);
      stamp(ctx, sprite(0, 'p'), x0, y0, 1.15 + 0.06 * Math.sin(M.T / 50), undefined, M.T / 260);
      f.hits.forEach((h, n) => {
        const q = clamp((now - h.t + 130) / 130); if (!q) return;
        const [a, b] = mid(h.i), x = x0 + (a - x0) * q, y = y0 + (b - y0) * q, bow = ((n % 2 ? 1 : -1) * Math.hypot(a - x0, b - y0)) * 0.13 * Math.sin(M.T / 70 + n);
        const mx = (x0 + x) / 2 - ((b - y0) / (Math.hypot(a - x0, b - y0) || 1)) * bow, my = (y0 + y) / 2 + ((a - x0) / (Math.hypot(a - x0, b - y0) || 1)) * bow;
        for (const [w, c, al] of [[9, RAINBOW[n % 9], 0.35], [4.5, RAINBOW[n % 9], 0.9], [1.6, '#fff', 1]]) { ctx.globalAlpha = al * end; ctx.strokeStyle = c; ctx.lineWidth = w * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke(); }
      });
      ctx.globalAlpha = 1;
    }
  }

  /* the win: the slots become a window onto a Hue Sort gradient, which then fills the screen */
  function meltAway(p) {
    paintDrift(M.lookup, calm.matches ? 0 : (M.T - M.melt) / 1000);
    const a = ease(clamp(p / 0.42)), b = ease(clamp((p - 0.38) / 0.62)), [x, y] = [view.x + (view.cell * M.S.cols) / 2, view.y + (view.cell * M.S.rows) / 2];
    ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = a;
    if (p < 1) {
      ctx.beginPath();
      M.S.hole.forEach((h, i) => { if (h) return; const [cx, cy] = mid(i), s = view.cell / 2 + 0.6; ctx.rect(cx - s, cy - s, 2 * s, 2 * s); });
      if (b > 0) { ctx.moveTo(x, y); ctx.arc(x, y, b * Math.hypot(view.w, view.h) * 0.62, 0, Math.PI * 2); }
      ctx.clip();
    }
    ctx.drawImage(drift, -8, -8, view.w + 16, view.h + 16); ctx.restore();
  }

  return { open, journey, leave() { M = null; }, running: () => !!M, peek: () => M };
})();
