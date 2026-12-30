const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = t => 1 - (1 - t) ** 3;

/* ---------- saved progress ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('huesort.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('huesort.' + k, JSON.stringify(v)); } catch {} },
};
/* every puzzle in one list; progress is saved by puzzle name */
const LEVELS = JOURNEYS.flatMap((j, ji) => j.levels.map((l, n) => Object.assign(l, { journey: ji, n, seed: ji * 997 + n * 97 + 11 })));
/* one extra puzzle for every day of 2027; days are counted like today() below */
const DAY_ONE = Date.UTC(2027, 0, 1) / 864e5;
DAILIES.forEach((l, i) => Object.assign(l, { day: DAY_ONE + i, seed: i * 131 + 7001 }));
const daily = day => DAILIES[day - DAY_ONE];
const isDaily = level => level.day !== undefined;
const dateOf = day => new Date(day * 864e5), iso = day => dateOf(day).toISOString().slice(0, 10);
const say = (day, opts) => dateOf(day).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
const FIRST_TEN = ['First Light', 'Lagoon', 'Late Peach', 'Aurora', 'Sherbet', 'Tidepool', 'Hibiscus', 'Northern Sky', 'Opal', 'Prism'];
/* puzzles renamed after they went live: carry their progress over */
const RENAMED = {
  'Hopscotch': 'Soap Bubble', 'Picture Frame': 'Peach Sorbet', 'Corner Shop': 'Parakeet', 'Window Box': 'Tutti Frutti', 'Hula Hoop': 'Flamingo Feather', 'Tic Tac Toe': 'Lime Soda', 'Garden Fence': 'Tree Frog', 'Pinwheel': 'Confetti', 'Jump Rope': 'Cotton Sky', 'Bus Stop': 'Brass Band', 'Merry Go Round': 'Roller Disco', 'Domino': 'Grape Fizz', 'Double Dutch': 'Hot Sauce', 'Street Party': 'Big Finish', 'Velvet Rope': 'Red Velvet', 'Checkmate': 'Plum Wine', 'Marble Floor': 'Pearl Earring', 'Gilded Frame': 'Champagne', 'Trapdoor': 'Emerald Ring', 'Queen’s Gambit': 'Tango', 'Revolving Door': 'Disco Ball', 'Harlequin': 'Sequins', 'Hidden Room': 'Moonstone', 'Labyrinth': 'Chameleon', 'Looking Glass': 'Perfume', 'Opera Box': 'Aria',
};
for (const [was, name] of Object.entries(RENAMED)) {
  const b = store.get('board.' + was, null);
  if (b) { store.set('board.' + name, b); store.set('board.' + was, null); }
}
const solved = new Set(store.get('solved', []).map(x => (typeof x === 'number' ? FIRST_TEN[x] : RENAMED[x] || x))); // numbers: saves from the first version
navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear progress

