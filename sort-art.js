/* Sort: every picture, drawn as SVG. A thing stands on y = 0, about 34 wide and 46 high.
   Each family comes in two colours (a kind is family * 2 + colour) and in a third, colourless one for mystery things. */
const SortArt = (() => {
  let defs = '', ids = 0;
  const G = (a, b, v) => { const id = 'g' + ids++; defs += `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`; return `url(#${id})`; };
  const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const E = (x, y, a, b, f, e = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${e}/>`, R = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const L = (d, s, w = 1.6) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ink = '#3a2c25', shine = 'rgba(255,255,255,.45)', eyes = (y, d = 4.5, r = 1.5) => C(-d, y, r, ink) + C(d, y, r, ink);
  const PEAR = 'M0-40C7-40 8-31 10-25 13-20 16-16 16-11 16-3 9 0 0 0S-16-3-16-11C-16-16-13-20-10-25-8-31-7-40 0-40z';
  const HEART = 'M12 20.5C5 15.6 2.800 12.400 2.800 8.900 2.800 6 5 4 7.500 4c1.900 0 3.500 1 4.500 2.700C13 5 14.600 4 16.500 4 19 4 21.200 6 21.200 8.900c0 3.500-2.200 6.700-9.200 11.600z';
  /* name, [light, dark, accent] for colour one and two, drawing */
  const THINGS = [
    ['pear', ['#f3f08c', '#a9c637'], ['#ffb9a3', '#d9484c'], (a, b) => L('M0-39q0-5 3-7', '#8a5a35', 2.4) + P('M3-42q8-6 12 0-7 5-12 0z', '#5fae57') + P(PEAR, G(a, b)) + E(-8, -13, 3, 6, shine, 'transform="rotate(12 -8 -13)"')],
    ['carrot', ['#ffb84d', '#f5761a', '#d95f0e'], ['#d7a3f2', '#8443bd', '#6a2fa0'], (a, b, c) => [-28, 0, 28].map(t => E(0, -41, 3.6, 8, t ? '#3f9d57' : '#5cb860', `transform="rotate(${t} 0 -33)"`)).join('') + P('M0 0C-4-3-12-21-12-28-12-34-6-35 0-35S12-34 12-28C12-21 4-3 0 0z', G(a, b)) + L('M-10-24h6M10-19h-6M-6-13h4', c)],
    ['cup', ['#7fe0d2', '#1f9d93'], ['#ff9b8a', '#d4373f'], (a, b) => P('M-13-36H13L9.500-2Q9.300 0 7 0H-7Q-9.300 0-9.500-2z', G(a, b)) + P('M-12-27H12L10.800-13H-10.800z', '#fff6e8') + C(0, -20, 4, b) + R(-15, -42, 30, 7, 3, '#4a3a32') + R(-11, -46, 22, 5, 2.5, '#5d4a40')],
    ['flower', ['#ff9dc4', '#ec4c8b'], ['#a5dcff', '#4a83ee'], (a, b) => L('M0-26V-12', '#3f9d57', 2.6) + P('M0-17q-9-1-10-8 9 0 10 8z', '#5cb860') + [0, 60, 120, 180, 240, 300].map(t => E(0, -40.5, 5, 6.5, G(a, b), `transform="rotate(${t} 0 -33)"`)).join('') + C(0, -33, 5, '#ffc93d') + P('M-10-13H10L8-2Q7.700 0 6 0H-6Q-7.700 0-8-2z', G('#ffa877', '#d9683a')) + R(-12, -16, 24, 5, 2, '#e98352')],
    ['mushroom', ['#ff7d6e', '#d92f3c'], ['#8eead0', '#22a58c'], (a, b) => P('M-6-20C-6-11-10-5-8-1.500-5 .5 5 .5 8-1.500 10-5 6-11 6-20z', '#ffe9cc') + P('M-17-19C-17-34-9-43 0-43S17-34 17-19Q0-13-17-19z', G(a, b)) + C(-7, -29, 3.6, '#fff') + C(6, -34, 3, '#fff') + C(8.5, -23.5, 2.8, '#fff') + eyes(-10, 2.8, 1.2)],
    ['bear', ['#e9b684', '#b57445', '#ffe3c4'], ['#a9dcff', '#5595e0', '#eaf6ff'], (a, b, c) => { const f = G(a, b); return C(-10, -39, 5.5, f) + C(10, -39, 5.5, f) + C(-10, -39, 2.6, c) + C(10, -39, 2.6, c) + E(0, -11, 12.5, 11, f) + E(0, -10, 7, 7, c) + C(-9, -3.5, 4.5, f) + C(9, -3.5, 4.5, f) + C(0, -30, 13, f) + E(0, -26, 6, 4.8, c) + E(0, -28, 2.2, 1.6, ink) + eyes(-32, 6); }],
    ['bunny', ['#ffd3e2', '#f285ab'], ['#c4f7da', '#46bd92'], (a, b) => { const f = G(a, b); return [-1, 1].map(s => `<g transform="rotate(${8 * s} ${5 * s} -34)">${E(5 * s, -41, 4.2, 10, f) + E(5 * s, -41, 1.8, 6.5, '#fff')}</g>`).join('') + E(0, -10, 11.5, 10, f) + E(0, -8.5, 6, 6.5, '#fff') + C(-8, -3.5, 4, f) + C(8, -3.5, 4, f) + C(0, -25, 12, f) + eyes(-26, 5) + E(0, -22.5, 1.8, 1.3, '#a8355e'); }],
    ['can', ['#8fd6ff', '#2f6fe6'], ['#ff9a9a', '#cf2338'], (a, b) => R(-11, -41, 22, 41, 5, G(a, b)) + R(-9, -42, 18, 5, 2.5, '#d3dee6') + P('M-11-24Q-4-31 2-24T11-25V-14Q5-8-1-14T-11-13z', '#fff') + R(-8.5, -35, 2.8, 30, 1.4, shine)],
    ['donut', ['#8a5742', '#5a3227'], ['#ffb7d5', '#ee5f9b'], (a, b) => P('M0-35A17.500 17.500 0 1 1 0 0 17.500 17.500 0 1 1 0-35zM0-23A5.500 5.500 0 1 0 0-12 5.500 5.500 0 1 0 0-23z', G('#ffd894', '#dc9546'), 'fill-rule="evenodd"') + P('M0-32.500C9-32.500 15-26 15-18 15-13 12-13 11-9 9-5 5-7 1-4.500-3-3-6-7-10-8-14-10-14.500-14-14.500-18-14.500-26-9-32.500 0-32.500zM0-23.500A6 6 0 1 0 0-11.500 6 6 0 1 0 0-23.500z', G(a, b), 'fill-rule="evenodd"') + L('M-9-23l2-2', '#ffd23d', 2) + L('M8-26l2 2', '#7fe0d2', 2) + L('M-9-13l2 1', '#fff', 2) + L('M9-14l1-2', '#fff', 2) + L('M-1-28h2', '#8fd6ff', 2) + L('M2-8l2-1', '#ffd23d', 2)],
    ['avocado', ['#5d9d4c', '#2c6a3c', '#bcdc68'], ['#9c6bc4', '#54307a', '#f7a5c0'], (a, b, c) => P(PEAR, G(a, b)) + `<g transform="translate(0 -4) scale(.8)">${P(PEAR, G('#fff3c4', c))}</g>` + C(0, -13, 6.4, G('#b87a4b', '#7c4627')) + C(-2, -15, 1.6, shine)],
    ['ice cream', ['#c9f7dc', '#5fcfa0'], ['#ffd0df', '#f0719a'], (a, b) => P('M-10.500-23H10.500L1.500-1Q0 .8-1.500-1z', G('#ffcf87', '#dd9443')) + L('M-6-21L3-5M6-21L-3-5', '#c27c33', 1.2) + P('M-13-25C-14-37-7-43 0-43S14-37 13-25C13-20 8-20 7-23 5-18 0-18-1-22-3-19-7-19-8-23-10-20-13-21-13-25z', G(a, b)) + C(3, -44, 4, G('#ff7d8e', '#d92f4c'))],
    ['chick', ['#fff08a', '#ffc21f', '#f5a81c'], ['#bfe6ff', '#58a9ee', '#3b86d6'], (a, b, c) => P('M-4-34q-1-6 3-7 0 3 2 4 2-3 5-2-3 2-3 6z', c) + E(0, -17, 16.5, 17.5, G(a, b)) + E(-14, -14, 4, 7, c, 'transform="rotate(20 -14 -14)"') + E(14, -14, 4, 7, c, 'transform="rotate(-20 14 -14)"') + eyes(-22, 6, 1.7) + P('M-4-18.500Q0-21.500 4-18.500 0-13.500-4-18.500z', '#f4731c')],
    ['milk', ['#7aa8f0', '#4c7fdc'], ['#f59ac0', '#d9598f'], (a, b) => P('M-12-30L-8-41H8L12-30z', a) + R(-8, -46, 16, 6, 1.5, b) + P('M-12-30H12V-3Q12 0 9 0H-9Q-12 0-12-3z', G('#ffffff', '#dbe5f4')) + P('M-12-10Q-6-15 0-10T12-10V-3Q12 0 9 0H-9Q-12 0-12-3z', a) + `<g transform="translate(0 -21) scale(.42) translate(-12 -12)">${P(HEART, b)}</g>`],
    ['strawberry', ['#ff7a86', '#dc1f45', '#ffe08a'], ['#fff3bd', '#f0b429', '#b8740f'], (a, b, c) => P('M0 0C-9-4-16.500-15-16.500-24-16.500-31-9-34 0-31 9-34 16.500-31 16.500-24 16.500-15 9-4 0 0z', G(a, b)) + P('M0-38C2-35 5-36 11-36 9-32 5-29 0-29S-9-32-11-36C-5-36-2-35 0-38z', '#46a758') + L('M0-36v-6', '#3a8a49', 2.6) + [[-9, -22], [0, -22], [9, -22], [-5, -14], [5, -14], [0, -7]].map(p => E(p[0], p[1], 1.1, 1.7, c)).join('')],
    ['jam', ['#f58ac0', '#b02a78'], ['#ffcf70', '#ea7d12'], (a, b) => R(-13, -33, 26, 33, 7, G(a, b)) + R(-11, -41, 22, 9, 3, '#ffe3b0') + L('M-6-39v5M0-39v5M6-39v5', '#e8bd74', 1.4) + R(-9, -23, 18, 14, 4, '#fff') + C(0, -16, 3.8, b)],
    ['cactus', ['#93dc83', '#2f9a5f'], ['#8adbe8', '#2b7fb8'], (a, b) => { const f = G(a, b); return L('M-1-22H-11V-30', b, 6.5) + L('M1-19H11V-28', b, 6.5) + R(-7, -44, 14, 36, 7, f) + L('M-2-38v5M2.500-30v5M-2-23v4', '#fff', 1.3) + C(3, -44, 3.6, '#ff7fae') + P('M-11-13H11L9-2Q8.700 0 7 0H-7Q-8.700 0-9-2z', G('#f0b98c', '#c5733f')); }],
    ['grapes', ['#c79bff', '#6a3fd0'], ['#dff59a', '#7ab52c'], (a, b) => L('M0-36V-44', '#8a5a35', 2.6) + P('M1-39q9-7 14 0-7 6-14 0z', '#4c9d55') + [[-11, -31], [0, -32], [11, -31], [-6, -22], [6, -22], [0, -13], [-11, -21], [11, -21], [-5.5, -12], [5.5, -12], [0, -5.5]].map(p => C(p[0], p[1], 6, G(a, b)) + C(p[0] - 1.8, p[1] - 2, 1.5, shine)).join('')],
    ['pineapple', ['#ffe066', '#f29a1c', '#d9820f'], ['#ffc0d6', '#ea5a8d', '#c93a70'], (a, b, c) => [-38, -19, 0, 19, 38].map(t => P('M-3.500-30Q-3-42 0-49 3-42 3.500-30z', t ? '#3f9d57' : '#5cb860', `transform="rotate(${t} 0 -30)"`)).join('') + E(0, -16, 13.5, 16.5, G(a, b)) + L('M-9-26L8-6M-2-31L12-14M-12-17L-1-3M9-26L-8-6M2-31L-12-14M12-17L1-3', c, 1.2)],
  ];
  const PLAIN = ['#efe6f7', '#a994c6', '#8b74ad'];
  const BOX = { x: -28, y: -58, w: 56, h: 64 }; // room for the white outline around a lifted thing
  const wrap = (body, box, w, h) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`);
  /* tone 0 or 1 is a colour, 2 is a mystery */
  function thing(f, tone, px) {
    defs = ''; ids = 0;
    const [, one, two, draw] = THINGS[f], c = [one, two, PLAIN][tone];
    let body = draw(c[0], c[1], c[2] || c[1]);
    if (tone === 2) { body = `<g>${body}</g>` + C(0, -17, 9.5, '#fff') + C(0, -17, 8, G('#ff6b8b', '#6a5cff')) + P('M-3.300-19.200a3.300 3.300 0 1 1 5 2.800c-1.100.7-1.700 1.200-1.700 2.400', 'none', 'stroke="#fff" stroke-width="2.200" stroke-linecap="round"') + C(0, -11.4, 1.35, '#fff'); }
    return wrap(body, `${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`, px, Math.round((px * BOX.h) / BOX.w));
  }

  /* boosters, on a 48 square */
  const STAR = 'M24 5c1.200 0 2 .7 2.600 1.900l4.300 8.800 9.700 1.400c2.700.4 3.700 3.600 1.800 5.500l-7 6.800 1.700 9.700c.4 2.700-2.300 4.600-4.700 3.400L24 37.900l-8.600 4.600c-2.400 1.200-5.100-.7-4.700-3.400l1.700-9.700-7-6.800c-1.900-1.900-.9-5.100 1.800-5.500l9.700-1.400 4.300-8.800C22 5.700 22.800 5 24 5z';
  const clock = (a, b, face, hand) => C(12, 12, 6, G(a, b)) + C(36, 12, 6, G(a, b)) + L('M14 40l-4 5M34 40l4 5', b, 4) + C(24, 27, 17, G(a, b)) + C(24, 27, 12, '#fff') + face + L(hand, '#28231e', 3);
  const TOOLS = {
    hammer: () => `<g transform="rotate(-24 24 24)">${R(21, 22, 6, 24, 3, G('#ffd98a', '#e59a2f')) + R(7, 7, 34, 18, 6, G('#ff8b8b', '#d92f4c')) + R(16, 7, 16, 18, 0, '#fff') + R(4, 5, 7, 22, 3.5, '#ffc24a') + R(37, 5, 7, 22, 3.5, '#ffc24a')}<g transform="translate(24 16) scale(.24) translate(-24 -24)">${P(STAR, '#d92f4c')}</g></g>`,
    wand: () => `<g transform="rotate(28 24 24)">${R(21, 24, 6, 24, 3, G('#cbaaff', '#6f50e2')) + L('M22 34l4-3M22 41l4-3', '#fff', 2.4)}<g transform="translate(24 18) scale(.72) translate(-24 -24)">${P(STAR, G('#ffe58a', '#ffa51f'))}</g></g>` + P('M41 5l1.600 4.400L47 11l-4.400 1.600L41 17l-1.600-4.400L35 11l4.400-1.600z', '#ff8fb1') + P('M7 8l1.200 3.300L11.500 12.500 8.200 13.700 7 17l-1.200-3.300L2.500 12.500l3.300-1.200z', '#8fd6ff'),
    freeze: () => clock('#a9e6ff', '#3f8df0', L('M24 18v18M16.200 22.500l15.600 9M31.800 22.500l-15.600 9', '#58a9ee', 2.6), 'M24 27h0'),
    refresh: () => L('M39 21A16 16 0 0 0 11 15', G('#ff9dbb', '#e8426b'), 7) + P('M5 6l2.500 15L21 15z', '#e8426b', 'stroke="#e8426b" stroke-width="2" stroke-linejoin="round"') + L('M9 27a16 16 0 0 0 28 6', G('#ffe08a', '#ffa53d'), 7) + P('M43 42l-2.500-15L27 33z', '#ffa53d', 'stroke="#ffa53d" stroke-width="2" stroke-linejoin="round"'),
    clock: () => clock('#ff9b8a', '#d92f4c', '', 'M24 20v7l5 3'),
    double: () => P(STAR, G('#ffe08a', '#ffa21f')) + P('M15.500 21l6 9M21.500 21l-6 9M26 23.200a3.200 3.200 0 1 1 5.600 2.100L26 30.500h6.500', 'none', 'stroke="#7a3d00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'),
  };
  function tool(key) { defs = ''; ids = 0; const b = TOOLS[key](); return wrap(b, '0 0 48 48', 96, 96); }
  return { thing, tool, BOX, STAR, names: THINGS.map(t => t[0]), colour: k => THINGS[k >> 1][1 + (k & 1)], tones: k => (k & 1 ? 'second colour' : 'first colour') };
})();
if (typeof module !== 'undefined') module.exports = SortArt;
