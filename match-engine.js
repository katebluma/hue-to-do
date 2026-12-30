/* The rules of Match, with no drawing in here. A move is worked out in full at once and
   returned as a list of steps, which match.js then plays back as animation.
   Tiles: { id, k: colour 0-4, sp: special } or { id, f: 1 to 3 } for a faded tile.
   Specials: h / v stripe, b burst, f flyer (butterfly), p hue tile (has no colour). */
const MatchEngine = (() => {
  const FLIGHT = 640;
  const rnd = S => (S.rng = (S.rng * 16807) % 2147483647) / 2147483647;
  const pick = (S, list) => list[Math.floor(rnd(S) * list.length)];
  const free = t => t && !t.f; // can be moved and matched
  const colour = t => (free(t) && t.sp !== 'p' ? t.k : -1);

  /* map letters: . no slot, o open, g glaze, 1-3 faded with that many layers, b faded on top of glaze */
  function aims(level) {
    const count = l => [...level.map.join('')].filter(c => l.includes(c)).length, out = {};
    if (count('gb')) out.glaze = count('gb');
    if (count('123b')) out.faded = count('123b');
    return Object.assign(out, level.collect);
  }
  /* 1 star for finishing, more for finishing with moves to spare */
  const stars = (level, left) => 1 + level.stars.filter(n => left >= n).length;
  function create(level, seed) {
    const map = level.map.join(''), rows = level.map.length, cols = level.map[0].length;
    const S = { rows, cols, colors: level.colors, moves: level.moves, rng: (seed % 2147483646) + 1, nid: 1, goals: aims(level),
      hole: [...map].map(c => c === '.'), glaze: [...map].map(c => +(c === 'g' || c === 'b')), at: [...map].map(() => null) };
    [...map].forEach((c, i) => { if ('123b'.includes(c)) S.at[i] = { id: S.nid++, f: +c || 1 }; });
    do {
      map.split('').forEach((c, i) => {
        if (c !== 'o' && c !== 'g') return;
        S.at[i] = null;
        const ok = S.colors.filter(k => { S.at[i] = { k }; const bad = groups(S).length; S.at[i] = null; return !bad; });
        S.at[i] = { id: S.nid++, k: pick(S, ok.length ? ok : S.colors) };
      });
    } while (groups(S).length || !moves(S).length);
    return S;
  }
  const copy = S => ({ ...S, goals: { ...S.goals }, glaze: [...S.glaze], at: S.at.map(t => t && { ...t }) });
  const won = S => Object.values(S.goals).every(n => n <= 0);

  /* lines of 3 or more and 2x2 squares; ones that touch are joined into a group */
  function groups(S) {
    const { rows, cols } = S, parts = [], K = S.at.map(colour);
    const line = (n, m, at, dir) => {
      for (let a = 0; a < n; a++) for (let b = 0; b < m;) {
        const k = K[at(a, b)]; let e = b + 1;
        while (e < m && K[at(a, e)] === k) e++;
        if (k >= 0 && e - b >= 3) parts.push({ cells: Array.from({ length: e - b }, (_, i) => at(a, b + i)), [dir]: e - b });
        b = e;
      }
    };
    line(rows, cols, (r, c) => r * cols + c, 'h');
    line(cols, rows, (c, r) => r * cols + c, 'v');
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c, k = K[i];
      if (k >= 0 && K[i + 1] === k && K[i + cols] === k && K[i + cols + 1] === k) parts.push({ cells: [i, i + 1, i + cols, i + cols + 1], sq: 1 });
    }
    const out = [];
    for (const p of parts) {
      const g = { cells: new Set(p.cells), h: p.h || 0, v: p.v || 0, sq: p.sq || 0, cross: null };
      for (let j = out.length - 1; j >= 0; j--) {
        const o = out[j], shared = [...o.cells].filter(i => g.cells.has(i));
        if (!shared.length) continue;
        if ((o.h && g.v) || (o.v && g.h)) g.cross ??= shared[0];
        o.cells.forEach(i => g.cells.add(i));
        g.h = Math.max(g.h, o.h); g.v = Math.max(g.v, o.v); g.sq ||= o.sq; g.cross ??= o.cross;
        out.splice(j, 1);
      }
      out.push(g);
    }
    for (const g of out) { const m = Math.max(g.h, g.v); g.kind = m >= 5 ? 'p' : g.h && g.v ? 'b' : m === 4 ? 's' : g.sq ? 'f' : ''; }
    return out;
  }

  const near = (S, i) => {
    const c = i % S.cols, out = [];
    if (c) out.push(i - 1); if (c < S.cols - 1) out.push(i + 1);
    if (i >= S.cols) out.push(i - S.cols); if (i + S.cols < S.at.length) out.push(i + S.cols);
    return out;
  };
  function can(S, a, b) {
    const A = S.at[a], B = S.at[b];
    if (!free(A) || !free(B) || !near(S, a).includes(b)) return false;
    if (A.sp === 'p' || B.sp === 'p' || (A.sp && B.sp)) return true;
    if (A.k === B.k) return false;
    S.at[a] = B; S.at[b] = A;
    const ok = groups(S).some(g => g.cells.has(a) || g.cells.has(b));
    S.at[a] = A; S.at[b] = B;
    return ok;
  }
  function moves(S) {
    const out = [];
    S.at.forEach((t, i) => {
      if (!free(t)) return;
      if ((i + 1) % S.cols && can(S, i, i + 1)) out.push([i, i + 1]);
      if (i + S.cols < S.at.length && can(S, i, i + S.cols)) out.push([i, i + S.cols]);
    });
    return out;
  }

  /* one round of clearing. Everything is queued with a time in ms, so chain reactions spread outwards. */
  function wave(S, { found = [], focus = [], swipe, begin }) {
    const { rows, cols } = S, q = [], done = new Set(), hurtNow = new Set(), aimed = new Set();
    const step = { type: 'clear', gone: [], fx: [], made: [], turned: [], faded: [], glaze: [], end: 0 };
    const soon = (t, fn) => q.push({ t, fn });
    const goal = (key, n = 1) => { if (S.goals[key] > 0) S.goals[key] = Math.max(0, S.goals[key] - n); };
    const hurt = (i, t) => {
      const T = S.at[i];
      if (!T?.f || hurtNow.has(i)) return;
      hurtNow.add(i); T.f--; step.faded.push({ i, t, id: T.id, left: T.f });
      if (!T.f) { S.at[i] = null; goal('faded'); }
    };
    const clear = (i, t, into = null, quiet = false) => {
      const T = S.at[i];
      if (!T || done.has(i)) return;
      if (T.f) return hurt(i, t);
      done.add(i); S.at[i] = null;
      step.gone.push({ i, t, id: T.id, k: T.k, into });
      if (T.sp !== 'p') goal(T.k);
      if (S.glaze[i]) { S.glaze[i] = 0; step.glaze.push({ i, t }); goal('glaze'); }
      if (T.sp && !quiet) trigger(T.sp, T.k, i, t + 60);
    };
    const beam = (dir, i, k, t) => {
      const r = Math.floor(i / cols), c = i % cols;
      step.fx.push({ t, type: 'beam', dir, i, k });
      for (let j = 0; j < (dir === 'h' ? cols : rows); j++) {
        const at = dir === 'h' ? r * cols + j : j * cols + c, d = t + 40 * Math.abs(j - (dir === 'h' ? c : r));
        soon(d, () => clear(at, d));
      }
    };
    const blast = (i, k, t, R) => {
      const r = Math.floor(i / cols), c = i % cols;
      step.fx.push({ t, type: 'burst', i, k, R });
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const a = Math.abs(y - r), b = Math.abs(x - c), d = t + 45 * Math.max(a, b);
        if (Math.max(a, b) <= R || (a + b === R + 1 && !(a && b))) soon(d, () => clear(y * cols + x, d));
      }
    };
    /* a butterfly goes wherever it helps the goal most */
    const target = () => {
      const left = S.at.map((t, i) => i).filter(i => S.at[i] && !aimed.has(i) && !done.has(i) && !hurtNow.has(i));
      const want = left.filter(i => (S.at[i].f && S.goals.faded > 0) || (S.glaze[i] && S.goals.glaze > 0));
      const some = want.length ? want : left.filter(i => S.goals[colour(S.at[i])] > 0);
      return pick(S, some.length ? some : left);
    };
    const fly = (i, k, t, carry) => {
      const to = target();
      if (to === undefined) return;
      aimed.add(to); step.fx.push({ t, type: 'fly', i, to, k, carry, dur: FLIGHT });
      soon(t + FLIGHT, () => { clear(to, t + FLIGHT); if (carry) trigger(carry, k, to, t + FLIGHT); });
    };
    /* the hue tile reaches every tile of one colour */
    const reach = (i, k, t, turn) => {
      const all = S.at.map((T, j) => j).filter(j => !done.has(j) && colour(S.at[j]) === k), hits = [];
      all.forEach((j, n) => {
        const d = t + 140 + n * 45; hits.push({ i: j, t: d });
        if (!turn) return soon(d + 120, () => clear(j, d + 120));
        const T = S.at[j];
        if (!T.sp) { T.sp = turn === 'b' || turn === 'f' ? turn : rnd(S) < 0.5 ? 'h' : 'v'; step.turned.push({ i: j, t: d, id: T.id, sp: T.sp }); }
        const go = t + 140 + all.length * 45 + 260 + n * 90;
        soon(go, () => clear(j, go));
      });
      step.fx.push({ t, type: 'reach', i, hits });
    };
    const most = () => {
      const n = S.colors.map(k => S.at.filter(t => colour(t) === k).length);
      return S.colors[n.indexOf(Math.max(...n))];
    };
    function trigger(sp, k, i, t) {
      if (sp === 'h' || sp === 'v') beam(sp, i, k, t);
      else if (sp === 'b') blast(i, k, t, 1);
      else if (sp === 'f') fly(i, k, t);
      else reach(i, most(), t);
    }

    for (const g of found) {
      let pos = null;
      if (g.kind) {
        pos = focus.find(i => g.cells.has(i)) ?? g.cross ?? [...g.cells][Math.floor(g.cells.size / 2)];
        const sp = g.kind !== 's' ? g.kind : swipe || (g.h ? 'v' : 'h');
        step.made.push({ i: pos, tile: { id: S.nid++, k: colour(S.at[pos]), sp } });
      }
      for (const i of g.cells) soon(0, () => clear(i, 0, pos));
      for (const i of new Set([...g.cells].flatMap(j => near(S, j)))) soon(0, () => hurt(i, 0));
    }
    begin?.({ clear, beam, blast, fly, reach, soon });
    while (q.length) {
      let m = 0;
      for (let j = 1; j < q.length; j++) if (q[j].t < q[m].t) m = j;
      const e = q.splice(m, 1)[0]; step.end = Math.max(step.end, e.t); e.fn();
    }
    for (const m of step.made) S.at[m.i] = { ...m.tile };
    return step;
  }

  /* tiles drop one slot per tick; slots under a faded tile are filled from the sides */
  function fall(S) {
    const { rows, cols, at, hole } = S, paths = new Map();
    const note = (t, tick, r, c, from) => {
      if (!paths.has(t.id)) paths.set(t.id, { id: t.id, tile: from.fresh ? { ...t } : null, path: [[tick - 1, from.r, from.c]] });
      const p = paths.get(t.id).path; if (p.at(-1)[0] < tick - 1) p.push([tick - 1, p.at(-1)[1], p.at(-1)[2]]);
      p.push([tick, r, c]);
    };
    let tick = 0, busy = true;
    while (busy) {
      busy = false; tick++;
      const moved = new Set();
      const shut = at.map(() => false); // cells with a faded tile somewhere above
      for (let c = 0; c < cols; c++) for (let r = 1; r < rows; r++) { const u = (r - 1) * cols + c; shut[u + cols] = !hole[u] && (shut[u] || !!at[u]?.f); }
      for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (hole[i] || at[i]) continue;
        const take = (j, x) => { const t = at[j]; at[j] = null; at[i] = t; moved.add(t.id); note(t, tick, r, c, { r: r - 1, c: x }); busy = true; };
        const up = i - cols;
        if (r === 0 || hole[up]) {
          const t = { id: S.nid++, k: pick(S, S.colors) };
          at[i] = t; moved.add(t.id); note(t, tick, r, c, { r: r - 1, c, fresh: true }); busy = true;
        } else if (free(at[up])) { if (!moved.has(at[up].id)) take(up, c); }
        else if (shut[i]) {
          const sides = [-1, 1].filter(d => c + d >= 0 && c + d < cols && !hole[up + d] && free(at[up + d]) && !moved.has(at[up + d].id) && (hole[i + d] || at[i + d]));
          if (sides.length) { const d = pick(S, sides); take(up + d, c + d); }
        }
      }
    }
    return { type: 'fall', paths: [...paths.values()], ticks: tick - 1 };
  }

  function settle(S, steps, rounds = 40) {
    let n = 0;
    while (n < rounds) {
      const f = fall(S); if (f.paths.length) steps.push(f);
      const found = groups(S); if (!found.length) break;
      steps.push(Object.assign(wave(S, { found }), { chain: ++n }));
    }
    return steps;
  }

  /* mixes the loose tiles until there is a move to make */
  function mix(S) {
    const spots = S.at.map((t, i) => i).filter(i => free(S.at[i])), tiles = spots.map(i => S.at[i]);
    for (let n = 0; n < 600; n++) {
      if (n > 200) for (const t of tiles) if (!t.sp) t.k = pick(S, S.colors);
      for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
      spots.forEach((s, i) => { S.at[s] = tiles[i]; });
      if (!groups(S).length && moves(S).length) break;
      if (n === 599) tiles[0].sp = 'p'; // never leave the player stuck
    }
    return { type: 'mix', to: spots.map(i => ({ i, id: S.at[i].id, k: S.at[i].k, sp: S.at[i].sp })) };
  }

  function move(S, a, b, rounds) {
    if (!can(S, a, b)) return null;
    const A = S.at[a], B = S.at[b], steps = [{ type: 'swap', a, b }], swipe = Math.abs(a - b) === 1 ? 'h' : 'v';
    S.at[a] = B; S.at[b] = A; S.moves--; // the dragged tile is now at b
    const [x, y] = [A.sp, B.sp], has = s => x === s || y === s, stripe = s => s === 'h' || s === 'v';
    let first;
    if (x === 'p' || y === 'p' || (x && y)) {
      const both = w => { w.clear(a, 0, b, true); w.clear(b, 0, null, true); };
      const r = Math.floor(b / S.cols), c = b % S.cols;
      first = wave(S, { begin: w => {
        if (x === 'p' && y === 'p') { both(w); S.colors.forEach((k, n) => w.soon(n * 160, () => w.reach(b, k, n * 160))); S.at.forEach((t, i) => t?.f && w.soon(900, () => w.clear(i, 900))); }
        else if (has('p')) { const at = x === 'p' ? b : a, o = x === 'p' ? B : A; w.clear(at, 0, null, true); w.reach(at, o.k, 60, o.sp); }
        else if (stripe(x) && stripe(y)) { both(w); w.beam('h', b, A.k, 60); w.beam('v', b, B.k, 60); }
        else if (has('f') && x === y) { both(w); [0, 1, 2].forEach(n => w.soon(60 + n * 110, () => w.fly(b, n % 2 ? B.k : A.k, 60 + n * 110))); }
        else if (has('f')) { both(w); w.fly(b, A.k, 60, x === 'f' ? y : x); }
        else if (x === y) { both(w); w.blast(b, A.k, 60, 2); }
        else { both(w); // stripe and burst: three rows and three columns
          for (const d of [0, -1, 1]) {
            if (r + d >= 0 && r + d < S.rows) w.beam('h', b + d * S.cols, A.k, 60 + Math.abs(d) * 60);
            if (c + d >= 0 && c + d < S.cols) w.beam('v', b + d, B.k, 60 + Math.abs(d) * 60);
          }
        }
      } });
      first.big = true;
    } else first = wave(S, { found: groups(S), focus: [b, a], swipe });
    steps.push(Object.assign(first, { chain: 0 }));
    if (rounds === 0) return steps; // only looking ahead
    settle(S, steps);
    if (!won(S) && S.moves > 0 && !moves(S).length) steps.push(mix(S));
    return steps;
  }

  /* after a win every move left becomes a special tile, and everything goes off */
  function finale(S) {
    const steps = [], plain = S.at.map((t, i) => i).filter(i => free(S.at[i]) && !S.at[i].sp), list = [];
    for (let n = Math.min(S.moves, 9); n > 0 && plain.length; n--) {
      const i = plain.splice(Math.floor(rnd(S) * plain.length), 1)[0];
      S.at[i].sp = pick(S, ['h', 'v', 'h', 'v', 'b']); list.push({ i, id: S.at[i].id, sp: S.at[i].sp });
    }
    if (list.length) steps.push({ type: 'place', list, moves: S.moves });
    S.moves = 0;
    for (let n = 0; n < 2; n++) { // kept short: the player is waiting
      const sp = S.at.map((t, i) => i).filter(i => S.at[i]?.sp);
      if (!sp.length) break;
      steps.push(Object.assign(wave(S, { begin: w => sp.forEach((i, j) => w.soon(j * 130, () => w.clear(i, j * 130))) }), { chain: 0 }));
      settle(S, steps, n ? 0 : 2);
    }
    return steps;
  }

  /* how useful each move is, judged only by what it clears straight away */
  function rate(S) {
    const total = s => Object.values(s.goals).reduce((a, b) => a + b, 0), worth = { h: 5, v: 5, b: 7, f: 5, p: 14 };
    return moves(S).flatMap(([a, b]) => [[a, b], [b, a]]).map(([a, b]) => {
      const s = copy(S), was = total(s), steps = move(s, a, b, 0), w = steps[1];
      const spent = w.gone.reduce((n, g) => n + (S.at[g.i === b ? a : g.i === a ? b : g.i]?.sp ? 2 : 0), 0);
      return { a, b, score: (was - total(s)) * 4 + w.faded.length * 3 + w.made.reduce((n, m) => n + worth[m.tile.sp], 0) + w.gone.length * 0.3 - spent };
    }).sort((x, y) => y.score - x.score);
  }
  return { create, aims, stars, move, moves, can, groups, finale, rate, won, copy, near };
})();
if (typeof module !== 'undefined') module.exports = MatchEngine;