/* ---------- drops: 15 to begin with, 15 more every day, saved up if unused ---------- */
const DAILY = 15, COST_NEW = 3, COST_REPLAY = 1;
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }; // the phone's own calendar day
let purse = store.get('drops', null);
if (!purse || !Number.isFinite(purse.n) || !Number.isFinite(purse.day)) { purse = { n: DAILY, day: today() }; store.set('drops', purse); }
function collect() {
  purse = store.get('drops', purse); // another open tab may have spent some
  const days = today() - purse.day;
  if (days > 0) { purse = { ...purse, n: purse.n + days * DAILY, day: today() }; store.set('drops', purse); }
  showDrops(days > 0);
}
const drops = n => `${n} ${n === 1 ? 'drop' : 'drops'}`;
function showDrops(pop) {
  document.querySelectorAll('.purse').forEach(b => {
    b.lastElementChild.textContent = purse.n; b.setAttribute('aria-label', `You have ${drops(purse.n)}. Get more`);
    if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  });
}
/* ---------- Sim Kate: every task finished there is worth 3 drops, once a day ---------- */
const TASK = 3, SIMS = location.hostname === 'localhost' ? 'http://127.0.0.1:8787' : 'https://sim-kate.kateiblumai.workers.dev';
let link = store.get('sims', null); // { code, since }: only tasks from the day of connecting count
let simsState = '', syncing = null;
async function readTasks(code, since) {
  const r = await fetch(`${SIMS}/api/hue-tasks${since ? '?since=' + since : ''}`, { headers: { Authorization: 'Bearer ' + code }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (r.status === 401) throw Error('code');
  if (!r.ok) throw Error('offline');
  return r.json();
}
function award(tasks, since) {
  const paid = store.get('paid', []), had = new Set(paid), fresh = tasks.filter(t => t.date >= since && !had.has(`${t.id}|${t.date}`));
  if (!fresh.length) return;
  collect(); // the balance may have changed while we waited
  store.set('paid', [...paid, ...fresh.map(t => `${t.id}|${t.date}`)].slice(-4000));
  purse = { ...purse, n: purse.n + fresh.length * TASK }; store.set('drops', purse);
  showDrops(true); buzz(12);
  toast(`+${drops(fresh.length * TASK)}`, `for ${fresh.length === 1 ? fresh[0].name : fresh.length + " tasks"}`);
}
function sync() {
  link = store.get('sims', link);
  if (!link || syncing) return syncing;
  const { code, since } = link;
  simsState = 'Checking Sim Kate…'; renderMore();
  return syncing = readTasks(code, since).then(d => { award(d.tasks, since); simsState = ''; showToday(d); Sorter.tasks(d.tasks); })
    .catch(e => { simsState = e.message === 'code' ? 'This code has stopped working. Disconnect, then paste a new one.' : 'Sim Kate can’t be reached right now. Your tasks will count next time.'; })
    .finally(() => { syncing = null; renderMore(); });
}
let doneToday = [];
function showToday(d) { doneToday = d.tasks.filter(t => t.date === d.today).map(t => t.name); }
async function connect(raw) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 20) { simsState = 'The code has 20 letters and numbers. Copy it again from Sim Kate.'; return renderMore(); }
  $('codeGo').disabled = true; simsState = 'Connecting…'; renderMore();
  try {
    const d = await readTasks(code);
    link = { code, since: d.today }; store.set('sims', link); simsState = ''; showToday(d); $('code').value = '';
    award(d.tasks, link.since); Sorter.tasks(d.tasks);
  } catch (e) { simsState = e.message === 'code' ? 'That code isn’t active. Get a new one in Sim Kate.' : 'Sim Kate can’t be reached. Check your internet and try again.'; }
  $('codeGo').disabled = false; renderMore();
}
let toastTimer;
function toast(title, text) {
  $('toast').replaceChildren(el('b', '', title), el('span', '', text));
  $('toast').classList.add('show');
  // a pop-up sits above the page, so the message goes inside it
  (document.querySelector('dialog[open]') || document.body).append($('toast'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200);
}

/* a puzzle is paid for once; its saved board makes coming back to it free until it is solved */
function savedBoard(level) {
  const b = store.get('board.' + level.name, null), n = level.cols * level.rows;
  return b && Array.isArray(b.at) && Array.isArray(b.fixed) && new Set(b.at).size === n && b.at.every(t => t >= 0 && t < n) ? b : null;
}
const cost = level => (savedBoard(level) || level.day === today() ? 0 : isDaily(level) || solved.has(level.name) ? COST_REPLAY : COST_NEW);
const parent = level => (!isDaily(level) ? JOURNEYS[level.journey].id : level.day === today() ? '' : 'daily');
const address = level => (isDaily(level) ? 'daily/' + iso(level.day) : `${JOURNEYS[level.journey].id}/${level.n + 1}`);
function play(level) {
  if (level.day > today()) return;
  collect();
  const c = cost(level);
  if (c > purse.n) return openMore();
  if (c) { purse = { ...purse, n: purse.n - c }; store.set('drops', purse); showDrops(); }
  if (!savedBoard(level)) {
    const fixed = fixedSet(level);
    store.set('board.' + level.name, { at: shuffle(level, fixed), fixed: [...fixed], fresh: true });
  }
  go(address(level));
  if (c) toast(`${drops(c)} spent,`, `${purse.n} left`);
}

/* ---------- haptics ----------
   Android: the vibration API. iPhone has none for websites, but its native on/off switch ticks when toggled.
   The board sits under a label for a hidden switch (#pad), so a real tap ticks on every iPhone with iOS 17.4+.
   Drags can only toggle a switch from code, which works up to iOS 26.4. */
const canVibrate = 'vibrate' in navigator;
function buzz(pattern, tapped = false) {
  if (canVibrate) { try { navigator.vibrate(pattern); } catch {} }
  else if (!tapped) $('tick').click();
}

/* ---------- gradient images ---------- */
/* The finished gradient, S pixels per tile. */
function paint(level, S) {
  const W = level.cols * S, H = level.rows * S;
  const full = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const x2 = full.getContext('2d'), img = x2.createImageData(W, H), d = img.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const c = labToRgb(sampleLab(level, (x + 0.5) / W, (y + 0.5) / H)), n = Math.random() - 0.5; // noise hides banding
    d[i] = c[0] + n; d[i + 1] = c[1] + n; d[i + 2] = c[2] + n; d[i + 3] = 255;
  }
  x2.putImageData(img, 0, 0);
  /* each tile's own flat colour: laid over the gradient during play so tiles read as boxes */
  const labs = Array.from({ length: level.cols * level.rows }, (_, i) =>
    sampleLab(level, ((i % level.cols) + 0.5) / level.cols, (Math.floor(i / level.cols) + 0.5) / level.rows));
  return { full, S, dark: labs.map(l => l[0] < 0.5), flat: labs.map(l => `rgb(${labToRgb(l).map(Math.round)})`) };
}
const FLAT = 0.6;

/* low-res frame of the drifting gradient, stretched over the screen after a win */
const drift = Object.assign(document.createElement('canvas'), { width: 48, height: 72 });
const driftCtx = drift.getContext('2d'), driftData = driftCtx.createImageData(48, 72);
function paintDrift(level, time) {
  const { width: W, height: H } = drift, d = driftData.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const c = labToRgb(sampleLab(level, x / (W - 1), y / (H - 1), time));
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  driftCtx.putImageData(driftData, 0, 0);
}

/* ---------- board state ---------- */
let G = null; // current game
let view = { w: 0, h: 0, dpr: 1, cell: 0, x: 0, y: 0 };

const slotOf = (r, c) => r * G.level.cols + c;
const rowCol = s => [Math.floor(s / G.level.cols), s % G.level.cols];
const countRight = () => G.at.reduce((n, t, s) => n + (t === s), 0);

function shuffle(level, fixed, rand = Math.random) {
  const at = Array.from({ length: level.cols * level.rows }, (_, i) => i);
  const free = at.filter(i => !fixed.has(i));
  // Sattolo's shuffle: every loose tile is guaranteed to leave its place
  const mix = [...free];
  for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(rand() * i); [mix[i], mix[j]] = [mix[j], mix[i]]; }
  free.forEach((s, i) => { at[s] = mix[i]; });
  return at;
}
const fixedSet = level => new Set(level.fixed.map(([r, c]) => r * level.cols + c));

