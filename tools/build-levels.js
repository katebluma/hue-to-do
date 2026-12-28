/* Makes ../levels.js. Run: node tools/build-levels.js
   Each line below is one puzzle: name | four corner colours. "*" reuses a hand-made original.
   The script fills in the colours between the corners, picks the fixed tiles, and measures
   difficulty so every journey climbs from easier to harder. */
const fs = require('fs'), path = require('path');
const { sampleLab, hexToLab, labToRgb } = new Function(fs.readFileSync(path.join(__dirname, '../color.js'), 'utf8') + ';return {sampleLab,hexToLab,labToRgb}')();
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const originals = Object.fromEntries(require('./originals.js').map(l => [l.name, l]));

const PLAN = [
  { id: 'soft-landing', name: 'Soft Landing', from: 10, to: 36, floor: 0.045, warp: [0, 0.04], mesh: [[2,2],[2,2],[2,3]],
    grids: [[3,4,4],[3,5,3],[4,4,3],[4,5,6],[4,6,6],[5,5,3]], list: `
First Light|*
Milk & Honey|fff3cf ffb347 f7a6c4 8a5a9e
Cotton|ffd0e4 b8e0ff ff9e7a 6f8cff
Pancake Sunday|ffe9a8 ff8f5a 9ad8c0 a0447a
Warm Socks|ffb3a0 e0415f ffe08a 5a4fb0
Window Seat|bfe9ff 4f8df0 ffe0a0 e8608a
Pear Tree|eaf58a 3fae7a ffc58a 2f6f9a
Paper Lantern|fff0b0 ff6a4a ffa6d0 7a3fc0
Bubble Bath|c8f4ff ff9ad0 6aa8ff 8f4fe0
Apricot|ffd9a0 ff7a4f f290b0 7a2f7a
Lagoon|*
Clean Sheets|e6f0ff 8ab0ff ffd0c0 c060b0
Lemonade|fff27a 8fe0a0 ffa04a e84f7a
Rain Boots|ffe04a 2fa8c0 f07a5a 2f3f9a
Sea Glass|d0f7e0 3fc0b0 8ac0ff 2f5fb0
Rosewater|ffe0e4 ff7fa0 d0a0ff 5f3fb0
Late Peach|*
Birdsong|ffe680 5fd0c8 ff8fb0 4a5fe0
Soft Serve|fff0d8 ffa0b8 a8e6c8 6a70e0
Marmalade|ffd05a f0602f ff9fb0 8a2f5f
Picnic|c8f080 ffe27a 4fb8d8 f0607a
Blue Hour Tea|a8d8ff 4a50c0 ffc8a8 b0407f
Garden Gate|a8ec90 ffd870 3a9fb8 c84fa0
Slow Dance|ffb0c8 ff7a5a 9a70f0 3a2a8a
Golden Nap|ffeea0 ff9a4a d078c0 3f4fb8` },
  { id: 'sugar-coast', name: 'Sugar Coast', from: 24, to: 62, floor: 0.034, warp: [0.03, 0.07], mesh: [[2,3],[3,3],[3,3]],
    grids: [[4,5,3],[4,6,4],[5,5,4],[4,7,2],[5,6,6],[5,7,6]], list: `
Flip Flops|ffe45a ff6f91 3fd0d0 5a4fe0
Saltwater Taffy|ffc0e0 8fe0e8 ff7f7f 7a5fe8
Beach Glass|c0f5d0 2fa0b8 ffe0a0 3f50a8
Key Lime|f0fa9a 4fc870 ffd08a 1f7f9a
Pink Sand|ffe0d0 ff7fa8 f7b070 5a3f9f
Boardwalk|ffc84a f0503f 5ad0e0 3f2f90
Snow Cone|ff7a90 ffe070 5ab8ff 8a4ff0
Paloma|ffd8a0 ff5f6f b8e87a d04fa0
Sunscreen|fff5b0 ffb04a 8ae0e0 f0609a
Parasail|ff8a5a ffe06a 3a8af0 30d0b0
Cabana|ff6fa0 ffd0a0 2fb0a0 2a3f90
Low Tide|d8f0d0 5fb8c8 e8b890 3a4a90
Jellyfish|ffb8f0 8a6fff 7fe8f0 2a3fb0
Guava|ffd08a ff5f7a a8e890 b03f90
Mermaid Hair|8af0d0 3a90e0 ff9fd0 6a3fd0
Citrus Swim|fff06a ff8a3a 5fe0a0 2080d0
Coral Reef|ff8a70 ffd0b0 d03f80 2fb8c0
Dolphin Hour|b0e0ff 4f70d0 ffb0a0 4a2f80
Piña|fff3a0 a0e070 ff9a50 2f9a90
Tidepool|*
Sherbet|*
Riptide|a0f0d0 2a80d0 f0a0d0 1f2f80
Sunburn|ffe090 ff4f4f ff90c0 7a1f7a
Sugar Kelp|e0f090 2f9f80 f0b060 1f4080
Motel Pool|5fe8f0 ff80b0 3060e0 ffb060` },
  { id: 'fever-garden', name: 'Fever Garden', from: 42, to: 100, floor: 0.028, warp: [0.05, 0.09], mesh: [[3,3],[3,3],[3,4]],
    grids: [[5,6,3],[5,7,6],[5,8,3],[6,7,5],[6,8,8]], list: `
Wet Leaves|d0f07a 1f9a6a 5fd0c0 1f3f70
Passionfruit|ffd84a e0508a 8a3fc0 2f1a60
Orchid|ffd0f0 c04fe0 ff9f90 4a2f9f
Hothouse|ffe070 f0503f 60c870 7a1f70
Parrot|ff4f4f ffd040 2fb070 2050d0
Nectar|fff0a0 ff8a4a f060a0 5a2f90
Moss & Flame|b0d850 ff7030 1f7a6a 9a1f5f
Dragonfruit|ff5fb0 fff0d0 5fb850 6a2fa0
Butterfly|ffb02f ff6fb0 2f9fe0 3a1f80
Monsoon|8fe0d8 2a6fb0 a070e0 1a2a60
Papaya|ffe08f ff6a3a a0d860 c02f70
Hummingbird|40e0a0 2a70e0 ff5f80 5a1f90
Venus Trap|c8f060 f0508a 2a9a70 7a1f50
Mango Fever|ffd02f ff5a3a ffa0c0 8a2fb0
Fern Room|e0f8a0 2fb090 70a030 10505f
Bee Line|ffe83f ff903f 50b8f0 b03fa0
Lotus|ffe0ea f060b0 60d0c0 3f3fb0
Hibiscus|*
Firefly|e8f85f 2f9f90 ff8f50 2a2070
Poison Apple|a0f050 ff3f5f 1f8a90 5a1060
Jungle Gym|ffc83f 30c080 f04f90 2040b0
Night Bloom|ffb0e0 7a3fe0 3ad0b0 1a1f70
Peacock|3fe0b0 2050c0 d0e050 7a20a0
Carnivore|ff7a5a a01f5f ffe09f 2f7f6f
Fever Dream|ffe060 ff50a0 40e0e0 5020c0` },
  { id: 'edge-of-night', name: 'Edge of Night', from: 68, to: 190, floor: 0.021, warp: [0.06, 0.11], mesh: [[3,4],[4,4],[4,4]],
    grids: [[6,7,2],[6,8,5],[6,9,5],[7,8,5],[7,9,4],[7,10,2],[8,10,2]], list: `
Aurora|*
Northern Sky|*|6x8
Last Train|ffb070 d0407f 4f60d0 14184f|6x7
Neon Rain|ff4fa0 3fe0f0 5a2fd0 102060
City Glow|ffd070 f0506f 5a50d0 10204f
Moth Light|fff0c0 c08fe0 f0906f 2a2060
Blackberry|f090c0 6a2fb0 c0306f 1a1040
Opal|*
Satellite|b0f0ff 4a60e0 f0a0d0 1f1550
Ultraviolet|7af0f0 6a30ff ff60d0 1a0f60
Static|c0ffd0 f070c0 3f70f0 2a1050
Midnight Swim|5fe0e0 1f50b0 9060f0 0a1840
Prism|*|7x9
Comet Tail|fff0b0 50b0f0 f0609f 1a1a60
Velvet|ff8fa0 8f1f60 a080f0 1a1048
Eclipse|ffc050 b0304f 3f70c0 0f1030
Phosphor|c0ff70 10a0a0 5050f0 100f50
Dark Matter|60d0c0 3a2fa0 e04f90 0c1038
Insomnia|a0b8ff ff70a0 3040c0 200a50
Moon Garden|e8f8d0 60a0e0 b060d0 101f50
Solar Wind|ffe04f ff4f50 30c0d0 3010a0
Event Horizon|ff9f4f ff3f90 3a60f0 08082a
Constellation|f0e0ff 5f80ff ff90a0 10104a
Deep Field|8ff0e0 4060f0 ff6fa0 140a40
Hue To Done|ff5f5f ffe050 5a30e0 20d0c0` },
];

