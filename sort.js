/* Sort: the screen, boosters and star points. The rules are in sort-engine.js, the levels in sort-levels.js, the pictures in sort-art.js.
   Uses the small helpers from game.js ($, el, store, buzz, ease...), so nothing here may run before Sorter.open() or Sorter.shelves(). */
const Sorter = (() => {
  const E = SortEngine, A = SortArt;
  const CW = 112, RH = 66, SLOT = [22.5, 56, 89.5], LIFT = 10; // a shelf in board units
  const PRAISE = ['Lovely!', 'Radiant!', 'Glorious!', 'Dazzling!', 'Hue-mongous!'];
  const BONUS = [0, 10, 20, 30]; // stars at the end, and seconds for wins in a row
  const TOOLS = {
    hammer: { name: 'Hammer', does: 'Completes a match for you', cost: 120 },
    wand: { name: 'Magic wand', does: 'Turns 9 things into 3 matches', cost: 200 },
    freeze: { name: 'Freeze', does: 'Stops the time for 20 seconds', cost: 100 },
    refresh: { name: 'Refresh', does: 'Deals everything on the shelves again', cost: 160 },
    clock: { name: 'Extra time', does: 'Adds 60 seconds', cost: 100 },
    double: { name: 'Double stars', does: 'Every star point in the level counts twice', cost: 80 },
  };
  const NEWS = {
    lock: ['Locked shelves', 'The number is how many matches it takes to open one.'], deep: ['Deep shelves', 'More things wait behind. Empty the front row to bring them forward.'],
    mystery: ['Mystery things', 'You see what it is, but not its colour. It shows itself when it lands with the right two.'],
    tray: ['Trays', 'A tray holds one thing at a time. Take it and the next one appears. You can’t put things on a tray.'], belt: ['Moving shelves', 'Two shelves roll past below. You can take from them and put things on them.'],
  };
  const START = ['hammer', 'clock', 'double'], PLAY = ['hammer', 'wand', 'freeze', 'refresh'];

  /* ---------- what is saved ---------- */
  const done = () => store.get('sort.done', 0), starsOf = i => store.get('sort.stars', [])[i] || 0;
  const points = () => store.get('sort.points', 0);
  const bag = () => ({ hammer: 1, wand: 1, freeze: 1, refresh: 1, clock: 1, double: 1, ...store.get('sort.bag', {}) });
  const give = (key, n) => { const b = bag(); b[key] = Math.max(0, b[key] + n); store.set('sort.bag', b); tools(); };
  const earn = n => { store.set('sort.points', points() + n); wallet(); };
  /* replaying an old level does not lose the board of the level you are on */
  const slot = i => (i < done() ? 'sort.again' : 'sort.board'), forget = i => store.set(slot(i), null);
  const boardOf = i => { const b = store.get(slot(i), null); return b && b.n === i && b.S?.shelves?.length && b.left > 0 ? b : null; };
  const starSvg = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="' + A.STAR + '"/></svg>';
  const starRow = n => `<span class="stars" aria-hidden="true">${[0, 1, 2].map(i => starSvg.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('')}</span>`;
  const pic = key => { const i = el('img'); i.src = A.tool(key); i.alt = ''; i.draggable = false; return i; };
  const clockText = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const pts = n => `${n} star ${n === 1 ? 'point' : 'points'}`;

  /* wins in a row: every step is an hourglass with more sand and more seconds */
  const streak = () => store.get('sort.streak', 0), step = () => Math.min(3, streak());
  const glass = n => `<svg viewBox="0 0 48 56" aria-hidden="true"><g transform="rotate(${[0, 14, 14, 0][n]} 24 28)"><path d="M13 8h22c0 11-7 14-7 20s7 9 7 20H13c0-11 7-14 7-20s-7-9-7-20z" fill="#dfe6ff" stroke="#8c93ea" stroke-width="2"/><path d="${['', 'M19 19h10c-2 4-4 5-5 9-1-4-3-5-5-9zM15 46c1-5 5-6 9-6s8 1 9 6z', 'M16 14h16c-1 7-6 9-8 14-2-5-7-7-8-14zM15 46c1-7 5-9 9-9s8 2 9 9z', 'M15 10h18c0 9-7 12-9 18-2-6-9-9-9-18zM14.500 46c0-9 5-12 9.500-12s9.500 3 9.500 12z'][n]}" fill="#ffb636"/>${n === 3 ? '<path d="M11 9v38M37 9v38" stroke="#6f78dd" stroke-width="3.500"/>' : ''}<path d="M10 7h28M10 49h28" stroke="#6f78dd" stroke-width="6" stroke-linecap="round"/><path d="M11 5.500h20" stroke="#a9b0f7" stroke-width="2" stroke-linecap="round"/></g></svg>`;
  function steps(n) {
    const ul = el('ul', 'steps');
    ul.append(...[1, 2, 3].map(i => {
      const li = el('li', (n >= i ? 'on' : '') + (Math.min(3, n) === i ? ' now' : ''));
      li.innerHTML = `<div>${glass(i)}<b>+${BONUS[i]}s</b></div><span>Win ${i}</span>`; return li;
    }));
    return ul;
  }

  let M = null, view = { w: 0, h: 0, dpr: 1, u: 1, x: 0, y: 0 }, cv, ctx, ready = false, latest = null;

  function setup() {
    if (ready) return; ready = true;
    cv = $('sboard'); ctx = cv.getContext('2d');
    addEventListener('resize', () => { if (M) layout(); });
    night.addEventListener('change', () => { if (M) { frames = {}; sprites = new Map(); } });
    const pad = $('spad');
    pad.addEventListener('click', e => { if (e.target === pad && !(M && hitItem(...spot(e)))) e.preventDefault(); });
    pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', drag);
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', () => { if (M) M.grab = null; });
    cv.addEventListener('keydown', keys);
    $('sback').onclick = $('sleave').onclick = () => go('sort');
    $('spause').onclick = () => { if (playing()) $('srest').showModal(); };
    $('sagain').onclick = () => { if (M) sheet(M.n); };
    $('snext').onclick = () => { if (M.n + 1 < SORTS.length) sheet(M.n + 1); else go('sort'); };
    $('sgoWhy').onclick = () => { const p = $('sgoRule'); p.hidden = !p.hidden; $('sgoWhy').setAttribute('aria-expanded', !p.hidden); };
    $('sresume').onclick = () => $('srest').close();
    $('srestart').onclick = () => { $('srest').close(); const n = M.n; forget(n); if (M.touched) store.set('sort.streak', 0); sheet(n); };
    $('squit').onclick = () => { $('srest').close(); go('sort'); };
    $('stools').replaceChildren(...PLAY.map(key => {
      const b = el('button'); b.dataset.key = key; b.append(pic(key), el('b')); b.onclick = () => use(key); return b;
    }));
    $('pointsTotal').onclick = shop;
    $('sbuy').onclick = () => { const t = TOOLS[want]; if (points() < t.cost) return; earn(-t.cost); give(want, 1); got(want); };
    $('sfree').onclick = () => { const key = want; $('sget').close(); ask({ what: 'tool', key }); };
    $('taskCheck').onclick = () => check(true);
    $('stask').addEventListener('close', () => { clearInterval(polling); $('simsBox').prepend($('linkForm')); $('simsBox').append($('simsState')); if (asked) { asked = false; store.set('sort.want', null); } resume(); });
    for (const id of ['srest', 'sget', 'sshop']) $(id).addEventListener('close', () => resume());
    $('sgo').addEventListener('close', () => { if (M?.over) go('sort'); });
    $('slost').addEventListener('close', () => { if (M?.lost && !document.querySelector('dialog[open]')) lostAgain(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    addEventListener('pagehide', () => save());
  }
  const playing = () => M && !M.over && !M.lost;
  const paused = () => !playing() || document.hidden || !!document.querySelector('dialog[open]');
  function resume() { if (M) { last = 0; tools(); if (M.lost && !document.querySelector('dialog[open]')) lostAgain(); } wallet(); }

  /* ---------- the levels, standing on shelves ---------- */
  function shelves() {
    M = null; setup(); wallet();
    $('streakLine').hidden = !streak(); $('streakLine').innerHTML = `${glass(step())}<span><b>Win streak ${streak()}</b>Next level starts with +${BONUS[step()]}s</span>`;
    const n = done(), COL = [['#ffe08a', '#ffa53d'], ['#ff9dbb', '#e8426b'], ['#a9e88c', '#35a878'], ['#8fd6ff', '#3f7df0'], ['#cbaaff', '#6f50e2']];
    $('rack').replaceChildren(...SORTS.map((l, i) => {
      const li = el('li'), b = el('button', i < n ? 'past' : i === n ? 'now' : 'shut', i + 1);
      b.style.setProperty('--a', COL[i % 5][0]); b.style.setProperty('--b', COL[i % 5][1]);
      b.setAttribute('aria-label', `Level ${i + 1}${i < n ? `, finished, ${starsOf(i)} of 3 stars` : i > n ? ', locked' : ''}${l.hard ? ', ' + hardName(l) : ''}`);
      b.disabled = i > n; b.onclick = () => (boardOf(i) ? go(`sort/${i + 1}`) : sheet(i)); li.append(b);
      if (i < n) b.insertAdjacentHTML('afterend', starRow(starsOf(i)));
      if (i === n || (i < n && boardOf(i))) { if (i < n) li.lastElementChild.remove(); li.append(el('span', 'go', boardOf(i) ? 'Continue' : 'Play')); }
      else if (i > n && l.hard) li.append(el('span', 'hard', hardName(l)));
      return li;
    }));
    const to = latest === null || latest === n - 1 ? Math.min(n, SORTS.length - 1) : latest; latest = null;
    if (to < 6) scrollTo(0, 0); else $('rack').children[to].scrollIntoView({ block: 'center' });
  }
  const hardName = l => ['', 'Hard', 'Super hard'][l.hard || 0];
  function wallet() {
    $('pointsTotal').innerHTML = starSvg + `<b>${points()}</b>`; $('pointsTotal').setAttribute('aria-label', `You have ${pts(points())}. Boosters`);
    if ($('sget').open) getter();
    if ($('sshop').open) stock();
  }

  /* ---------- before a level: choose boosters ---------- */
  let chosen = new Set(), next = 0;
  function sheet(n) {
    if (n > done()) return;
    next = n; chosen = new Set(); drawSheet(); if (!$('sgo').open) $('sgo').showModal();
  }
  function drawSheet() {
    const l = SORTS[next], news = NEWS[l.isNew], gift = store.get('sort.gift', false), b = bag();
    $('sgoTitle').textContent = `Level ${next + 1}`; $('sgoHard').textContent = hardName(l); $('sgoHard').hidden = !l.hard;
    $('sgoNews').hidden = !news && next > 0;
    $('sgoNews').replaceChildren(...(news ? [el('b', '', news[0]), el('span', '', news[1])] : [el('b', '', 'Three of a kind'), el('span', '', 'Drag things between shelves. Three the same on one shelf clear away.')]));
    $('sgoCount').textContent = streak(); $('sgoSteps').replaceChildren(steps(streak()));
    $('sgoTools').replaceChildren(...START.map(key => {
      const t = el('button', chosen.has(key) ? 'on' : ''), n = b[key];
      t.append(pic(key), el('b', '', chosen.has(key) ? '✓' : n || '+'), el('span', '', TOOLS[key].name));
      t.setAttribute('aria-pressed', chosen.has(key)); t.setAttribute('aria-label', `${TOOLS[key].name}: ${TOOLS[key].does}. You have ${n}`);
      t.onclick = () => { if (!bag()[key]) return get(key); chosen.has(key) ? chosen.delete(key) : chosen.add(key); drawSheet(); };
      return t;
    }));
    const info = [...chosen].map(k => TOOLS[k].does); $('sgoInfo').textContent = info.length ? info.join('. ') : 'Tap a booster to start with it';
    $('sgoPlay').onclick = () => { for (const k of chosen) give(k, -1); launch(next, [...chosen]); };
    $('sgoAll').replaceChildren(el('b', '', 'Play with all three'), el('span', '', gift ? 'Task done, they’re free' : 'Finish a task in Sim Kate'));
    $('sgoAll').onclick = () => { if (gift) { store.set('sort.gift', false); launch(next, START); } else { $('sgo').close(); ask({ what: 'start', n: next }); } };
  }
  function launch(n, extras) {
    M = null; if ($('sgo').open) $('sgo').close();
    forget(n); fresh = { n, extras };
    if (location.hash === `#sort/${n + 1}`) open(n + 1); else go(`sort/${n + 1}`);
  }
  let fresh = null;

  function open(n) {
    setup(); const i = n - 1;
    if (!SORTS[i] || i > done()) return location.replace('#sort');
    const saved = boardOf(i), start = fresh?.n === i ? fresh : null; fresh = null;
    if (!saved && !start) return location.replace('#sort');
    show('sgame'); begin(i, start ? null : saved, start?.extras || []);
  }
  function begin(n, saved, extras) {
    const level = SORTS[n], S = saved?.S || E.create(level, Math.floor(Math.random() * 2e9)); latest = n;
    const time = Math.ceil((S.total * level.pace) / 5) * 5e3, won = saved ? 0 : BONUS[step()] * 1e3, plus = won + (!saved && extras.includes('clock') ? 6e4 : 0);
    M = { n, level, S, time, left: saved ? saved.left : time + plus, points: saved?.points || 0, shown: saved?.points || 0, combo: saved?.combo || 0, warm: saved?.warm || 0, frozen: saved?.frozen || 0, double: saved ? saved.double : extras.includes('double'),
      roll: saved?.roll || 0, hold: won, touched: !!saved, T: 0, things: new Map(), racks: new Map(), pops: [], sparks: [], stars: [], words: [], jobs: [], sel: null, grab: null, cursor: null, idle: 0, over: false, lost: false, melt: 0 };
    $('sgame').classList.remove('won'); $('sprize').classList.remove('show'); $('sdone').classList.remove('show'); $('sdone').inert = true;
    $('stitle').textContent = $('sdoneName').textContent = `Level ${n + 1}`; $('snext').textContent = n + 1 < SORTS.length ? 'Next' : 'Levels';
    $('sdouble').hidden = !M.double; $('slive').textContent = `${S.total} matches to clear.`;
    layout(); tools(); hud(true); cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(frame);
    if (extras.includes('hammer')) later(900, () => { M.touched = true; play(E.hammer(M.S)); });
    if (plus > won) toast('+60 seconds', 'from extra time');
    if (won) bonusTime(won);
    save();
  }
  /* the hourglass pops up, flies to the clock, and the seconds count up there */
  async function bonusTime(ms) {
    const me = M, box = $('sbonus'), fill = took => { if (M === me) { M.hold = ms * (1 - took); hud(); } };
    if (calm.matches) return fill(1);
    box.innerHTML = `${glass(step())}<b>+${ms / 1000}s</b><span>Win streak ${streak()}</span>`; box.hidden = false;
    const g = box.getBoundingClientRect(), t = $('stime').getBoundingClientRect(), dx = t.left + t.width / 2 - g.left - g.width / 2, dy = t.top + t.height / 2 - g.top - g.height / 2;
    await box.animate([{ transform: 'scale(.3) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(8deg)', opacity: 1, offset: 0.2 }, { transform: 'none', offset: 0.3 }, { transform: 'none', offset: 0.65, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.9 }], 1700).finished.catch(() => {});
    box.hidden = true; if (M !== me) return;
    buzz([20, 30, 20]); burst(t.left + t.width / 2 - $('sgame').getBoundingClientRect().left, t.top + t.height / 2, ['#ffb636', '#8c93ea', '#ffffff'], 24);
    $('stime').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 600);
    for (let i = 1; i <= 12; i++) { fill(i / 12); await new Promise(ok => setTimeout(ok, 45)); }
  }
  function save() {
    if (!M || M.over) return;
    if (M.lost === 'time') return forget(M.n);
    store.set(slot(M.n), { n: M.n, S: M.S, left: M.left, points: M.points, combo: M.combo, warm: M.warm, frozen: M.frozen, double: M.double, roll: M.roll });
  }

  /* ---------- sizes and pictures ---------- */
  function layout() {
    const b = $('sgame').getBoundingClientRect(), S = M.S, L = M.level, belts = L.belts?.length || 0;
    const rows = L.stack ? Math.min(7, Math.max(...L.stack)) + (Math.max(...L.stack) > 7 ? 0.45 : 0) : L.map.length + belts, tall = rows * RH + (belts ? 14 : 0) + 12;
    const top = 168, bottom = 106 + (parseFloat(getComputedStyle($('stools')).bottom) - 20 || 0), room = b.height - top - bottom, u = Math.min((b.width - 16) / (CW * 3 + 8), room / tall, 1.7);
    view = { w: b.width, h: b.height, dpr: Math.min(3, devicePixelRatio || 1), u, x: (b.width - CW * 3 * u) / 2, y: top + (room - tall * u) / 2 + 9 * u, rows, tall, belts, span: Math.min(b.width, 470 * u) };
    view.floor = view.y + (rows * RH) * u; view.top = top - 4;
    cv.width = Math.round(b.width * view.dpr); cv.height = Math.round(b.height * view.dpr);
    sprites = new Map(); frames = {};
    for (const t of E.items(S)) for (const tone of t.q ? [2, t.k & 1] : [t.k & 1]) sprite(t.k >> 1, tone);
  }
  /* each picture three ways: as it is, as a shadow at the back of a shelf, and with a white outline while it is lifted */
  let sprites = new Map(), frames = {};
  function sprite(f, tone) {
    const key = f * 3 + tone; let s = sprites.get(key); if (s) return s;
    s = {}; sprites.set(key, s);
    const w = Math.ceil(A.BOX.w * view.u * view.dpr * 1.12), h = Math.round((w * A.BOX.h) / A.BOX.w), img = new Image();
    const sheetOf = () => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
    img.onload = () => {
      const [c, x] = sheetOf(); x.drawImage(img, 0, 0, w, h);
      const tint = color => { const [t, y] = sheetOf(); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = color; y.fillRect(0, 0, w, h); return t; };
      s.dim = tint(night.matches ? '#6b5545' : '#b99d7c');
      const white = tint('#fff'), [o, z] = sheetOf(), r = (2.6 * w) / A.BOX.w;
      for (let i = 0; i < 16; i++) z.drawImage(white, Math.cos(i * 0.3927) * r, Math.sin(i * 0.3927) * r);
      z.drawImage(c, 0, 0); s.out = o; s.img = c;
    };
    img.src = A.thing(f, tone, w); return s;
  }
  const face = t => sprite(t.k >> 1, t.q ? 2 : t.k & 1);
  function stamp(img, x, y, k = 1, turn = 0) { // x, y: the middle of its foot, on the screen
    if (!img) return; const u = view.u * k * 0.93;
    if (!turn) return ctx.drawImage(img, x + A.BOX.x * u, y + A.BOX.y * u, A.BOX.w * u, A.BOX.h * u);
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.drawImage(img, A.BOX.x * u, A.BOX.y * u, A.BOX.w * u, A.BOX.h * u); ctx.restore();
  }
  const WOOD = () => (night.matches ? { frame: '#8d6f52', back: ['#5b483a', '#6a5545'], board: '#6f523a', lip: '#a3825f', shade: 'rgba(0,0,0,.28)' } : { frame: '#dcbd93', back: ['#f1e4d1', '#fbf4e9'], board: '#c99f6f', lip: '#e7cba4', shade: 'rgba(120,85,50,.2)' });
  function wood(kind) { // an empty shelf, drawn once
    if (frames[kind]) return frames[kind];
    const u = view.u * view.dpr, c = Object.assign(document.createElement('canvas'), { width: Math.ceil((CW + 8) * u), height: Math.ceil((RH + 12) * u) }), x = c.getContext('2d'), W = WOOD();
    const box = (a, b, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    x.scale(u, u); x.translate(4, 9);
    if (kind === 'top') { box(-4, -8, CW + 8, 10, 3, W.board); box(-4, -8, CW + 8, 4, 2, W.lip); }
    else if (kind === 'tray') { x.strokeStyle = W.frame; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(30, 20); x.lineTo(30, 48); x.moveTo(82, 20); x.lineTo(82, 48); x.moveTo(30, 28); x.lineTo(82, 28); x.stroke(); box(16, 47, 80, 8, 3, W.board); }
    else if (kind === 'belt') { box(3, RH - 11, CW - 6, 6, 2, W.lip); box(3, RH - 6, CW - 6, 5, 2, W.board); }
    else {
      box(0, 0, CW, RH + 0.6, 0, W.frame); const g = x.createLinearGradient(0, 5, 0, RH); g.addColorStop(0, W.back[0]); g.addColorStop(1, W.back[1]); box(5, 5, CW - 10, RH - 10, 2, g);
      x.fillStyle = W.shade; x.fillRect(5, 5, CW - 10, 4); x.fillStyle = W.board; x.fillRect(5, RH - 14, CW - 10, 8); x.fillStyle = W.lip; x.fillRect(0, RH - 7, CW, 7.6);
    }
    return (frames[kind] = c);
  }
  const woodAt = (kind, x, y, a = 1) => { const c = wood(kind); ctx.globalAlpha = a; ctx.drawImage(c, x - 4 * view.u, y - 9 * view.u, c.width / view.dpr, c.height / view.dpr); ctx.globalAlpha = 1; };

  /* ---------- where everything is ---------- */
  function home(sh) { // the top left corner of a shelf
    const u = view.u;
    if (sh.belt !== undefined) {
      const len = M.level.belts[sh.belt] * CW, off = M.roll * (sh.belt % 2 ? -1 : 1), x = ((((sh.col * CW + off) % len) + len) % len), left = (len - CW * 3) / 2;
      return [view.x + (x - left) * u, view.floor - (view.belts - sh.belt) * RH * u + 14 * u];
    }
    if (sh.pos !== undefined) return [view.x + sh.col * CW * u, view.floor - (sh.pos + 1) * RH * u];
    return [view.x + sh.col * CW * u, view.y + (sh.row * RH - (sh.tray ? 7 : 0)) * u];
  }
  function place(sh) { const [x, y] = home(sh), r = M.racks.get(sh.id); return [x, y + (r ? r.dy : 0)]; }
  const seat = (sh, i, d, [x, y] = place(sh)) => [x + (sh.tray ? 56 : SLOT[i]) * view.u + (d ? [7, 7, 1][i] * view.u : 0), y + (sh.tray ? 47 : RH - 9) * view.u - (d ? 4 * view.u : 0)];
  const seen = sh => sh.pos === undefined || sh.pos < 8;

  /* moves the picture of every shelf and thing towards where the rules say it is */
  function follow(dt) {
    const S = M.S, first = !M.things.size, live = new Set(), pull = Math.exp(-dt * (calm.matches ? 60 : 13));
    for (const sh of S.shelves) {
      let r = M.racks.get(sh.id); const y = home(sh)[1];
      if (!r) M.racks.set(sh.id, (r = { dy: 0, at: y, hold: 0 }));
      if (sh.pos !== undefined && Math.abs(r.at - y) > 1 && r.key !== undefined && r.key !== sh.pos) { r.dy += r.at - y; r.hold = M.T + 330; }
      r.at = y; r.key = sh.pos;
      if (M.T >= r.hold) r.dy *= pull;
      if (!seen(sh)) continue;
      const p = place(sh);
      sh.layers.slice(0, sh.tray ? 1 : 2).forEach((row, d) => row.forEach((t, i) => {
        if (!t) return; live.add(t.id);
        const [x, y] = seat(sh, i, d, p), key = sh.id + '/' + d + '/' + i; let v = M.things.get(t.id);
        if (!v) { M.things.set(t.id, (v = { ox: 0, oy: 0, f: d ? 0 : 1, s: calm.matches ? 1 : 0, wait: first ? (i + (sh.col || 0) * 3 + (sh.row ?? 7 - (sh.pos ?? 0)) * 2) * 16 : sh.tray ? 60 : 200, hold: 0, key })); }
        else if (v.key !== key) {
          const [s0, d0] = v.key.split('/'); v.ox = v.x - x; v.oy = v.y - y;
          if (+s0 === sh.id && +d0 > d) v.hold = M.T + 330; // comes forward once the match has gone
          v.key = key;
        }
        v.t = t; v.sh = sh; v.i = i; v.d = d; v.wait -= dt * 1000;
        if (v.wait <= 0) v.s += (1 - v.s) * (1 - Math.exp(-dt * 16));
        if (M.T >= v.hold) { v.ox *= pull; v.oy *= pull; v.f += ((d ? 0 : 1) - v.f) * (1 - Math.exp(-dt * 11)); }
        const lifted = M.grab?.id === t.id && M.grab.moved;
        if (lifted) { v.ox = M.grab.x - x; v.oy = M.grab.y - y; }
        v.up = (v.up || 0) + ((lifted || M.sel === t.id ? 1 : 0) - (v.up || 0)) * (1 - Math.exp(-dt * 20));
        v.x = x + v.ox; v.y = y + v.oy;
      }));
    }
    for (const id of M.things.keys()) if (!live.has(id)) M.things.delete(id);
    for (const id of M.racks.keys()) if (!S.shelves.some(sh => sh.id === id)) M.racks.delete(id);
  }

  /* ---------- a move ---------- */
  const later = (ms, fn) => M.jobs.push({ t: M.T + ms, fn });
  function attempt(from, to) {
    const id = E.shelf(M.S, from[0])?.layers[0][from[1]]?.id, log = E.move(M.S, from, to);
    M.sel = null; M.idle = 0;
    if (!log) return buzz(12);
    M.touched = true; if (!log.length) buzz(8); play(log, id);
  }
  /* shows what the rules have just done, and counts the points */
  function play(log) {
    if (!log) return;
    for (const e of log) {
      if (e.type === 'match' || e.type === 'smash') {
        const corner = id => M.lastPlaces?.get(id);
        const list = e.items.map((t, i) => {
          const v = M.things.get(t.id), spot = corner(e.type === 'match' ? e.shelf : t.shelf), i0 = e.type === 'match' ? i : t.i;
          const to = e.type === 'match' && spot ? seat({}, i0, 0, spot) : null, from = v ? [v.x, v.y] : to || (spot ? seat({}, i0, 0, spot) : [view.w / 2, view.y + 60 * view.u]);
          return { t, from, to: to || from };
        });
        M.pops.push({ at: M.T, list });
        score(list);
      }
      if (e.type === 'gone') { const was = M.lastPlaces?.get(e.shelf); if (was) M.pops.push({ at: M.T, wood: was, list: [] }); }
      if (e.type === 'unlock') { const sh = E.shelf(M.S, e.shelf); if (sh && seen(sh)) { const [x, y] = place(sh); later(200, () => { burst(x + 56 * view.u, y + 33 * view.u, ['#ffe9c4', '#c9ad85', '#ffffff'], 22); buzz([20, 30, 20]); }); } }
    }
    hud();
    if (E.won(M.S)) return win();
    save();
    if (E.stuck(M.S)) later(650, () => { if (playing() && E.stuck(M.S)) lose('space'); });
  }
  function score(list) {
    M.combo++; M.warm = 1; M.idle = 0;
    const n = E.points(M.combo) * (M.double ? 2 : 1); M.points += n;
    const x = list.reduce((s, p) => s + p.to[0], 0) / list.length, y = list.reduce((s, p) => s + p.to[1], 0) / list.length - 22 * view.u;
    buzz(M.combo > 5 ? [18, 30, 24] : 20);
    later(150, () => {
      list.forEach(p => burst(p.to[0], p.to[1] - 20 * view.u, A.colour(p.t.k).slice(0, 2), 7));
      M.words.push({ text: M.combo >= 3 ? PRAISE[Math.min(PRAISE.length - 1, Math.floor((M.combo - 3) / 3))] : '', plus: `+${n}`, at: M.T, x: clamp(x, 80, view.w - 80), y });
      if (calm.matches) { M.shown += n; return hud(); }
      const b = $('spoints').getBoundingClientRect(), g = $('sgame').getBoundingClientRect();
      for (let i = 0; i < 3; i++) M.stars.push({ x: x + (i - 1) * 16, y, tx: b.left - g.left + b.width / 2, ty: b.top - g.top + b.height / 2, at: M.T + i * 70, dur: 620, side: i - 1, n: i === 2 ? n : 0 });
    });
    $('slive').textContent = `Match. ${M.S.total - M.S.matches} to go. ${pts(M.points)}.`;
  }
  function burst(x, y, colors, n) {
    if (calm.matches) return;
    for (let i = 0; i < n && M.sparks.length < 260; i++) { const a = Math.random() * 6.3, v = 50 + Math.random() * 170; M.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: a, vr: Math.random() * 12 - 6, s: 4 + Math.random() * 6, c: colors[i % colors.length], t: 0, life: 0.4 + Math.random() * 0.4 }); }
  }

  /* ---------- the numbers at the top ---------- */
  function hud(all) {
    const left = clockText(M.left - M.hold);
    if (all || left !== M.told) { M.told = left; $('stime').textContent = left; $('stime').classList.toggle('few', M.left - M.hold < 15e3); }
    $('spoints').textContent = M.shown; $('sleft').textContent = Math.max(0, M.S.total - M.S.matches);
    $('scombo').textContent = M.combo ? '×' + M.combo : '–';
    const n = E.stars(M.left, M.time); if (all || n !== M.worth) { M.worth = n; $('sworth').innerHTML = starRow(n); $('sworth').setAttribute('aria-label', `${n} of 3 stars if you finish now`); }
  }
  const heat = () => Math.max(5, 10 - M.combo * 0.35); // how many seconds a combo lasts
  function clockwork(ms) {
    if (M.frozen > 0) { M.frozen = Math.max(0, M.frozen - ms); }
    else if (M.touched) {
      M.left -= ms;
      if (M.combo) { M.warm -= ms / 1000 / heat(); if (M.warm <= 0) { M.warm = 0; M.combo = 0; hud(); } }
      if (M.left <= 0) { M.left = 0; hud(); return lose('time'); }
    }
    $('sgame').classList.toggle('frozen', M.frozen > 0); $('sheat').style.transform = `scaleX(${M.combo ? M.warm : 0})`;
    if (clockText(M.left - M.hold) !== M.told) hud();
  }

  /* ---------- boosters ---------- */
  function tools() {
    const b = bag();
    for (const t of $('stools').children) { const n = b[t.dataset.key]; t.lastElementChild.textContent = n || '+'; t.classList.toggle('none', !n); t.setAttribute('aria-label', `${TOOLS[t.dataset.key].name}: ${TOOLS[t.dataset.key].does}. You have ${n}`); }
  }
  function use(key) {
    if (!playing()) return;
    if (!bag()[key]) return get(key);
    const S = M.S; M.sel = M.grab = null; let log = null;
    if (key === 'freeze') M.frozen += 20e3;
    else if (key === 'refresh') { if (!E.refresh(S, Math.floor(Math.random() * 2e9))) return toast('Nothing to refresh', ''); }
    else log = E[key](S);
    M.touched = true; give(key, -1); buzz([20, 40, 20]); M.pops.push({ at: M.T, tool: key, list: [] });
    if (log) play(log); else save();
    toast(TOOLS[key].name, TOOLS[key].does.replace(/^./, c => c.toLowerCase()));
  }
  let want = null;
  function get(key) { want = key; getter(); if (!$('sget').open) $('sget').showModal(); }
  function getter() {
    const t = TOOLS[want], short = t.cost - points();
    $('sgetPic').src = A.tool(want); $('sgetTitle').textContent = t.name; $('sgetInfo').textContent = t.does;
    $('sgetHave').textContent = short > 0 ? `You have ${pts(points())}. ${short} more to buy this.` : `You have ${pts(points())}.`;
    $('sbuy').disabled = short > 0; $('sbuy').innerHTML = `Buy for ${starSvg}${t.cost}`; $('sbuy').setAttribute('aria-label', `Buy for ${pts(t.cost)}`);
  }
  function got(key) {
    if ($('sget').open) $('sget').close();
    if ($('sgo').open) { chosen.add(key); drawSheet(); }
    buzz(20); toast(`+1 ${TOOLS[key].name}`, TOOLS[key].does.replace(/^./, c => c.toLowerCase()));
    if (M?.lost && $('slost').open) fillLost();
  }
  function shop() { stock(); $('sshop').showModal(); }
  function stock() {
    $('sshopInfo').textContent = `You have ${pts(points())}. Quick matches in a row and stars at the end earn more.`;
    const b = bag();
    $('sshopList').replaceChildren(...Object.entries(TOOLS).map(([key, t]) => {
      const li = el('li'), words = el('div'), buy = el('button', 'pill');
      words.append(el('b', '', `${t.name}`), el('span', '', t.does), el('i', '', `You have ${b[key]}`));
      buy.innerHTML = starSvg + t.cost; buy.setAttribute('aria-label', `Get ${t.name}, ${pts(t.cost)}`); buy.onclick = () => get(key);
      li.append(pic(key), words, buy); return li;
    }));
  }

  /* ---------- a task in Sim Kate instead of an ad ----------
     Sim Kate only says which tasks are done, so the list is remembered when you are asked, and the first new one counts. */
  let polling = 0, asked = false, note = '';
  const keyOf = t => `${t.id}|${t.date}`;
  function ask(what) {
    store.set('sort.want', { ...what, had: null }); asked = true; note = '';
    $('linkSpot').append($('linkForm'), $('simsState'));
    renderTask(); $('stask').showModal(); check();
    clearInterval(polling); polling = setInterval(() => check(), 12000);
  }
  function renderTask() {
    const w = store.get('sort.want', null); if (!w) return;
    $('taskTitle').textContent = 'Finish one task in Sim Kate';
    $('taskInfo').textContent = w.what === 'start' ? 'Then your level starts with the hammer, extra time and double stars.' : `Then you get 1 ${TOOLS[w.key].name}: ${TOOLS[w.key].does.replace(/^./, c => c.toLowerCase())}.`;
    for (const id of ['taskOpen', 'taskCheck']) $(id).hidden = !link;
    $('simsState').hidden = !!link; $('taskState').textContent = link ? note : '';
  }
  let checking = false;
  async function check(tapped) {
    if (!link || checking) return renderTask();
    checking = true; if (tapped) { note = 'Checking Sim Kate…'; renderTask(); }
    try { const { code, since } = link, d = await readTasks(code, since); award(d.tasks, since); checking = false; tasks(d.tasks, tapped); }
    catch (e) { note = e.message === 'code' ? 'Your Sim Kate code has stopped working. Connect again from the drops in the Hue tab.' : 'Sim Kate can’t be reached. Check your internet.'; }
    checking = false; renderTask();
  }
  /* called with every fresh list of finished tasks */
  function tasks(list, tapped) {
    const w = store.get('sort.want', null); if (!w) return;
    if (!w.had) { store.set('sort.want', { ...w, had: list.map(keyOf) }); note = 'Tick one off, then come back here.'; return renderTask(); }
    const had = new Set(w.had), t = list.find(x => !had.has(keyOf(x)));
    if (!t) { note = tapped ? 'No new finished task yet.' : note === 'Checking Sim Kate…' ? '' : note; return renderTask(); }
    store.set('sort.want', null); asked = false; const here = $('stask').open;
    if (w.what === 'tool') { give(w.key, 1); if (here) $('stask').close(); setup(); got(w.key); }
    else if (here) { $('stask').close(); launch(w.n, START); toast('Task done!', t.name); }
    else { store.set('sort.gift', true); toast('Task done!', 'Your next Sort level starts with all three'); }
  }

  /* ---------- the end of a level ---------- */
  function lose(why) {
    if (!playing()) return;
    M.lost = why; M.sel = M.grab = null; buzz([40, 60, 40]); if (why === 'time') forget(M.n);
    fillLost(); if (!document.querySelector('dialog[open]')) $('slost').showModal();
  }
  function fillLost() {
    const time = M.lost === 'time', key = time ? 'clock' : 'refresh', n = bag()[key], left = M.S.total - M.S.matches;
    $('slostTitle').textContent = time ? 'Time’s up' : 'Out of space';
    $('slostInfo').textContent = `${left} ${left === 1 ? 'match' : 'matches'} left. ${time ? 'Extra time adds 60 seconds.' : 'Refresh deals everything again and makes room.'}`;
    $('slostStreak').hidden = !streak(); $('slostStreak').textContent = `Stop now and your win streak of ${streak()} ends.`;
    $('slostUse').textContent = n ? `Use ${TOOLS[key].name.toLowerCase()} (${n})` : `Get ${TOOLS[key].name.toLowerCase()}`;
    $('slostUse').onclick = () => {
      if (!bag()[key]) return get(key);
      give(key, -1); if (time) M.left += 60e3; else if (!E.refresh(M.S, Math.floor(Math.random() * 2e9))) { give(key, 1); return toast('No fair deal found', 'try again'); }
      M.lost = false; $('slost').close(); M.pops.push({ at: M.T, tool: key, list: [] }); hud(true); save(); last = 0;
    };
    $('slostAgain').onclick = () => { const n = M.n; quitLoss(); M.over = true; $('slost').close(); sheet(n); };
    $('slostLeave').onclick = () => { quitLoss(); M.over = true; $('slost').close(); go('sort'); };
  }
  const quitLoss = () => { forget(M.n); store.set('sort.streak', 0); };
  function lostAgain() { fillLost(); if (!$('slost').open) $('slost').showModal(); } // the choice stays until one is made

  async function win() {
    const me = M, wait = ms => new Promise(ok => later(ms, ok));
    M.over = true; M.prize = E.stars(M.left, M.time); M.frozen = 0; $('sgame').classList.remove('frozen');
    const bonus = BONUS[M.prize], total = M.points + bonus, all = store.get('sort.stars', []);
    forget(M.n); all[M.n] = Math.max(all[M.n] || 0, M.prize); store.set('sort.stars', all.map(x => x || 0)); store.set('sort.done', Math.max(done(), M.n + 1));
    store.set('sort.streak', store.get('sort.streak', 0) + 1); earn(total);
    $('slive').textContent = `Level ${M.n + 1} finished, ${M.prize} of 3 stars, ${pts(total)}.`;
    await wait(850); if (M !== me) return;
    $('sgame').classList.add('won'); M.melt = M.T; M.lookup = LEVELS[(M.n * 13 + 5) % LEVELS.length]; buzz([25, 70, 25, 70, 45]);
    await wait(calm.matches ? 60 : 900); if (M !== me) return;
    $('sprizeStars').innerHTML = starRow(0); $('sprizeText').innerHTML = `${starSvg}<span>+${total} star points</span>`; $('sprizeMore').textContent = `${M.points} for matches, ${bonus} for ${M.prize} ${M.prize === 1 ? 'star' : 'stars'}. ${clockText(M.left)} left`;
    $('sprizeStreak').replaceChildren(el('p', '', `Win streak ${streak()}`), steps(streak())); $('sprizeStreak').classList.remove('pop');
    $('sprize').classList.add('show');
    for (const [i, s] of [...$('sprizeStars').querySelectorAll('svg')].entries()) {
      if (i >= M.prize) break; await wait(calm.matches ? 60 : 340); if (M !== me) return;
      s.classList.add('on'); buzz(26); const b = s.getBoundingClientRect(), g = $('sgame').getBoundingClientRect(); burst(b.left - g.left + b.width / 2, b.top - g.top + b.height / 2, ['#ffd35c', '#ffffff', '#ff9d2e'], 26);
    }
    await wait(300); if (M !== me) return;
    { $('sprizeStreak').classList.add('pop'); buzz([20, 40, 30]); const b = $('sprizeStreak').querySelector('.now div').getBoundingClientRect(), g = $('sgame').getBoundingClientRect(); burst(b.left - g.left + b.width / 2, b.top - g.top + b.height / 2, ['#ffb636', '#8c93ea', '#ffffff'], 26); }
    await wait(420); if (M !== me) return;
    $('sdone').inert = false; $('sdone').classList.add('show'); $('snext').focus({ preventScroll: true, focusVisible: false });
  }

  /* ---------- input: drag a thing, or tap it and then tap a shelf ---------- */
  const spot = e => { const g = $('sgame').getBoundingClientRect(); return [e.clientX - g.left, e.clientY - g.top]; };
  const inView = (x, y) => y > view.top && y < view.h;
  function hitItem(x, y) {
    if (!inView(x, y)) return null;
    let top = null, near = 1e9;
    for (const v of M.things.values()) {
      if (v.d || !E.usable(M.S, v.sh)) continue;
      const dx = Math.abs(x - v.x), dy = y - v.y;
      if (dx < 18.5 * view.u && dy < 9 * view.u && dy > -54 * view.u && dx < near) { near = dx; top = v; }
    }
    return top;
  }
  function hitShelf(x, y) {
    if (!inView(x, y)) return null;
    let top = null, near = 34 * view.u;
    for (const sh of M.S.shelves) {
      if (sh.tray || !E.usable(M.S, sh)) continue;
      const [a, b] = place(sh), dx = Math.max(a - x, 0, x - a - CW * view.u), dy = Math.max(b - y, 0, y - b - RH * view.u), far = Math.hypot(dx, dy);
      if (far < near) { near = far; top = sh; }
    }
    return top;
  }
  function hole(sh, x) { // the free place closest to x
    const a = place(sh)[0]; let at = -1, near = 1e9;
    sh.layers[0].forEach((t, i) => { const d = Math.abs(a + SLOT[i] * view.u - x); if (!t && d < near) { near = d; at = i; } });
    return at;
  }
  const whereIs = id => { const v = M.things.get(id); return v && !v.d ? [v.sh.id, v.i] : null; };
  function drop(id, x, y) {
    const from = whereIs(id), sh = hitShelf(x, y); if (!from || !sh) return false;
    const i = hole(sh, x); if (i < 0) return false;
    attempt(from, [sh.id, i]); return true;
  }
  function down(e) {
    if (!playing() || paused() || !e.isPrimary || e.button > 0) return;
    const [x, y] = spot(e), v = hitItem(x, y); M.cursor = null; M.idle = 0;
    if (!v) { if (M.sel !== null) { const id = M.sel; M.sel = null; drop(id, x, y); } return; }
    $('spad').setPointerCapture(e.pointerId);
    M.grab = { id: v.t.id, sx: x, sy: y, dx: v.x - x, dy: v.y - y, x: v.x, y: v.y, was: M.sel === v.t.id, moved: false }; M.sel = v.t.id; buzz(8, true);
  }
  function drag(e) {
    const g = M?.grab; if (!g || !playing()) return;
    const [x, y] = spot(e);
    if (!g.moved && Math.hypot(x - g.sx, y - g.sy) < 7) return;
    g.moved = true; g.px = x; g.py = y; g.x = x + g.dx * 0.4; g.y = y + (e.pointerType === 'mouse' ? 20 : 6) * view.u; // on a phone it floats above the finger
  }
  function up(e) {
    const g = M?.grab; if (!g) return; M.grab = null; if (!playing()) return;
    if (!g.moved) { if (g.was) M.sel = null; return; }
    M.sel = null; const [x] = spot(e);
    if (!drop(g.id, g.x, g.y - 22 * view.u) && !drop(g.id, x, g.py)) buzz(12);
  }
  /* keyboard: arrows go to the nearest place in that direction, space takes and puts */
  function keys(e) {
    if (!playing() || paused()) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const spots = M.S.shelves.filter(sh => E.usable(M.S, sh)).flatMap(sh => sh.layers[0].map((t, i) => { const [x, y] = seat(sh, i, 0); return { sh, i, t, x, y }; })).filter(p => p.x > 0 && p.x < view.w);
    let c = M.cursor && spots.find(p => p.sh.id === M.cursor[0] && p.i === M.cursor[1]);
    if (d) {
      if (!c) c = spots[0];
      else { let top = null, near = 1e9; for (const p of spots) { const a = (p.x - c.x) * d[0] + (p.y - c.y) * d[1], b = Math.abs((p.x - c.x) * d[1]) + Math.abs((p.y - c.y) * d[0]); if (a > 4 && a + b * 2.5 < near) { near = a + b * 2.5; top = p; } } c = top || c; }
    } else if ((e.key === ' ' || e.key === 'Enter') && c) {
      if (c.t) M.sel = M.sel === c.t.id ? null : c.t.id; else if (M.sel !== null) { const f = whereIs(M.sel); if (f && !c.sh.tray) attempt(f, [c.sh.id, c.i]); }
    } else if (e.key === 'Escape') M.sel = null; else return;
    e.preventDefault(); if (!M || !c) return; M.cursor = [c.sh.id, c.i];
    const t = E.shelf(M.S, c.sh.id)?.layers[0][c.i]; if (d) $('slive').textContent = t ? `${t.q ? 'mystery ' : ''}${A.names[t.k >> 1]}${t.q ? '' : ', ' + A.tones(t.k)}` : 'empty place';
  }

  /* ---------- drawing ---------- */
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0; if (!M || $('sgame').hidden) return;
    const ms = last ? clamp(now - last, 1, 250) : 16, me = M; last = now;
    if (!paused()) { clockwork(ms); M.idle += ms; }
    if (!$('srest').open) {
      M.T += Math.min(ms, 50); M.roll += (Math.min(ms, 50) / 1000) * (paused() ? 0 : 15);
      const due = M.jobs.filter(j => j.t <= M.T); if (due.length) { M.jobs = M.jobs.filter(j => j.t > M.T); for (const j of due) { j.fn(); if (M !== me) return; } }
      draw(Math.min(ms, 50) / 1000);
    }
    if (M === me) raf = requestAnimationFrame(frame);
  }
  function hints() { // after a quiet while, three alike rock gently
    if (M.idle < (M.n < 4 ? 8e3 : 2e4) || !playing()) return null;
    if (!M.hint || !E.fronts(M.S).some(p => p.t.k === M.hint)) { const n = {}; for (const p of E.fronts(M.S)) if (!p.t.q) n[p.t.k] = (n[p.t.k] || 0) + 1; M.hint = +Object.keys(n).find(k => n[k] >= 3); }
    return M.hint;
  }
  function draw(dt) {
    const S = M.S, u = view.u, T = M.T, W = WOOD();
    follow(dt); ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.clearRect(0, 0, view.w, view.h);
    const melt = M.melt ? clamp((T - M.melt) / 1100) : 0;
    ctx.save(); ctx.beginPath(); ctx.rect((view.w - Math.max(view.span, CW * 3 * u + 20 * u)) / 2, view.top, Math.max(view.span, CW * 3 * u + 20 * u), view.h - view.top); ctx.clip();
    /* shelves */
    const spots = new Map(); for (const sh of S.shelves) if (seen(sh)) spots.set(sh.id, place(sh)); M.lastPlaces = new Map([...(M.lastPlaces || []), ...spots]);
    if (!night.matches) { ctx.fillStyle = 'rgba(130,95,55,.13)'; for (const sh of S.shelves) if (spots.has(sh.id) && !sh.tray && sh.belt === undefined) { const [x, y] = spots.get(sh.id); ctx.fillRect(x + 7 * u, y + 8 * u, CW * u, RH * u); } }
    const covered = new Set(S.shelves.filter(sh => sh.row !== undefined && !sh.tray).map(sh => sh.col + '/' + sh.row));
    for (const sh of S.shelves) {
      if (!spots.has(sh.id)) continue; const [x, y] = spots.get(sh.id); if (x > view.w || x < -CW * u) continue;
      woodAt(sh.tray ? 'tray' : sh.belt !== undefined ? 'belt' : 'shelf', x, y);
      if (sh.tray) { const n = sh.layers.filter(r => r[0]).length, w = 78 / sh.tray; for (let i = 0; i < sh.tray; i++) { ctx.fillStyle = i < n ? '#e8426b' : W.lip; ctx.beginPath(); ctx.roundRect(x + (17 + i * w) * u, y + 57.5 * u, (w - 2.5) * u, 4.5 * u, 2 * u); ctx.fill(); } }
    }
    for (const sh of S.shelves) if (spots.has(sh.id)) { const top = sh.pos !== undefined ? !S.shelves.some(o => o.col === sh.col && o.pos === sh.pos + 1) : sh.row !== undefined && !sh.tray && !covered.has(sh.col + '/' + (sh.row - 1)); if (top) woodAt('top', ...spots.get(sh.id)); }
    /* a free place lights up under a lifted thing */
    if (M.grab?.moved) { const sh = hitShelf(M.grab.x, M.grab.y - 22 * u), i = sh ? hole(sh, M.grab.x) : -1; if (i >= 0) { const [x, y] = spots.get(sh.id) || place(sh); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = '#d6336c'; ctx.lineWidth = 1.8; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.roundRect(x + (SLOT[i] - 15) * u, y + 12 * u, 30 * u, 41 * u, 9 * u); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); } }
    /* things: the back row, then the front, then whatever is lifted */
    const list = [...M.things.values()], hint = hints();
    const paint = v => {
      const s = face(v.t), back = 0.95 + 0.05 * v.f, k = v.s * back * (1 + 0.1 * (v.up || 0)); if (k < 0.02) return;
      const shut = v.sh.lock || (v.sh.pos !== undefined && v.sh.pos >= S.vis);
      if (v.f < 0.98) { ctx.globalAlpha = 0.72 * (1 - v.f); stamp(s.dim, v.x, v.y, k); }
      if (v.f > 0.02) {
        ctx.globalAlpha = v.f * (v.sh.pos >= S.vis ? 0.45 : 1); if (!v.up || v.up < 0.1) { ctx.fillStyle = W.shade; ctx.beginPath(); ctx.ellipse(v.x, v.y - 0.5 * u, 13 * u * k, 2.4 * u, 0, 0, 7); ctx.fill(); }
        const rock = hint !== null && v.t.k === hint && !v.t.q && !v.d && !shut && !calm.matches ? Math.sin(T / 130) * 0.09 : 0;
        stamp(v.up > 0.1 ? s.out : s.img, v.x, v.y - LIFT * 0.5 * u * (v.up || 0), k, rock);
      }
      ctx.globalAlpha = 1;
    };
    for (const v of list) if (v.d || v.f < 0.5) paint(v);
    for (const v of list) if (!v.d && v.f >= 0.5 && !((v.up || 0) > 0.05) && Math.abs(v.ox) + Math.abs(v.oy) < 3) paint(v);
    /* locks */
    for (const sh of S.shelves) if (sh.lock && spots.has(sh.id)) lock(...spots.get(sh.id), sh.lock);
    for (const v of list) if (!v.d && v.f >= 0.5 && !((v.up || 0) > 0.05) && Math.abs(v.ox) + Math.abs(v.oy) >= 3) paint(v);
    if (M.cursor) { const sh = E.shelf(S, M.cursor[0]); if (sh) { const [x, y] = seat(sh, M.cursor[1], 0); ctx.strokeStyle = night.matches ? '#fff' : '#28231e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 17 * u, y - 48 * u, 34 * u, 50 * u, 9 * u); ctx.stroke(); } }
    ctx.restore();
    for (const v of list) if (!v.d && (v.up || 0) > 0.05) paint(v);
    effects(dt, u, T);
    if (melt) { paintDrift(M.lookup, calm.matches ? 0 : (T - M.melt) / 1000); ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = ease(melt); ctx.drawImage(drift, -8, -8, view.w + 16, view.h + 16); ctx.restore(); }
    sparks(dt);
  }
  function lock(x, y, n) {
    const u = view.u, X = a => x + a * u, Y = a => y + a * u;
    ctx.fillStyle = night.matches ? 'rgba(35,24,17,.66)' : 'rgba(124,98,74,.62)'; ctx.fillRect(X(5), Y(5), (CW - 10) * u, (RH - 12) * u);
    ctx.lineCap = 'round'; for (const [c, w] of [['#ead9bf', 5], ['#c2a57b', 1.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w * u; ctx.beginPath(); ctx.moveTo(X(9), Y(12)); ctx.lineTo(X(CW - 9), Y(RH - 14)); ctx.moveTo(X(CW - 9), Y(12)); ctx.lineTo(X(9), Y(RH - 14)); ctx.stroke(); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.moveTo(X(49), Y(24)); ctx.lineTo(X(49), Y(18)); ctx.arc(X(56), Y(18), 7 * u, Math.PI, 0); ctx.lineTo(X(63), Y(24)); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(X(41), Y(21), 30 * u, 27 * u, 8 * u); ctx.fill();
    ctx.fillStyle = '#28231e'; ctx.font = `600 ${20 * u}px Outfit, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, X(56), Y(35.5));
  }
  function glow(x, y, r, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,248,210,${a})`); g.addColorStop(0.5, `rgba(255,214,100,${a * 0.7})`); g.addColorStop(1, 'rgba(255,214,100,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  const starPath = new Path2D(A.STAR);
  function effects(dt, u, T) {
    M.pops = M.pops.filter(p => T - p.at < (p.tool ? 900 : 520));
    for (const p of M.pops) {
      const t = T - p.at;
      if (p.wood) woodAt('shelf', p.wood[0], p.wood[1], clamp(1 - (t - 230) / 200));
      if (p.tool) { const im = (toolPics[p.tool] ||= Object.assign(new Image(), { src: A.tool(p.tool) })), q = clamp(t / 900), s = Math.min(150, view.w * 0.36) * (0.6 + 0.4 * easeOut(clamp(q * 3))); ctx.globalAlpha = clamp((1 - q) * 3); if (im.complete && im.naturalWidth) { ctx.save(); ctx.translate(view.w / 2, view.h * 0.44); if (p.tool === 'hammer' || p.tool === 'wand') ctx.rotate(Math.sin(q * 9) * 0.35 * (1 - q)); ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.restore(); } ctx.globalAlpha = 1; }
      for (const o of p.list) { // glide into place, flash, vanish
        const q = clamp(t / (calm.matches ? 1 : 130)), r = clamp((t - 150) / 330), x = o.from[0] + (o.to[0] - o.from[0]) * easeOut(q), y = o.from[1] + (o.to[1] - o.from[1]) * easeOut(q);
        if (t > 110) glow(x, y - 21 * u, 30 * u * (0.7 + 0.5 * r), (1 - r) * 0.95);
        ctx.globalAlpha = clamp((1 - r) * 1.6); stamp(sprite(o.t.k >> 1, o.t.k & 1).img, x, y + 6 * u * r, 1 + 0.22 * Math.sin(r * Math.PI) - 0.5 * r * r); ctx.globalAlpha = 1;
      }
    }
    M.stars = M.stars.filter(s => {
      const p = (T - s.at) / s.dur; if (p >= 1) { if (s.n) { M.shown += s.n; hud(); if (!calm.matches) $('spoints').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], 260); } return false; }
      if (p < 0) return true;
      const q = p * p * (3 - 2 * p), x = s.x + (s.tx - s.x) * q + Math.sin(q * Math.PI) * 40 * s.side, y = s.y + (s.ty - s.y) * q;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p * 4); ctx.scale(0.46, 0.46); ctx.translate(-24, -24); ctx.fillStyle = '#ffb92e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(starPath); ctx.fill(starPath); ctx.restore(); return true;
    });
    M.words = M.words.filter(w => T - w.at < 950);
    for (const w of M.words) {
      const p = (T - w.at) / 950, s = p < 0.16 ? 0.6 + (p / 0.16) * 0.5 : 1.1 - 0.1 * clamp((p - 0.16) / 0.1), text = w.text || w.plus, size = (w.text ? 30 : 24) * s;
      ctx.globalAlpha = clamp((1 - p) * 4); ctx.font = `700 ${size}px Outfit, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const half = ctx.measureText(text).width / 2, y = Math.max(view.top + 22, w.y - 26 * u - p * 18), g = ctx.createLinearGradient(w.x - half, 0, w.x + half, 0); g.addColorStop(0, '#e8590c'); g.addColorStop(0.45, '#d6336c'); g.addColorStop(1, '#6a4dff');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeText(text, w.x, y); ctx.fillStyle = g; ctx.fillText(text, w.x, y); ctx.globalAlpha = 1;
    }
  }
  const toolPics = {};
  function sparks(dt) {
    M.sparks = M.sparks.filter(s => (s.t += dt) < s.life);
    for (const s of M.sparks) { s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; const k = 1 - s.t / s.life; ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.translate(s.x, s.y); ctx.rotate(s.r); ctx.fillStyle = s.c; ctx.beginPath(); ctx.roundRect((-s.s * k) / 2, (-s.s * k) / 2, s.s * k, s.s * k, 2); ctx.fill(); ctx.restore(); }
  }

  function leave() { if (M) save(); M = null; }
  return { open, shelves, leave, tasks, renderTask, waiting: () => !!store.get('sort.want', null), running: () => !!M, peek: () => ({ M, view, seat, place }) };
})();