function start(level, fresh = false) {
  const n = level.cols * level.rows;
  const ok = !fresh && savedBoard(level), saved = ok, intro = !ok || ok.fresh; // first look: show the sorted colours before they scatter
  const fixed = ok ? new Set(saved.fixed) : fixedSet(level);
  G = {
    level, fixed, at: ok ? saved.at : shuffle(level, fixed),
    tiles: Array.from({ length: n }, (_, i) => ({ x: i % level.cols, y: Math.floor(i / level.cols), vx: 0, vy: 0, lift: 0, z: 0 })),
    picked: null, drag: null, over: null, cursor: null, rings: [], born: performance.now(),
    dealAt: performance.now() + (calm.matches ? 0 : intro ? 1000 : 350), dealt: false, wonAt: 0, lastSlot: 0, shake: null,
  };
  show('game');
  $('game').classList.remove('won');
  $('done').classList.remove('show'); $('done').inert = true;
  $('title').textContent = isDaily(level) ? say(level.day, { weekday: 'short', day: 'numeric', month: 'long' }) : `${JOURNEYS[level.journey].name} ${level.n + 1}`;
  $('doneName').textContent = level.name;
  const after = following(level);
  $('next').replaceChildren(after ? 'Next' : isDaily(level) ? 'Calendar' : 'Finish journey');
  if (after && cost(after)) $('next').append(price(cost(after)));
  $('live').textContent = '';
  layout();
  const S = Math.floor(clamp(Math.sqrt(150000 / n), 24, view.cell * view.dpr + 24));
  G.img = paint(level, S); makeStamps();
  if (intro) save();
  wake();
}
const following = level => (level.n < 24 ? JOURNEYS[level.journey].levels[level.n + 1] : null); // dailies have no next
const save = () => store.set('board.' + G.level.name, { at: G.at, fixed: [...G.fixed] });

function layout() {
  const box = $('game').getBoundingClientRect();
  view.dpr = Math.min(3, window.devicePixelRatio || 1);
  view.w = box.width; view.h = box.height;
  canvas.width = Math.round(box.width * view.dpr); canvas.height = Math.round(box.height * view.dpr);
  if (!G) return;
  const { cols, rows } = G.level, top = 76, bottom = 100;
  view.cell = Math.floor(Math.min(Math.min(view.w - 28, 620) / cols, (view.h - top - bottom) / rows, 110));
  view.x = Math.round((view.w - view.cell * cols) / 2);
  view.y = Math.round(top + (view.h - top - bottom - view.cell * rows) / 2);
}
addEventListener('resize', () => { if (G) { layout(); makeStamps(); wake(); } });

/* ---------- moves ---------- */
function swap(a, b, tapped = false) {
  if (a === b) return;
  const before = G.at[a] === a || G.at[b] === b;
  [G.at[a], G.at[b]] = [G.at[b], G.at[a]];
  G.lastSlot = b;
  G.tiles[G.at[a]].z = 1; G.tiles[G.at[b]].z = 2;
  let hit = false;
  for (const s of [a, b]) if (G.at[s] === s) {
    hit = true; G.rings.push({ s, t: performance.now() + 130 });
  }
  const right = countRight(), n = G.at.length;
  buzz(right === n ? [25, 70, 25, 70, 45] : hit ? 28 : 14, tapped);
  if (right === n) win(); else { save(); if (hit && !before) $('live').textContent = `${right} of ${n} in place`; }
  wake();
}

function win() {
  G.wonAt = performance.now() + 380;
  G.picked = G.drag = G.over = G.cursor = null;
  solved.add(G.level.name); store.set('solved', [...solved]);
  store.set('board.' + G.level.name, null);
  $('game').classList.add('won');
  $('live').textContent = `Solved. ${G.level.name}.`;
}

function hint() {
  if (!G.dealt || G.wonAt) return;
  G.picked = null;
  const wrong = G.at.map((t, s) => s).filter(s => G.at[s] !== s);
  const s = wrong[Math.floor(Math.random() * wrong.length)];
  G.fixed.add(s);
  swap(G.at.indexOf(s), s);
}

/* ---------- input ---------- */
const pad = $('pad');
pad.addEventListener('click', e => { if (e.target !== pad) return; if (!G || slotAt(e.clientX, e.clientY) === null) e.preventDefault(); }); // no tick outside the tiles
const slotAt = (px, py) => {
  const c = Math.floor((px - view.x) / view.cell), r = Math.floor((py - view.y) / view.cell);
  return c < 0 || r < 0 || c >= G.level.cols || r >= G.level.rows ? null : slotOf(r, c);
};
const canPlay = () => G && G.dealt && !G.wonAt;

function press(s) { // tap or keyboard: pick one tile, then another
  if (s === null) { G.picked = null; return; }
  if (G.fixed.has(s)) { G.shake = { s, t: performance.now() }; return; }
  if (G.picked === null) { G.picked = s; buzz(10, true); }
  else { const a = G.picked; G.picked = null; swap(a, s, true); }
}

