/* The Match journey. map: . no slot, o open, g glaze, 1 faded tile, 2 double faded tile.
   colors: 0 sun, 1 heart, 2 leaf, 3 drop, 4 moon. collect: colour -> how many.
   end: the Hue Sort gradient the board melts into. Check changes with: node tools/test-match.js */
const MATCHES = [
  { moves: 15, colors: [0, 1, 2, 3], collect: { 0: 28, 3: 28 }, end: 'Late Peach', map: [
    '.ooooo.',
    'ooooooo',
    'ooooooo',
    'ooooooo',
    'ooooooo',
    'ooooooo',
    '.ooooo.'] },
  { moves: 14, colors: [0, 1, 2, 3], end: 'Sherbet', map: [
    '..ooo..',
    '.ooooo.',
    'oogggoo',
    'ogggggo',
    'ogggggo',
    'oogggoo',
    '.ooooo.',
    '..ooo..'] },
  { moves: 18, colors: [0, 1, 2, 3], end: 'Hibiscus', map: [
    'ooooooo',
    'ooooooo',
    'ooooooo',
    'o1ooo1o',
    '111o111',
    '1111111',
    '.11111.'] },
  { moves: 22, colors: [0, 1, 2, 3, 4], end: 'Northern Sky', map: [
    '..ooo..',
    '.ooooo.',
    'oogggoo',
    'oogggoo',
    'oogggoo',
    '21ooo12',
    '.12o21.',
    '..1o1..'] },
  { moves: 27, colors: [0, 1, 2, 3, 4], collect: { 4: 20 }, end: 'Aurora', map: [
    'ooo.ooo',
    'ooooooo',
    'ogooogo',
    'oggoggo',
    'ogooogo',
    '1oo2oo1',
    '2112112',
    '.21.12.'] },
];
if (typeof module !== 'undefined') module.exports = MATCHES;
