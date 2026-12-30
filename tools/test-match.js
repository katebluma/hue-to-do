/* Plays every Match level many times with a simulated player, checks that the rules hold,
   and prints how often each level is won. Run: node tools/test-match.js [games] [level]
   One level per run is quicker: start several at once. */
const E = require('../match-engine.js'), LEVELS = require('../match-levels.js');
const games = +process.argv[2] || 300;
const only = +process.argv[3] || 0;
const fail = (msg, S) => { console.error('FAILED:', msg, JSON.stringify(S)); process.exit(1); };
function check(S, L) {
  const ids = new Set();
  S.at.forEach((t, i) => {
    if (S.hole[i] && t) fail('tile in a gap', S);
    if (t) { if (ids.has(t.id)) fail('same tile twice', S); ids.add(t.id); if (!t.f && t.sp !== 'p' && !S.colors.includes(t.k)) fail('strange colour', S); }
  });
  if (E.groups(S).length) fail('a match was left on the board', S);
  if ('glaze' in S.goals && S.goals.glaze !== S.glaze.reduce((a, b) => a + b)) fail('glaze count', S);
  if ('faded' in S.goals && S.goals.faded !== S.at.filter(t => t?.f).length) fail('faded count', S);
}
/* replays the steps on a separate board, as the screen does, and compares */
function follow(V, steps, S) {
  for (const s of steps) {
    if (s.type === 'swap') [V[s.a], V[s.b]] = [V[s.b], V[s.a]];
    if (s.type === 'clear') { for (const g of s.gone) { if (V[g.i] !== g.id) fail('cleared the wrong tile', S); V[g.i] = null; } for (const f of s.faded) if (!f.left) V[f.i] = null; for (const m of s.made) V[m.i] = m.tile.id; }
    if (s.type === 'fall') { for (const p of s.paths) { const i = V.indexOf(p.id); if (i >= 0) V[i] = null; } for (const p of s.paths) { const [, r, c] = p.path.at(-1); V[r * S.cols + c] = p.id; } }
    if (s.type === 'mix') for (const t of s.to) V[t.i] = t.id;
  }
  S.at.forEach((t, i) => { if ((t?.id ?? null) !== (V[i] ?? null)) fail('screen and rules disagree at ' + i, S); });
}
/* skill: how often the player spots the best move; otherwise any move */
function play(L, seed, skill) {
  const S = E.create(L, seed); check(S, L);
  const V = S.at.map(t => t?.id ?? null); let longest = 0, mixes = 0;
  while (S.moves > 0 && !E.won(S)) {
    const all = E.rate(S); if (!all.length) fail('no move to make', S);
    const m = Math.random() < skill ? all[0] : all[Math.floor(Math.random() * all.length)];
    const steps = E.move(S, m.a, m.b); if (!steps) fail('good move refused', S);
    follow(V, steps, S); check(S, L);
    longest = Math.max(longest, steps.length); mixes += steps.some(s => s.type === 'mix');
  }
  const win = E.won(S), left = S.moves;
  if (win) follow(V, E.finale(S), S);
  return { win, left, longest, mixes };
}
const JOURNEYS = new Function(require('fs').readFileSync(require('path').join(__dirname, '../levels.js'), 'utf8') + ';return JOURNEYS')();
const names = new Set(JOURNEYS.flatMap(j => j.levels.map(l => l.name)));
LEVELS.forEach((L, n) => {
  if (only && only !== n + 1) return;
  const bad = m => { console.error(`Level ${n + 1}: ${m}`); process.exit(1); };
  if (L.map.some(r => r.length !== L.map[0].length || /[^.og123b]/.test(r))) bad('uneven map or unknown letter');
  if (!names.has(L.end)) bad('no gradient called ' + L.end);
  if (Object.keys(L.collect || {}).some(k => !L.colors.includes(+k))) bad('collects a colour it does not have');
  if (!(L.stars.length === 2 && 0 < L.stars[0] && L.stars[0] < L.stars[1] && L.stars[1] < L.moves)) bad('strange star limits');
  if (LEVELS.findIndex(o => o.end === L.end) !== n) bad('gradient used twice');
  const t = Date.now(), out = [0.2, 0.5, 0.9].map(skill => {
    const r = Array.from({ length: games }, (_, i) => play(L, 1 + i * 7919 + n * 31, skill)), w = r.filter(x => x.win);
    return `${Math.round((100 * w.length) / games)}% (${(w.reduce((a, x) => a + x.left, 0) / (w.length || 1)).toFixed(1)} left)`;
  });
  console.log(`Level ${n + 1}  careless ${out[0]}  casual ${out[1]}  careful ${out[2]}  ${Date.now() - t}ms`);
});