pad.addEventListener('pointerdown', e => {
  if (!canPlay() || G.drag || !e.isPrimary || e.button > 0) return;
  G.cursor = null;
  const s = slotAt(e.clientX, e.clientY);
  if (s === null || G.fixed.has(s)) { press(s); return wake(); }
  pad.setPointerCapture(e.pointerId);
  const t = G.tiles[G.at[s]];
  G.drag = { s, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false,
             gx: (e.clientX - view.x) / view.cell - t.x, gy: (e.clientY - view.y) / view.cell - t.y };
  wake();
});
pad.addEventListener('pointermove', e => {
  const d = G?.drag;
  if (!d) { if (canPlay() && e.pointerType === 'mouse') { const s = slotAt(e.clientX, e.clientY); pad.style.cursor = s !== null && !G.fixed.has(s) ? 'grab' : ''; } return; }
  if (e.pointerId !== d.id) return;
  d.x = e.clientX; d.y = e.clientY;
  if (!d.moved && Math.hypot(d.x - d.x0, d.y - d.y0) > 5) {
    d.moved = true; d.slipX = (d.x - d.x0) / view.cell; d.slipY = (d.y - d.y0) / view.cell; // the tile glides these first pixels instead of jumping
    G.picked = null; pad.style.cursor = 'grabbing';
    buzz(10);
  }
  if (d.moved) { const s = slotAt(d.x, d.y); G.over = s !== null && s !== d.s && !G.fixed.has(s) ? s : null; }
  wake();
});
function release(e, cancelled) {
  const d = G?.drag;
  if (!d || e.pointerId !== d.id) return;
  const over = G.over;
  G.drag = G.over = null; pad.style.cursor = '';
  if (!cancelled) {
    if (over !== null) swap(d.s, over);
    else if (!d.moved || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) press(d.s); // a slightly shaky tap is still a tap
  }
  wake();
}
pad.addEventListener('pointerup', e => release(e, false));
pad.addEventListener('pointercancel', e => release(e, true));

canvas.addEventListener('keydown', e => {
  if (!canPlay()) return;
  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (step) {
    if (G.cursor === null) G.cursor = 0;
    else {
      const [r, c] = rowCol(G.cursor);
      G.cursor = slotOf(clamp(r + step[0], 0, G.level.rows - 1), clamp(c + step[1], 0, G.level.cols - 1));
    }
  } else if (e.key === ' ' || e.key === 'Enter') { if (G.cursor === null) G.cursor = 0; else press(G.cursor); }
  else if (e.key === 'Escape') G.picked = null;
  else return;
  e.preventDefault(); wake();
});

/* ---------- drawing ---------- */
let raf = 0, last = 0;
const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

function frame(now) {
  raf = 0;
  if (!G || $('game').hidden) return;
  const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.016; last = now;
  if (draw(now, dt)) raf = requestAnimationFrame(frame);
}