const rng = s => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const chroma = p => Math.hypot(p[1], p[2]);
const inGamut = lab => { const back = hexToLab(toHex(lab)); return dist(back, lab) < 0.012; };
const toHex = lab => '#' + labToRgb(lab).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function fit(lab) { let p = lab; for (let i = 0; i < 40 && !inGamut(p); i++) p = [p[0], p[1] * 0.95, p[2] * 0.95]; return toHex(p); }

/* fill the colours between the corners: follow the blend, then lean into a vivid nearby hue */
function mesh(corners, C, R, rand) {
  const lab = corners.map(hexToLab);
  return Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => {
    const u = c / (C - 1), v = r / (R - 1);
    if ((u === 0 || u === 1) && (v === 0 || v === 1)) return corners[v * 2 + u];
    const base = [0, 1, 2].map(k => lerp(lerp(lab[0][k], lab[1][k], u), lerp(lab[2][k], lab[3][k], u), v));
    const near = lab[(rand() < 0.75 ? Math.round(v) : 1 - Math.round(v)) * 2 + (rand() < 0.75 ? Math.round(u) : 1 - Math.round(u))];
    const hue = Math.atan2(near[2], near[1]) + (rand() - 0.5) * 1.5, ch = 0.11 + rand() * 0.09;
    const mix = 0.35 + rand() * 0.5;
    // oranges, yellows and limes only stay clean when they are light
    const deg = ((hue * 180) / Math.PI + 720) % 360, warm = deg > 35 && deg < 135;
    const light = base[0] + (rand() - 0.4) * 0.14;
    return fit([warm ? Math.max(0.78, light) : light, lerp(base[1], Math.cos(hue) * ch, mix), lerp(base[2], Math.sin(hue) * ch, mix)]);
  }));
}

