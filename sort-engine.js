/* Sort: the rules, with no screen in them. Things stand on shelves, three to a shelf; three of the same clear.
   A shelf has rows one behind another (layers, the front one first). A tray holds one thing at a time.
   A kind is a number: family * 2 + colour, so 6 and 7 are the same thing in two colours. */
const SortEngine = (() => {
  const FAMILIES = 18;
  const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mix = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const copy = S => JSON.parse(JSON.stringify(S));
  const size = sh => (sh.tray ? 1 : 3);
  const empty = row => row.every(t => !t);
  const triple = row => row.length === 3 && row.every(t => t && t.k === row[0].k);

  /* a shelf can be used when it is not locked and, in a tall stack, low enough to be seen */
  const usable = (S, sh) => !sh.lock && (sh.pos === undefined || sh.pos < S.vis);
  const items = S => S.shelves.flatMap(sh => sh.layers.flat().filter(Boolean));
  const fronts = S => S.shelves.filter(sh => usable(S, sh)).flatMap(sh => sh.layers[0].map((t, i) => ({ sh, i, t })).filter(p => p.t));
  const blanks = S => S.shelves.filter(sh => !sh.tray && usable(S, sh)).flatMap(sh => sh.layers[0].map((t, i) => ({ sh, i, t })).filter(p => !p.t));
  const won = S => S.shelves.every(sh => sh.layers.every(empty));

  /* are there shelves above the visible part of this column? */
  const waiting = (S, sh) => sh.pos !== undefined && S.shelves.some(o => o.col === sh.col && o.pos >= S.vis);
  const more = (S, sh) => sh.layers.length > 1 || waiting(S, sh); // something comes when this shelf is empty

  /* what happens after a shelf has changed: matches clear, rows behind come forward, locks count down */
  function settle(S, sh, log) {
    for (;;) {
      const row = sh.layers[0], hit = !sh.tray && triple(row);
      if (hit) { log.push({ type: 'match', shelf: sh.id, items: [...row] }); row.fill(null); S.matches++; count(S, log); }
      if (empty(sh.layers[0]) && sh.layers.length > 1) { sh.layers.shift(); log.push({ type: 'forward', shelf: sh.id }); continue; }
      if (sh.pos !== undefined && empty(sh.layers[0]) && (hit || waiting(S, sh))) {
        S.shelves.splice(S.shelves.indexOf(sh), 1); log.push({ type: 'gone', shelf: sh.id });
        for (const o of S.shelves) if (o.col === sh.col && o.pos > sh.pos) o.pos--;
      }
      return log;
    }
  }
  function count(S, log) { for (const o of S.shelves) if (o.lock) { o.lock--; log.push({ type: o.lock ? 'tick' : 'unlock', shelf: o.id }); } }

  const shelf = (S, id) => S.shelves.find(sh => sh.id === id);
  /* from and to are [shelf id, place]; returns what happened, or null when the move is not allowed */
  function move(S, from, to) {
    const a = shelf(S, from[0]), b = shelf(S, to[0]);
    if (!a || !b || b.tray || !usable(S, a) || !usable(S, b)) return null;
    const t = a.layers[0][from[1]];
    if (!t || b.layers[0][to[1]]) return null;
    a.layers[0][from[1]] = null; b.layers[0][to[1]] = t;
    const log = []; settle(S, b, log); if (a !== b) settle(S, a, log);
    return log;
  }

  const tally = list => { const m = new Map(); for (const p of list) m.set(p.t.k, [...(m.get(p.t.k) || []), p]); return m; };
  /* true when nothing can be done any more: no free place, or no three alike in reach and no way to reach more */
  function stuck(S) {
    if (won(S)) return false;
    const free = blanks(S).length, front = fronts(S);
    if (!free) return true;
    if ([...tally(front).values()].some(l => l.length >= 3)) return false;
    if (front.some(p => p.sh.tray)) return false;
    return !(free >= 3 && S.shelves.some(sh => usable(S, sh) && !sh.tray && more(S, sh)));
  }

  /* ---------- making a level ---------- */
  function create(level, seed) {
    for (let n = 0; n < 60; n++) { const S = deal(level, rng(seed + n * 7919), Math.max(6, level.kinds - Math.floor(n / 12))); if (S && solvable(S, 6, seed + n)) return S; }
    throw Error('no fair board');
  }
  function deal(level, rnd, K) {
    const S = { shelves: [], vis: 7, matches: 0, ids: 1 };
    const add = o => S.shelves.push({ id: S.ids++, lock: 0, ...o });
    if (level.stack) level.stack.forEach((h, col) => { for (let pos = 0; pos < h; pos++) add({ col, pos, layers: [[1, 1, 1]] }); });
    else {
      const rows = () => Array.from({ length: Math.floor(level.depth) + (rnd() < level.depth % 1 ? 1 : 0) }, () => [1, 1, 1]);
      level.map.forEach((line, row) => [...line].forEach((c, col) => { if (c === '#') add({ col, row, layers: rows() }); if (c === 't') add({ col, row, tray: level.tray, layers: Array.from({ length: level.tray }, () => [1]) }); }));
      (level.belts || []).forEach((n, belt) => { for (let col = 0; col < n; col++) add({ belt, col, layers: rows() }); });
    }
    /* locks go on shelves that can be seen from the start */
    const lockable = mix(S.shelves.filter(sh => !sh.tray && sh.belt === undefined && usable(S, sh)), rnd);
    (level.locks || []).forEach((n, i) => { if (lockable[i]) lockable[i].lock = n; });
    /* take things away: first the free places in front, then a few at the back, until the rest divides by three */
    const open = S.shelves.filter(sh => !sh.tray && usable(S, sh)); let free = level.free;
    for (const sh of mix([...open, ...open], rnd)) if (free && sh.layers[0].filter(Boolean).length > 1) { const at = mix([0, 1, 2].filter(i => sh.layers[0][i]), rnd)[0]; sh.layers[0][at] = null; free--; }
    const back = mix(S.shelves.filter(sh => !sh.tray).flatMap(sh => sh.layers.filter((r, i) => i || !open.includes(sh))), rnd);
    const full = () => S.shelves.reduce((n, sh) => n + sh.layers.flat().filter(Boolean).length, 0);
    back.forEach(r => { if (rnd() < 0.25) r[Math.floor(rnd() * 3)] = null; });
    for (let guard = 0; full() % 3 && guard < 500; guard++) { const r = mix(S.shelves.filter(sh => !sh.tray), rnd)[0].layers.at(-1); if (r.filter(Boolean).length > 1) r[r.findIndex(Boolean)] = null; }
    if (full() % 3) return null;
    /* the kinds in play; with mystery things both colours of a family must be there */
    const fam = mix([...Array(FAMILIES).keys()], rnd), kinds = [];
    for (const f of fam.slice(0, level.pairs || 0)) kinds.push(f * 2, f * 2 + 1);
    for (const f of fam.slice(level.pairs || 0)) if (kinds.length < K) kinds.push(f * 2 + (rnd() < 0.5 ? 1 : 0));
    for (const f of fam) for (const k of [f * 2, f * 2 + 1]) if (kinds.length < K && !kinds.includes(k)) kinds.push(k);
    const total = full() / 3; let bag = [];
    while (bag.length < total) bag.push(...mix(kinds, rnd)); bag = bag.slice(0, total);
    fill(S, bag.flatMap(k => [k, k, k]).map(k => ({ k })), rnd);
    /* some things hide their colour */
    let hide = level.mystery || 0;
    for (const t of mix(items(S), rnd)) if (hide && items(S).some(o => o.k === (t.k ^ 1))) { t.q = 1; hide--; }
    S.total = total; return S;
  }
  /* puts a list of things on every taken place, with no three alike on one row */
  function fill(S, list, rnd) {
    const places = S.shelves.flatMap(sh => sh.layers.flatMap(r => r.map((t, i) => t && [r, i]).filter(Boolean)));
    mix(list, rnd).forEach((t, n) => { const [r, i] = places[n]; r[i] = { ...t, id: t.id || S.ids++ }; });
    const rows = S.shelves.flatMap(sh => sh.layers);
    for (let guard = 0; guard < 200; guard++) {
      const bad = rows.find(triple); if (!bad) return;
      const o = rows[Math.floor(rnd() * rows.length)], j = Math.floor(rnd() * o.length);
      if (o[j]) [bad[0], o[j]] = [o[j], bad[0]];
    }
  }

  /* ---------- a simple player, used to make sure that a board can be finished ---------- */
  const at = (S, k) => fronts(S).filter(p => p.t.k === k);
  function gather(S, k) { // brings three alike together, only with moves a person could make
    const near = at(S, k).filter(p => !p.sh.tray), room = S.shelves.filter(sh => !sh.tray && usable(S, sh));
    const worth = sh => near.filter(p => p.sh === sh).length * 3 + sh.layers[0].filter(t => !t).length;
    const goal = room.sort((a, b) => worth(b) - worth(a))[0], before = S.matches; if (!goal) return false;
    for (let guard = 0; guard < 9 && S.matches === before; guard++) {
      const hole = goal.layers[0].findIndex(t => !t);
      if (hole >= 0) { const p = at(S, k).find(q => q.sh !== goal); if (!p) return false; move(S, [p.sh.id, p.i], [goal.id, hole]); }
      else { const b = blanks(S).find(q => q.sh !== goal), i = goal.layers[0].findIndex(t => t.k !== k); if (!b) return false; move(S, [goal.id, i], [b.sh.id, b.i]); }
    }
    return S.matches > before;
  }
  function solve(S, rnd) {
    for (let guard = 0; guard < 900; guard++) {
      if (won(S)) return true;
      const free = blanks(S), alike = [...tally(fronts(S))].filter(([, l]) => l.length >= 3);
      if (!free.length) return false;
      if (alike.length) { const deep = l => Math.max(...l.map(p => p.sh.layers.length)); alike.sort((a, b) => deep(b[1]) - deep(a[1]) + rnd() - 0.5); gather(S, alike[0][0]); continue; }
      const deep = mix(S.shelves.filter(sh => !sh.tray && usable(S, sh) && more(S, sh) && !empty(sh.layers[0]) && free.filter(b => b.sh !== sh).length >= sh.layers[0].filter(Boolean).length), rnd).sort((a, b) => a.layers[0].filter(Boolean).length - b.layers[0].filter(Boolean).length)[0];
      if (deep && (free.length > 3 || rnd() < 0.5)) { const n = deep.layers.length; while (deep.layers.length === n && S.shelves.includes(deep) && !empty(deep.layers[0])) { const i = deep.layers[0].findIndex(Boolean), b = blanks(S).find(q => q.sh !== deep); if (!b) return false; move(S, [deep.id, i], [b.sh.id, b.i]); } continue; }
      const heads = mix(fronts(S).filter(p => p.sh.tray), rnd).sort((a, b) => at(S, b.t.k).length - at(S, a.t.k).length);
      if (!heads.length) return false;
      move(S, [heads[0].sh.id, 0], [free[0].sh.id, free[0].i]);
    }
    return false;
  }
  function solvable(S, tries, seed) { for (let i = 0; i < tries; i++) if (solve(copy(S), rng(seed * 31 + i))) return true; return false; }

  /* ---------- boosters ---------- */
  /* every place that holds this kind, the easiest to reach first */
  function where(S, k) {
    const list = [];
    for (const sh of S.shelves) sh.layers.forEach((r, d) => r.forEach((t, i) => { if (t?.k === k) list.push({ sh, d, i, t, far: d + (usable(S, sh) ? 0 : 20) }); }));
    return list.sort((a, b) => a.far - b.far);
  }
  function best(S) { // the kind that is closest to being done
    let top = null, cost = 1e9;
    for (const k of new Set(items(S).map(t => t.k))) { const w = where(S, k).slice(0, 3), c = w.reduce((n, p) => n + p.far, 0); if (c < cost) { cost = c; top = k; } }
    return top;
  }
  /* hammer: three alike vanish, wherever they are */
  function hammer(S) {
    const k = best(S); if (k === null) return null;
    const spots = where(S, k).slice(0, 3), log = [{ type: 'smash', items: spots.map(p => ({ ...p.t, shelf: p.sh.id, i: p.i, d: p.d })) }];
    for (const p of spots) p.sh.layers[p.d][p.i] = null;
    S.matches++; count(S, log);
    for (const sh of new Set(spots.map(p => p.sh))) tidy(S, sh, log);
    return log;
  }
  function tidy(S, sh, log) {
    const n = sh.layers.length, front = sh.layers[0], left = sh.layers.filter((r, i) => !empty(r));
    sh.layers = left.length ? left : [Array(size(sh)).fill(null)];
    if (sh.layers[0] !== front && n > 1) log.push({ type: 'forward', shelf: sh.id });
    settle(S, sh, log);
  }
  /* wand: nine things turn into three matches. They trade places with their twins, so nothing is lost */
  function wand(S) {
    const log = [];
    for (let round = 0; round < 3 && !won(S); round++) {
      const front = S.shelves.filter(sh => !sh.tray && usable(S, sh)); if (!front.length) break;
      let pick = null, top = -1e9;
      for (const sh of front) for (const k of new Set(items(S).map(t => t.k))) { const have = sh.layers[0].filter(t => t?.k === k).length, w = have * 10 + sh.layers[0].filter(Boolean).length * 4 - where(S, k).slice(0, 3).reduce((n, p) => n + p.far, 0); if (w > top) { top = w; pick = { sh, k }; } }
      const { sh, k } = pick, touched = new Set();
      for (let i = 0; i < 3; i++) {
        const row = sh.layers[0]; if (row[i]?.k === k) continue;
        const p = where(S, k).find(q => !(q.sh === sh && q.d === 0)); if (!p) break;
        p.sh.layers[p.d][p.i] = row[i]; row[i] = p.t; if (p.sh !== sh) touched.add(p.sh);
      }
      settle(S, sh, log);
      for (const o of touched) if (S.shelves.includes(o)) tidy(S, o, log);
    }
    return log;
  }
  /* refresh: everything is dealt again on the same places, with at least three of them free */
  function refresh(S, seed) {
    if (won(S)) return false;
    for (let n = 0; n < 80; n++) {
      const N = copy(S), rnd = rng(seed + n * 101), all = items(N);
      if (n >= 40) for (const sh of N.shelves) sh.lock = 0; // too few matches left to open the locks
      let need = Math.min(3, all.length - 1) - blanks(N).length;
      for (const sh of mix(N.shelves.filter(x => !x.tray && usable(N, x)), rnd)) if (need > 0 && sh.layers[0].filter(Boolean).length === 3) { sh.layers.push([sh.layers[0][2], null, null]); sh.layers[0][2] = null; need--; }
      fill(N, all, rnd);
      if (N.shelves.some(sh => sh.layers.some(triple)) || stuck(N)) continue;
      if (solvable(N, 5, seed + n)) { Object.assign(S, N); return true; }
    }
    return false;
  }

  /* 1 to 3 stars, from the share of the time that is left */
  const stars = (left, time) => (left >= time * 0.25 ? 3 : left >= time * 0.1 ? 2 : 1);
  /* star points for one match: quick matches in a row are worth more */
  const points = combo => Math.min(15, 2 + 2 * Math.floor(combo / 3));
  return { FAMILIES, create, move, settle, stuck, won, items, fronts, blanks, usable, shelf, hammer, wand, refresh, stars, points, copy, rng, solve, triple };
})();
if (typeof module !== 'undefined') module.exports = SortEngine;