function draw(now, dt) {
  const { level, img, tiles } = G, { cell } = view;
  let busy = false;
  if (!G.dealt) { busy = true; if (now >= G.dealAt) G.dealt = true; }

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  if (G.drag) busy = true;
  const dots = clamp((now - G.dealAt) / 400); // the marks on fixed tiles fade in after the shuffle
  if (dots < 1) busy = true;

  /* move tiles: a gently damped spring toward wherever each one belongs.
     Tiles at rest go into one picture, so a frame only has to draw the few that move. */
  const still = [], live = [], steps = Math.ceil(dt / 0.009), step = dt / steps;
  let key = '';
  G.at.forEach((id, s) => {
    const t = tiles[id], [ty, tx] = G.dealt ? rowCol(s) : rowCol(id), held = G.drag?.moved && G.drag.s === s;
    let rest = false;
    if (held) {
      const d = G.drag, keep = Math.exp(-dt * 26); d.slipX *= keep; d.slipY *= keep;
      t.x = (d.x - view.x) / cell - d.gx - d.slipX; t.y = (d.y - view.y) / cell - d.gy - d.slipY; t.vx = t.vy = 0; t.z = 3;
    } else if (calm.matches) { t.x = tx; t.y = ty; rest = true; }
    else {
      const k = !G.wonAt && now - G.dealAt < 900 ? 90 : 380, damp = 2 * Math.sqrt(k) * 0.84;
      for (let i = 0; i < steps; i++) {
        t.vx += ((tx - t.x) * k - t.vx * damp) * step; t.vy += ((ty - t.y) * k - t.vy * damp) * step;
        t.x += t.vx * step; t.y += t.vy * step;
      }
      if (Math.abs(tx - t.x) + Math.abs(ty - t.y) + (Math.abs(t.vx) + Math.abs(t.vy)) * 0.05 < 0.003) { t.x = tx; t.y = ty; t.vx = t.vy = 0; if (t.z < 3) t.z = 0; rest = true; }
      else busy = true;
    }
    const up = held || G.picked === s || (G.drag && G.drag.s === s) ? 1 : 0;
    t.lift += (up - t.lift) * Math.min(1, dt * 20);
    if (Math.abs(up - t.lift) > 0.004) busy = true; else t.lift = up;
    if (!up && t.z === 3) t.z = 2;
    const o = { id, s, t };
    if (rest && !t.lift && G.shake?.s !== s && !(dots < 1 && G.fixed.has(s))) { still.push(o); key += id + ':' + s + (G.fixed.has(s) ? 'f,' : ','); }
    else live.push(o);
  });

  const since = G.wonAt ? now - G.wonAt : -1;
  if (G.wonAt) busy = true;
  const MELT = 620, SPREAD = 85;
  const [lr, lc] = rowCol(G.lastSlot);
  const farthest = Math.hypot(Math.max(lr, level.rows - 1 - lr), Math.max(lc, level.cols - 1 - lc));
  const meltEnd = calm.matches ? 1 : farthest * SPREAD + MELT;

  if (since < meltEnd) {
    if (since < 0) {
      if (key !== board.key) {
        const { canvas: b, x } = board; board.key = key;
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, b.width, b.height);
        x.setTransform(view.dpr, 0, 0, view.dpr, -view.x * view.dpr, -view.y * view.dpr);
        for (const o of still) drawTile(x, o, 0, 1, now);
      }
      ctx.drawImage(board.canvas, view.x, view.y, board.canvas.width / view.dpr, board.canvas.height / view.dpr);
      for (const o of live.sort((a, b) => a.t.z - b.t.z)) drawTile(ctx, o, 0, dots, now);
    } else for (const o of [...still, ...live]) {
      const [r, c] = rowCol(o.s);
      drawTile(ctx, o, ease(clamp((since - Math.hypot(r - lr, c - lc) * SPREAD) / MELT)), 1, now);
    }
    if (G.over !== null) {
      const [r, c] = rowCol(G.over);
      outline(c, r, 0, '#fff', 3, 1);
    }
    if (G.cursor !== null) { const [r, c] = rowCol(G.cursor); outline(c, r, -1, night.matches ? '#f6ede1' : '#28231e', 3, 1); }
    G.rings = G.rings.filter(q => now < q.t + 650);
    for (const q of G.rings) {
      busy = true;
      const p = (now - q.t) / 650; if (p < 0) continue;
      const [r, c] = rowCol(q.s);
      outline(c, r, easeOut(p) * cell * 0.24, '#fff', 3 * (1 - p) + 0.5, 1 - p);
    }
    if (G.shake) { if (now - G.shake.t < 350) busy = true; else G.shake = null; }
    return busy;
  }

  /* one smooth sheet: a band of light crosses it, then it opens up to fill the screen */
  const t2 = since - meltEnd;
  const open = calm.matches ? 1 : ease(clamp((t2 - 750) / 1300));
  const bw = cell * level.cols, bh = cell * level.rows;
  const x = view.x * (1 - open), y = view.y * (1 - open);
  const w = bw + (view.w - bw) * open, h = bh + (view.h - bh) * open;
  ctx.imageSmoothingQuality = 'high';
  if (open === 0) ctx.drawImage(img.full, x, y, w, h);
  else {
    const time = calm.matches ? 0 : Math.max(0, (t2 - 750) / 1000);
    paintDrift(level, time);
    ctx.save();
    if (open < 1) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
    // draw so the outer sample centres land on the edges
    const px = w / (drift.width - 1), py = h / (drift.height - 1);
    ctx.drawImage(drift, x - px / 2, y - py / 2, w + px, h + py);
    ctx.restore();
  }
  const sw = clamp(t2 / 1000);
  if (sw < 1 && !calm.matches) {
    const reach = w + h, m = -0.35 * reach + easeOut(sw) * 1.5 * reach, band = 0.26 * reach;
    const g = ctx.createLinearGradient(x + (m - band) / 2, y + (m - band) / 2, x + (m + band) / 2, y + (m + band) / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  if (open === 1 && $('done').inert) {
    $('done').inert = false; $('done').classList.add('show');
    $('next').focus({ preventScroll: true, focusVisible: false });
  }
  return !(calm.matches && open === 1);
}

function outline(c, r, grow, color, width, alpha) {
  const { cell, x, y } = view, g = 1 - grow;
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.roundRect(x + c * cell + g, y + r * cell + g, cell - 2 * g, cell - 2 * g, Math.max(0, cell * 0.09 + grow)); ctx.stroke();
  ctx.globalAlpha = 1;
}

/* Every tile is painted once, corners and all, then only stamped. Same for the shadow of a lifted tile. */
const night = matchMedia('(prefers-color-scheme: dark)');
const layer = () => { const c = document.createElement('canvas'); return { canvas: c, x: c.getContext('2d'), key: '' }; };
const board = layer(), stamps = layer(), shade = layer();
function makeStamps() {
  const { level, img } = G, { cols, rows } = level, { cell, dpr } = view, S = img.S, x = stamps.x;
  const P = Math.round(cell * dpr), A = P + 2, gap = Math.max(1, cell * 0.022) * dpr, size = P - 2 * gap, rad = cell * 0.09 * dpr;
  stamps.P = P; stamps.canvas.width = cols * A; stamps.canvas.height = rows * A;
  x.imageSmoothingQuality = 'high';
  for (let id = 0; id < cols * rows; id++) {
    const c = id % cols, r = Math.floor(id / cols), X = c * A + 1 + gap, Y = r * A + 1 + gap;
    x.save(); x.beginPath(); x.roundRect(X, Y, size, size, rad); x.clip();
    x.drawImage(img.full, c * S, r * S, S, S, X, Y, size, size);
    x.globalAlpha = FLAT; x.fillStyle = img.flat[id]; x.fillRect(X, Y, size, size);
    x.restore();
  }
  const M = (shade.M = Math.ceil(40 * dpr)), y = shade.x;
  shade.canvas.width = shade.canvas.height = P + 2 * M;
  y.shadowColor = night.matches ? 'rgba(0,0,0,.6)' : 'rgba(40,32,24,.34)'; y.shadowBlur = 22 * dpr; y.shadowOffsetY = 8 * dpr;
  y.fillStyle = '#28231e'; y.beginPath(); y.roundRect(M + gap + 2, M + gap + 2, size - 4, size - 4, rad); y.fill();
  board.canvas.width = Math.round(cols * cell * dpr); board.canvas.height = Math.round(rows * cell * dpr); board.key = '';
}

function drawTile(x, { id, s, t }, melt, dots, now) {
  const { cell } = view, { img, level } = G, { cols } = level, { P } = stamps, A = P + 2;
  let cx = view.x + (t.x + 0.5) * cell; const cy = view.y + (t.y + 0.5) * cell;
  if (G.shake?.s === s) { const q = clamp((now - G.shake.t) / 350); cx += Math.sin(q * 18) * 3 * (1 - q); }
  const col = id % cols, row = Math.floor(id / cols), k = (cell / P) * (1 + 0.07 * t.lift + 0.044 * melt);
  if (t.lift > 0.01) {
    const w = shade.canvas.width * k; x.globalAlpha = t.lift; x.drawImage(shade.canvas, cx - w / 2, cy - w / 2, w, w); x.globalAlpha = 1;
  }
  x.drawImage(stamps.canvas, col * A, row * A, A, A, cx - (k * A) / 2, cy - (k * A) / 2, k * A, k * A);
  if (melt > 0) { // the real gradient fades in over the tile and closes the gaps, overlapping slightly so no seams show
    const S = img.S, w = cell - 2 * (Math.max(1, cell * 0.022) * (1 - melt) - 0.35 * melt);
    x.globalAlpha = melt; x.drawImage(img.full, col * S, row * S, S, S, cx - w / 2, cy - w / 2, w, w); x.globalAlpha = 1;
  }
  if (G.fixed.has(s) && melt < 1 && dots > 0) {
    x.globalAlpha = (1 - melt) * dots;
    x.fillStyle = img.dark[id] ? 'rgba(255,255,255,.5)' : 'rgba(40,32,24,.38)';
    x.beginPath(); x.arc(cx, cy, Math.max(2.5, cell * 0.055), 0, 7); x.fill();
    x.globalAlpha = 1;
  }
}
night.addEventListener('change', () => { if (G) { makeStamps(); wake(); } });

/* ---------- journeys and their puzzle maps ---------- */
const show = id => { for (const s of ['home', 'map', 'calendar', 'game', 'mgame', 'sgame']) $(s).hidden = s !== id; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const paints = {};
const small = level => (paints[level.name] ||= paint(level, 11));

/* pictures are drawn a few at a time so the page appears at once */
let jobs = [], jobTimer = 0;
function draws(list) {
  jobs = list; cancelAnimationFrame(jobTimer);
  const go = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 12) jobs.shift()(); if (jobs.length) jobTimer = requestAnimationFrame(go); };
  go();
}