/* fixed tiles: corners, then point-symmetric pairs spread as far from each other as possible */
function anchors(cols, rows, count, rand) {
  const out = [[0, 0], [0, cols - 1], [rows - 1, 0], [rows - 1, cols - 1]];
  while (out.length < count) {
    let best = null, bs = -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (out.some(o => o[0] === r && o[1] === c)) continue;
      const s = Math.min(...out.map(o => Math.hypot(o[0] - r, o[1] - c))) + rand() * 0.8;
      if (s > bs) { bs = s; best = [r, c]; }
    }
    out.push(best);
    const twin = [rows - 1 - best[0], cols - 1 - best[1]];
    if (out.length < count && !out.some(o => o[0] === twin[0] && o[1] === twin[1])) out.push(twin);
  }
  return out;
}

/* difficulty = loose tiles, each counting extra for every look-alike it could be mistaken for */
function measure(l) {
  const all = [];
  for (let r = 0; r < l.rows; r++) for (let c = 0; c < l.cols; c++) all.push({ r, c, p: sampleLab(l, (c + 0.5) / l.cols, (r + 0.5) / l.rows), fixed: l.fixed.some(f => f[0] === r && f[1] === c) });
  const loose = all.filter(t => !t.fixed);
  let min = 9, like = 0, pair = null;
  loose.forEach((a, i) => loose.forEach((b, j) => { if (j <= i) return; const d = dist(a.p, b.p); if (d < min) { min = d; pair = Math.hypot(a.r - l.rows / 2, a.c - l.cols / 2) < Math.hypot(b.r - l.rows / 2, b.c - l.cols / 2) ? [a.r, a.c] : [b.r, b.c]; } if (d < 0.08) like += 2; }));
  const mud = all.filter(t => chroma(t.p) < 0.045 && t.p[0] < 0.86).length / all.length;
  const dirty = all.reduce((s, t) => {
    const deg = ((Math.atan2(t.p[2], t.p[1]) * 180) / Math.PI + 360) % 360, c = chroma(t.p);
    return s + (deg > 30 && deg < 130 && c > 0.03 ? Math.max(0, 0.72 - t.p[0]) * 6 : 0) + Math.max(0, 0.07 - c) * (t.p[0] < 0.86 ? 8 : 0);
  }, 0) / all.length;
  const vivid = all.reduce((s, t) => s + chroma(t.p), 0) / all.length;
  return { hard: loose.length + like * 0.25, min, pair, dirty, mud, vivid, loose: loose.length };
}

