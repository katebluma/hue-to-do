/* Sets the moves and star limits of the Match levels from thousands of simulated games.
   Each level is played by a casual player until it is won; the moves that took decide the rest:
   enough moves to win as often as goal() says, and stars for the quicker wins.
   Run: node tools/tune-match.js [games] [first level] [last level]. The first 5 levels only get star limits. */
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const E = require('../match-engine.js'), LEVELS = require('../match-levels.js'), LONG = 90;
/* gets harder all the way, with a hard level every 5th and an easier one after it */
const goal = n => 0.92 - ((n - 6) / 44) * 0.4 - (n % 5 === 0 ? 0.13 : 0) + (n % 5 === 1 ? 0.06 : 0);
function length(L, seed) {
  const S = E.create({ ...L, moves: LONG }, seed);
  while (S.moves > 0 && !E.won(S)) {
    const all = E.rate(S), m = Math.random() < 0.5 ? all[0] : all[Math.floor(Math.random() * all.length)];
    E.move(S, m.a, m.b);
  }
  return E.won(S) ? LONG - S.moves : Infinity;
}
if (!isMainThread) {
  const { n, games } = workerData;
  parentPort.postMessage(Array.from({ length: games }, (_, i) => length(LEVELS[n - 1], 17 + i * 7919 + n * 31)));
} else {
  const games = +process.argv[2] || 500, from = +process.argv[3] || 1, to = +process.argv[4] || LEVELS.length;
  const todo = Array.from({ length: to - from + 1 }, (_, i) => from + i), found = {};
  const finish = () => {
    const fs = require('fs'), file = require('path').join(__dirname, '../match-levels.js'); let n = 0;
    const lost = Object.keys(found).filter(n => !isFinite(found[n].moves));
    if (lost.length) { console.error('Nothing saved. Can hardly be finished: level ' + lost); process.exit(1); }
    const text = fs.readFileSync(file, 'utf8').replace(/moves: \d+, stars: \[\d+, \d+\]/g, was => (found[++n] ? `moves: ${found[n].moves}, stars: [${found[n].stars.join(', ')}]` : was));
    if (n !== LEVELS.length) { console.error('Nothing saved. Read ' + n + ' of ' + LEVELS.length + ' levels'); process.exit(1); }
    fs.writeFileSync(file, text);
    for (const [n, f] of Object.entries(found)) console.log(`${n}`.padStart(2), `moves ${f.moves}`.padEnd(9), `stars ${f.stars}`.padEnd(12), `won ${Math.round(f.win * 100)}%`, `3 stars ${Math.round(f.three * 100)}%`, f.moves < 12 || f.moves > 38 ? '  <-- change the map' : '');
  };
  let busy = 0;
  const next = () => {
    const n = todo.shift(); if (!n) return busy || finish();
    busy++;
    new Worker(__filename, { workerData: { n, games } }).on('message', took => {
      took.sort((a, b) => a - b);
      const share = p => took[Math.min(games - 1, Math.floor(p * games))], under = m => took.filter(t => t <= m).length / games;
      const moves = n <= 5 ? LEVELS[n - 1].moves : share(goal(n)), win = under(moves);
      const two = Math.max(2, moves - share(win * 0.6)), three = Math.max(two + 2, moves - share(win * 0.22));
      found[n] = { moves, stars: [two, three], win, three: under(moves - three) };
    }).on('error', e => { throw e; }).on('exit', () => { busy--; next(); });
  };
  for (let i = 0; i < 8; i++) next();
}