const tilesNow = level => savedBoard(level)?.at || shuffle(level, fixedSet(level), seeded(level.seed));

/* unsolved puzzles are loose tiles, solved ones are smooth */
function thumb(cv, level) {
  const { cols, rows } = level, W = (cv.width = 240), H = (cv.height = 300), x = cv.getContext('2d'), img = small(level);
  x.imageSmoothingQuality = 'high';
  if (solved.has(level.name)) return x.drawImage(img.full, 0, 0, W, H);
  const at = tilesNow(level);
  const cw = W / cols, ch = H / rows, g = Math.min(2.5, cw * 0.05);
  at.forEach((id, s) => {
    x.fillStyle = img.flat[id]; x.beginPath();
    x.roundRect((s % cols) * cw + g, Math.floor(s / cols) * ch + g, cw - 2 * g, ch - 2 * g, cw * 0.12); x.fill();
  });
}

/* a journey's cover is one gradient in 25 tiles. Neighbouring solved tiles join into a single block:
   every tile keeps its size and place, only the gap between them fills in. */
const COVERS = ['Late Peach', 'Long Lunch', 'Sherbet', 'Full Sail', 'Big Finish', 'Hibiscus', 'Northern Sky', 'Quasar', 'Encore', 'Infinity Mirror'];
function cover(cv, ji) {
  const W = (cv.width = cv.height = 520), x = cv.getContext('2d'), gap = 20, t = (W - 4 * gap) / 5, step = t + gap, R = 20;
  const { full } = small(LEVELS.find(l => l.name === COVERS[ji])), levels = JOURNEYS[ji].levels;
  const on = (r, c) => r >= 0 && c >= 0 && r < 5 && c < 5 && solved.has(levels[r * 5 + c].name);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const X = c * step, Y = r * step, me = on(r, c);
    const L = me && on(r, c - 1), T = me && on(r - 1, c), Rt = me && on(r, c + 1), B = me && on(r + 1, c);
    // a corner stays round only where the block really ends
    x.beginPath(); x.roundRect(X, Y, t, t, [L || T ? 0 : R, T || Rt ? 0 : R, Rt || B ? 0 : R, B || L ? 0 : R]); x.fill();
    if (Rt) x.fillRect(X + t - 1, Y, gap + 2, t);
    if (B) x.fillRect(X, Y + t - 1, t, gap + 2);
    // where four tiles meet: full if all are solved, a soft inner curve if three are
    const four = [me, on(r, c + 1), on(r + 1, c), on(r + 1, c + 1)], n = four.filter(Boolean).length;
    if (r < 4 && c < 4 && n >= 3) {
      const gx = X + t, gy = Y + t, miss = four.indexOf(false);
      x.beginPath();
      if (miss < 0) x.rect(gx - 1, gy - 1, gap + 2, gap + 2);
      else {
        const mx = gx + (miss % 2) * gap, my = gy + (miss >> 1) * gap, ox = 2 * gx + gap - mx, oy = 2 * gy + gap - my; // missing and opposite corners
        const sx = Math.sign(ox - mx), sy = Math.sign(oy - my);
        x.moveTo(ox + sx, oy + sy); x.lineTo(mx, oy + sy); x.lineTo(mx, oy);
        x.quadraticCurveTo(ox, oy, ox, my); x.lineTo(ox + sx, my); x.closePath();
      }
      x.fill();
    }
  }
  x.globalCompositeOperation = 'source-in'; x.imageSmoothingQuality = 'high';
  x.drawImage(full, 0, 0, W, W);
}
const doneIn = j => j.levels.filter(l => solved.has(l.name)).length;

/* three games share the home screen; drops are only for Hue, Match shows stars and Sort shows star points */
function tab(name) {
  show('home');
  for (const [t, id] of [['hue', 'Hue'], ['sort', 'Sort'], ['match', 'Match']]) {
    $(t + 'Home').hidden = t !== name;
    if (t === name) $('tab' + id).setAttribute('aria-current', 'page'); else $('tab' + id).removeAttribute('aria-current');
  }
  $('home').dataset.tab = name;
}
function home() {
  G = null; month = null; tab('hue');
  const work = [() => dailyCard()];
  dailyText();
  $('journeys').replaceChildren(...JOURNEYS.map((j, ji) => {
    const li = el('li'), b = el('button'), cv = el('canvas');
    b.append(cv, el('strong', '', j.name), el('span', '', `${doneIn(j)} of 25`));
    b.onclick = () => go(j.id); li.append(b); work.push(() => cover(cv, ji));
    return li;
  }));
  draws(work);
}