function buildPack(pack) {
  const lines = pack.list.trim().split('\n').map(x => x.split('|'));
  const grids = pack.grids.flatMap(([c, r, n]) => Array(n).fill([c, r]));
  if (lines.length !== 25 || grids.length !== 25) throw Error(pack.name + ' ' + lines.length + ' ' + grids.length);
  let prev = 0;
  const levels = lines.map(([name, spec, size], i) => {
    const t = i / 24, [cols, rows] = size ? size.split('x').map(Number) : grids[i], target = pack.from * (pack.to / pack.from) ** t;
    const old = spec === '*' && originals[name];
    const [mc, mr] = pack.mesh[Math.min(2, Math.floor(t * 3))];
    let best = null;
    for (let k = 0; k < (old ? 1500 : 2500); k++) {
      const rand = rng(k * 7919 + i * 131 + pack.id.length * 104729 + 1);
      const share = lerp(0.18, 0.36, rand());
      const l = {
        name, cols, rows,
        warp: old ? old.warp : +(lerp(...pack.warp, t) * lerp(0.8, 1.2, rand())).toFixed(3),
        colors: old ? old.colors : mesh(spec.split(' ').map(h => '#' + h), mc, mr, rand),
        fixed: anchors(cols, rows, Math.max(4, Math.round(cols * rows * share)), rand),
      };
      if (!old && l.warp) l.bend = [+(rand() * 6.28).toFixed(2), +(rand() * 6.28).toFixed(2)];
      let m = measure(l);
      for (let x = 0; x < 10 && m.min < (old ? 0.02 : pack.floor) && l.fixed.length < cols * rows * 0.42; x++) { l.fixed.push(m.pair); m = measure(l); }
      const cost = Math.abs(Math.log(m.hard / target)) * 3 + Math.max(0, pack.floor - m.min) * 90 + Math.max(0, 0.0195 - m.min) * 3000 + m.mud * 4 + m.dirty * 14 - m.vivid * 8 + Math.max(0, m.hard / target - 1.07) * 25
        + (m.hard <= prev ? 60 + (prev - m.hard) : 0);
      if (!best || cost < best.cost) best = { l, m, cost };
    }
    prev = best.m.hard;
    return best;
  });
  levels.sort((a, b) => a.m.hard - b.m.hard); // measured order wins
  return { id: pack.id, name: pack.name, levels };
}

/* one worker per journey, so they build side by side */
if (!isMainThread) parentPort.postMessage(buildPack(PLAN[workerData]));
else Promise.all(PLAN.map((_, i) => new Promise((ok, no) => new Worker(__filename, { workerData: i }).on('message', ok).on('error', no)))).then(out => {
const names = out.flatMap(p => p.levels.map(x => x.l.name));
if (new Set(names).size !== 100) throw Error('names must be 100 unique');
fs.writeFileSync(path.join(__dirname, '../levels.js'),
  `/* 4 journeys of 25 puzzles, easiest first. Made by tools/build-levels.js.
   colors: control colours, rows top to bottom. warp/bend: how the gradient curves. fixed: [row, col] tiles that never move. */
const JOURNEYS = [\n` + out.map(p => `  { id: '${p.id}', name: '${p.name}', levels: [\n` + p.levels.map(x => '    ' + JSON.stringify(x.l)).join(',\n') + '\n  ] }').join(',\n') + '\n];\n');
out.forEach(p => p.levels.forEach(({ l, m }, i) => console.log(`${p.name} ${i + 1} ${l.name}: ${l.cols}x${l.rows}=${l.cols * l.rows} loose ${m.loose} hard ${m.hard.toFixed(1)} min ${m.min.toFixed(3)}${m.min < 0.0195 ? '  <-- LOOKALIKE' : ''}`)));
});
