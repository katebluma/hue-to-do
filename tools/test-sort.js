/* Deals every Sort level many times, checks the rules with random moves and boosters, and prints how
   often a simple player finishes. Run: node tools/test-sort.js [boards per level] */
const E = require('../sort-engine.js'), LEVELS = require('../sort-levels.js');
const boards = +process.argv[2] || 20, fail = (m, S) => { console.error('FAILED:', m, JSON.stringify(S).slice(0, 600)); process.exit(1); };
function check(S, why) {
  const ids = new Set(), n = {};
  for (const t of E.items(S)) { if (ids.has(t.id)) fail(why + ': same thing twice', S); ids.add(t.id); n[t.k] = (n[t.k] || 0) + 1; }
  if (Object.values(n).some(x => x % 3)) fail(why + ': not in threes', S);
  for (const sh of S.shelves) { if (!sh.layers.length) fail(why + ': no rows', S); if (E.triple(sh.layers[0]) && !sh.lock) fail(why + ': match left standing', S); if (sh.layers.length > 1 && sh.layers.some(r => r.every(t => !t))) fail(why + ': empty row', S); if (sh.lock < 0) fail(why + ': lock', S); }
  if (E.items(S).length !== (S.total - S.matches) * 3) fail(why + ': count', S);
}
LEVELS.forEach((L, i) => {
  let win = 0, slow = 0, total = 0, free = 0;
  for (let b = 0; b < boards; b++) {
    const t0 = process.hrtime.bigint(), S = E.create(L, b * 1013 + i), ms = Number(process.hrtime.bigint() - t0) / 1e6; slow = Math.max(slow, ms);
    check(S, 'deal'); total += S.total; free += E.blanks(S).length;
    for (let p = 0; p < 6; p++) if (E.solve(E.copy(S), E.rng(p + 5000 + b))) win++;
    const R = E.copy(S), rnd = E.rng(b);
    for (let m = 0; m < 300 && !E.won(R); m++) {
      const f = E.fronts(R), e = E.blanks(R), x = rnd();
      if (x < 0.04) E.hammer(R); else if (x < 0.06) E.wand(R); else if (x < 0.07 || !e.length || E.stuck(R)) { if (!E.refresh(R, m + b)) fail('refresh found nothing', R); }
      else { const a = f[Math.floor(rnd() * f.length)], z = e[Math.floor(rnd() * e.length)]; if (a) E.move(R, [a.sh.id, a.i], [z.sh.id, z.i]); }
      check(R, 'play ' + m);
    }
  }
  const mt = total / boards;
  console.log(`${String(i + 1).padStart(2)}  ${L.stack ? 'stack' : L.belts ? 'belts' : L.tray ? 'trays' : 'deep '}  ${mt.toFixed(0).padStart(3)} matches  ${String(Math.round(mt * L.pace)).padStart(4)} s  free ${(free / boards).toFixed(1)}  won ${Math.round(win / boards / 6 * 100)}%  slowest deal ${slow.toFixed(0)} ms`);
});