function map(ji) {
  G = null; show('map');
  const j = JOURNEYS[ji], work = [], next = j.levels.find(l => !solved.has(l.name));
  $('mapTitle').textContent = j.name; $('mapCount').textContent = `${doneIn(j)} of 25`;
  $('levels').replaceChildren(...j.levels.map((l, i) => {
    const li = el('li'), b = el('button', l === next ? 'next' : ''), cv = el('canvas'), done = solved.has(l.name);
    b.setAttribute('aria-label', `${i + 1}${done ? ', solved, ' + l.name : ''}`);
    if (done) b.title = l.name;
    b.append(cv, el('span', '', i + 1)); b.onclick = () => choose(l); li.append(b); work.push(() => thumb(cv, l));
    return li;
  }));
  scrollTo(0, 0); draws(work);
}

/* ---------- daily hues: one a day in 2027. Today's is free, past days cost a drop ---------- */
let shownDay = 0, month = null, ticking = 0;
const lastDay = () => Math.min(today(), DAY_ONE + DAILIES.length - 1);

/* the card is the puzzle lying on its side, cut to four rows */
function dailyCard() {
  const level = daily(Math.max(today(), DAY_ONE)), cv = $('dailyArt');
  if (!level) return;
  const { cols, rows } = level, W = (cv.width = 1000), H = (cv.height = Math.round((W / rows) * 4)), x = cv.getContext('2d'), img = small(level);
  x.imageSmoothingQuality = 'high'; x.transform(0, 1, 1, 0, 0, 0);
  if (solved.has(level.name)) return x.drawImage(img.full, 0, 0, H, W);
  const at = tilesNow(level), t = W / rows, g = t * 0.035;
  for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) {
    x.fillStyle = img.flat[at[r * cols + c]]; x.beginPath(); x.roundRect(c * t + g, r * t + g, t - 2 * g, t - 2 * g, t * 0.14); x.fill();
  }
}
function dailyText() {
  shownDay = today(); clearInterval(ticking);
  const level = daily(shownDay), early = shownDay < DAY_ONE, done = level && solved.has(level.name), saved = level && savedBoard(level);
  $('dailyDate').textContent = early ? 'A new gradient every day of 2027' : level ? say(shownDay, { weekday: 'long', day: 'numeric', month: 'long' }) : 'That was 2027';
  $('toCalendar').hidden = early;
  $('dailyPlay').hidden = !early && !level;
  $('dailyPlay').disabled = early; $('dailyPlay').classList.toggle('early', early);
  $('dailyState').textContent = early ? '' : done && !saved ? level.name : saved && !saved.fresh ? 'Continue' : 'Play';
  $('dailyPlay').setAttribute('aria-label', early ? 'Opens on 1 January 2027' : `Daily hue, ${$('dailyState').textContent}`);
  if (early) { countdown(); ticking = setInterval(countdown, 1000); }
}
function countdown() {
  const s = Math.max(0, Math.ceil((new Date(2027, 0, 1) - new Date()) / 1000));
  if (!s) { clearInterval(ticking); return freshen(); }
  $('dailyState').replaceChildren(...[[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']].map(([n, unit]) => {
    const e = el('span', '', unit === 'days' && n === 1 ? 'day' : unit === 'hours' && n === 1 ? 'hour' : unit); e.prepend(el('b', '', n)); return e;
  }));
}
/* a page left open past midnight moves on to the new day by itself */
function freshen() { if (!G && !Match.running() && !Sorter.running() && today() !== shownDay) route(); }

function calendar() {
  G = null; shownDay = today(); show('calendar');
  const end = dateOf(lastDay()), last = end.getUTCMonth();
  month ??= last;
  const first = Date.UTC(2027, month, 1) / 864e5, days = new Date(Date.UTC(2027, month + 1, 0)).getUTCDate(), work = [];
  $('calendarCount').textContent = `${DAILIES.filter(l => solved.has(l.name)).length} solved in 2027`;
  $('monthName').textContent = say(first, { month: 'long' });
  $('monthBack').disabled = month === 0; $('monthOn').disabled = month >= last;
  $('days').replaceChildren(...Array.from({ length: days }, (_, i) => {
    const l = daily(first + i), li = el('li');
    if (!i) li.style.gridColumnStart = ((dateOf(first).getUTCDay() + 6) % 7) + 1; // weeks start on Monday
    if (l.day > shownDay) { li.append(el('i'), el('span', '', i + 1)); return li; }
    const b = el('button', l.day === shownDay ? 'next' : ''), cv = el('canvas'), done = solved.has(l.name);
    b.setAttribute('aria-label', say(l.day, { day: 'numeric', month: 'long' }) + (done ? ', solved, ' + l.name : ''));
    b.append(cv, el('span', '', i + 1)); b.onclick = () => choose(l); li.append(b); work.push(() => thumb(cv, l));
    return li;
  }));
  scrollTo(0, 0); draws(work);
}
const turn = by => { month += by; calendar(); };

