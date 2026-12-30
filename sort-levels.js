/* Sort: 60 levels. The boards themselves are dealt fresh each time and checked to be possible.
   stack: how many shelves stand in each column; an empty one goes away and the rest drop down.
   map: # a shelf, t a tray that refills. depth: rows one behind another. belts: moving shelves, how many on each.
   free: free places at the start. locks: matches needed to open. pairs + mystery: things that hide their colour.
   pace: seconds for each match. */
const SORTS = (() => {
  const MAPS = {
    cross: ['.#.', '###', 't#t', 't#t', '###', '.#.'], block: ['###', '###', '###', '###'], tall: ['###', '###', '###', '###', '###'],
    plus: ['.#.', '###', '###', '###', '.#.'], ring: ['###', '#.#', '#.#', '#.#', '###'], diamond: ['.#.', '#.#', '.#.', '#.#', '.#.', '#.#'],
    towers: ['#.#', '#.#', '#.#', '#.#'], gate: ['###', '#t#', '#t#', '###'], steps: ['#..', '##.', '###', '.##', '..#'], hall: ['#t#', '#t#', '#t#', '#t#', '###'], bridge: ['#.#', '#.#', '###'],
  };
  const s = (stack, kinds, free, more) => ({ stack, kinds, free, pace: 7, ...more });
  const d = (map, depth, kinds, free, more) => ({ map: MAPS[map], depth, kinds, free, pace: 8, ...more });
  const L = [
    s([2, 2, 1], 4, 4, { pace: 14 }), s([3, 3, 3], 6, 5, { pace: 11 }), s([4, 4, 4], 8, 6, { pace: 9 }), s([6, 5, 6], 10, 7, { pace: 8 }), s([7, 7, 7], 12, 8, { locks: [3], isNew: 'lock' }),
    s([8, 7, 8], 13, 8, { locks: [3, 5] }), d('block', 2, 9, 7, { isNew: 'deep', pace: 9 }), d('plus', 2, 10, 7), s([9, 9, 9], 14, 8, { locks: [3, 4] }), d('ring', 2.4, 12, 7, { locks: [4] }),
    d('block', 2.4, 12, 7, { pairs: 3, mystery: 3, isNew: 'mystery' }), s([10, 8, 10], 15, 8, { pairs: 4, mystery: 5 }), d('gate', 2.2, 12, 7, { tray: 4, isNew: 'tray' }), s([10, 10, 10], 16, 8, { locks: [3, 5, 6] }), d('cross', 2.2, 13, 7, { tray: 5, locks: [4] }),
    d('towers', 2, 12, 8, { belts: [6], isNew: 'belt' }), s([11, 9, 11], 17, 8, { pairs: 4, mystery: 6, locks: [4] }), d('bridge', 2, 14, 8, { belts: [6, 6], pace: 8 }), d('steps', 3, 13, 7, { locks: [4] }), d('tall', 3, 17, 8, { locks: [3, 5], pairs: 3, mystery: 4 }),
    s([12, 10, 12], 18, 8, { locks: [4, 6] }), d('hall', 2.6, 15, 7, { tray: 5 }), d('towers', 2.4, 15, 8, { belts: [7, 7], locks: [4, 4] }), d('diamond', 3, 13, 7, { pairs: 4, mystery: 5 }), d('cross', 3, 16, 7, { tray: 7, locks: [4, 4] }),
    s([12, 12, 12], 19, 8, { pairs: 5, mystery: 8 }), d('ring', 3.2, 16, 7, { locks: [3, 5] }), d('bridge', 2.6, 17, 8, { belts: [7, 7], pairs: 4, mystery: 5 }), d('gate', 3.2, 15, 7, { tray: 6, locks: [5] }), d('towers', 3, 18, 8, { belts: [7, 7], locks: [4, 4], pairs: 4, mystery: 5 }),
  ];
  /* the second half brings every kind of level back, bigger and quicker */
  const again = [
    n => s([12 + n, 11 + n, 12 + n], 19 + n, 8, { locks: [4, 5, 6], pairs: 4, mystery: 6 }), n => d('plus', 3 + n * 0.2, 16 + n, 7, { locks: [4] }), n => d('hall', 3 + n * 0.2, 17 + n, 7, { tray: 6 }), n => d('bridge', 2.6 + n * 0.2, 18 + n, 8, { belts: [7, 7], locks: [4] }),
    n => d('tall', 3 + n * 0.2, 19 + n, 8, { locks: [3, 5, 7], pairs: 5, mystery: 8 }), n => s([14 + n, 14 + n, 14 + n], 20 + n, 8, { locks: [3, 6] }), n => d('diamond', 3.2 + n * 0.2, 15 + n, 7, { pairs: 5, mystery: 7, locks: [4] }), n => d('cross', 3 + n * 0.2, 17 + n, 7, { tray: 7, locks: [4, 4], pairs: 4, mystery: 5 }),
    n => d('ring', 3.4 + n * 0.2, 17 + n, 7, { locks: [3, 4, 6], pairs: 4, mystery: 6 }), n => d('towers', 3 + n * 0.3, 20 + n, 8, { belts: [8, 8], locks: [4, 4], pairs: 6, mystery: 8 }),
  ];
  for (let i = 0; i < 30; i++) L.push(again[i % 10](Math.floor(i / 10)));
  L.forEach((l, i) => { if (i >= 20) l.kinds = Math.min(34, Math.round(l.kinds * 1.25)); if (i % 10 === 9) l.hard = 2; else if (i % 5 === 4 && i > 4) l.hard = 1; if (i >= 30) l.pace -= 0.5 * Math.floor((i - 20) / 10); });
  return L;
})();
if (typeof module !== 'undefined') module.exports = SORTS;
