/* Shared by build-levels.js and build-dailies.js: colour filling, fixed tiles and the difficulty measure. */
const fs = require('fs'), path = require('path');
const { sampleLab, hexToLab, labToRgb } = new Function(fs.readFileSync(path.join(__dirname, '../color.js'), 'utf8') + ';return {sampleLab,hexToLab,labToRgb}')();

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

module.exports = { sampleLab, hexToLab, labToRgb, rng, lerp, dist, chroma, fit, mesh, anchors, measure };