/* addresses: #daily is the calendar, #daily/2027-03-14 a day; #sugar-coast is a journey, #sugar-coast/7 a puzzle, so the browser's back button works */
const go = where => { location.hash = where; };
function route() {
  const [id, n] = location.hash.slice(1).split('/'), ji = JOURNEYS.findIndex(j => j.id === id);
  jobs = []; collect();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  clearInterval(ticking); Match.leave(); Sorter.leave();
  if (id === 'sort') { G = null; shownDay = today(); if (n) return Sorter.open(+n); tab('sort'); return Sorter.shelves(); }
  if (id === 'match') { G = null; shownDay = today(); if (n) return Match.open(+n); tab('match'); return Match.journey(); }
  if (id === 'daily' && today() >= DAY_ONE) {
    const level = n && daily(Date.parse(n) / 864e5);
    if (!level || level.day > today()) return calendar();
    month = dateOf(level.day).getUTCMonth();
    return savedBoard(level) ? start(level) : location.replace('#' + parent(level));
  }
  if (ji < 0) return home();
  const level = JOURNEYS[ji].levels[n - 1];
  if (!level) return map(ji);
  if (savedBoard(level)) return start(level);
  location.replace('#' + id); // not paid for yet, or already solved: back to the journey
}
addEventListener('hashchange', route);

$('mapBack').onclick = () => go('');
$('leave').onclick = $('back').onclick = () => go(parent(G.level));
$('calendarBack').onclick = () => go('');
$('toCalendar').onclick = () => go('daily');
$('dailyPlay').onclick = () => { const l = daily(today()); if (l) choose(l); };
$('monthBack').onclick = () => turn(-1); $('monthOn').onclick = () => turn(1);
$('restart').onclick = () => { if (canPlay()) start(G.level, true), save(); };
$('hint').onclick = hint;
$('next').onclick = () => { const l = following(G.level); if (l) play(l); else go(isDaily(G.level) ? 'daily' : parent(G.level)); };

/* ---------- pop-ups ---------- */
const DROP = '<svg class="drop" viewBox="0 0 24 24" aria-hidden="true"><path fill="url(#dropFill)" stroke="none" d="M12 2.2c3.6 4.4 7 8.3 7 12.3a7 7 0 0 1-14 0c0-4 3.4-7.9 7-12.3z"/></svg>';
function price(n) { const e = el('span', 'price'); e.innerHTML = DROP; e.append(n); e.setAttribute('aria-label', drops(n)); return e; }
document.querySelectorAll('.purse').forEach(b => { b.innerHTML = DROP + '<b></b>'; b.onclick = () => openMore(); });

/* a puzzle already paid for opens at once, and so does today's */
const choose = level => (savedBoard(level) || (level.day === today() && !solved.has(level.name)) ? play(level) : openPlay(level));
function openPlay(level) {
  collect();
  const c = cost(level), again = solved.has(level.name), enough = purse.n >= c;
  thumb($('playArt'), level);
  $('playTitle').textContent = again ? level.name : isDaily(level) ? say(level.day, { day: 'numeric', month: 'long' }) : `${JOURNEYS[level.journey].name} ${level.n + 1}`;
  $('playInfo').textContent = enough ? `${level.cols * level.rows} tiles` : `You need ${drops(c)} and have ${purse.n}.`;
  $('playGo').replaceChildren(...(enough ? [again ? 'Play again' : 'Play', ...(c ? [price(c)] : [])] : ['Get more drops']));
  $('playGo').onclick = () => { $('play').close(); if (enough) play(level); else openMore(); };
  $('play').showModal();
}
function renderMore() {
  const now = new Date(), left = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 6e4), h = Math.floor(left / 60);
  $('moreTitle').textContent = `You have ${drops(purse.n)}`;
  $('moreInfo').textContent = `${DAILY} new drops in`;
  $('countdown').textContent = `${h ? h + ' h ' : ''}${left % 60} min`;
  $('linkForm').hidden = !!link; $('linked').hidden = !link;
  $('today').textContent = doneToday.length ? `Done today: ${doneToday.join(', ')}` : simsState ? '' : 'Nothing crossed off yet today.';
  $('simsState').textContent = simsState; Sorter.renderTask();
  $('pleaOpen').disabled = !pleasLeft();
  $('pleaOpen').textContent = pleasLeft() ? `Plead for ${PLEA} drops` : 'No pleas left today';
}
function openMore() {
  collect(); pleading(false); if (!link) simsState = '';
  renderMore(); $('more').showModal(); sync();
}
/* the reason is checked on the spot and then forgotten; only how many times today is remembered */
const PLEA = 15, PLEAS = 3;
const pleasLeft = () => { const p = store.get('pleas'); return p?.day === today() ? Math.max(0, PLEAS - p.n) : PLEAS; };
function pleading(on) {
  $('pleaForm').hidden = !on; $('pleaOpen').hidden = on;
  $('plea').value = $('pleaState').textContent = '';
}
$('pleaOpen').onclick = () => { pleading(true); $('plea').focus(); $('pleaForm').scrollIntoView({ block: 'nearest' }); };
$('plea').oninput = () => { $('pleaState').textContent = ''; };
$('pleaForm').onsubmit = e => {
  e.preventDefault();
  if (!pleasLeft()) { pleading(false); return renderMore(); }
  if (!goodReason($('plea').value)) { $('pleaState').textContent = 'Give a real reason, at least two words.'; return; }
  collect(); store.set('pleas', { day: today(), n: PLEAS - pleasLeft() + 1 });
  purse = { ...purse, n: purse.n + PLEA }; store.set('drops', purse);
  $('plea').blur(); pleading(false); renderMore(); showDrops(true); buzz(12);
  toast(`+${drops(PLEA)}`, `${pleasLeft() || 'no'} ${pleasLeft() === 1 ? 'plea' : 'pleas'} left today`);
};
$('linkForm').onsubmit = e => { e.preventDefault(); connect($('code').value); };
$('unlink').onclick = () => { link = null; store.set('sims', null); doneToday = []; simsState = ''; renderMore(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close')) d.close(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { collect(); freshen(); sync(); } });
setInterval(() => { collect(); freshen(); renderMore(); }, 60000);

route();
sync();
