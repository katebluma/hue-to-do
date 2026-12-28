/* ---------- colour: smooth blending in OKLab, so mid-tones stay clean ---------- */
const toLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = c => (c <= 0 ? 0 : c >= 1 ? 1 : c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToLab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = toLin((n >> 16) / 255), g = toLin(((n >> 8) & 255) / 255), b = toLin((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
          1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
          0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToRgb([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [255 * toGam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
          255 * toGam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
          255 * toGam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}

/* Catmull-Rom weights; the ends are extrapolated so a two-colour blend stays linear. */
function weights(x, n) {
  const f = x * (n - 1), i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i;
  const t2 = t * t, t3 = t2 * t, w = new Array(n).fill(0);
  const add = (k, v) => {
    if (k < 0) { w[0] += 2 * v; w[1] -= v; }
    else if (k >= n) { w[n - 1] += 2 * v; w[n - 2] -= v; }
    else w[k] += v;
  };
  add(i - 1, (-t3 + 2 * t2 - t) / 2);
  add(i, (3 * t3 - 5 * t2 + 2) / 2);
  add(i + 1, (-3 * t3 + 4 * t2 + t) / 2);
  add(i + 2, (t3 - t2) / 2);
  return w;
}

/* Colour at (u, v), both 0..1. `time` makes the finished gradient drift. */
function sampleLab(level, u, v, time = 0) {
  const lab = level.lab || (level.lab = level.colors.map(r => r.map(hexToLab)));
  const [b1, b2] = level.bend || [0.6, 1.9];
  const w = level.warp, d = time ? 0.09 * (1 - Math.exp(-time / 4)) : 0;
  let x = u + w * Math.sin(Math.PI * 2 * v + b1) * Math.sin(Math.PI * u) * 1.6;
  let y = v + w * Math.sin(Math.PI * 2 * u + b2) * Math.sin(Math.PI * v) * 1.6;
  if (d) {
    x += d * Math.sin(time * 0.45 + v * 3.1);
    y += d * Math.sin(time * 0.36 + u * 2.7);
    x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y));
  }
  const wx = weights(x, lab[0].length), wy = weights(y, lab.length), out = [0, 0, 0];
  for (let r = 0; r < wy.length; r++) for (let c = 0; c < wx.length; c++) {
    const k = wy[r] * wx[c], p = lab[r][c];
    out[0] += k * p[0]; out[1] += k * p[1]; out[2] += k * p[2];
  }
  return out;
}
