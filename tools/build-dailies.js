/* Makes ../dailies.js: one gradient for every day of 2027. Run: node tools/build-dailies.js
   Difficulty climbs through the week, from medium on Monday to hard on Sunday. */
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { sampleLab, rng, lerp, dist, fit, mesh, anchors, measure } = require('./gradients.js');

const YEAR = 2027, FLOOR = 0.0215;
const NAMES = [
  /* Jan */ `Blank Page, Slow Morning, Fresh Socks, Frost Flowers, Spare Key, Warm Bread, Snow Globe, Orange Peel, Quiet Street, New Pencil, Steam Room, Paper Crane, Window Frost, Ginger Tea, First Skate, Wool Blanket, Blue Monday, Long Bath, Night Bus, Clementine, Icicle, Soft Focus, Pocket Warmer, Late Breakfast, Mittens, Record Player, Snow Angel, Hot Chocolate, Velvet Chair, Double Rainbow, Wax Seal`,
  /* Feb */ `Pink Lemonade, Ski Lift, Love Letter, Cherry Cola, Silk Scarf, Radio Static, Glass Slipper, Raspberry Ripple, Candy Heart, Matchbox, Thin Ice, Rose Quartz, Secret Admirer, Valentine, Leftover Cake, Piano Bar, Blood Orange, Hand Cream, Cinema Seats, Lava Lamp, Tulip Bulb, Mixtape, Sugar Cube, Pillow Fort, Ballet Shoes, Ice Lolly, Wet Paint, Almost Spring`,
  /* Mar */ `Snowdrop, Muddy Boots, Birthday Balloon, Crocus, Open Window, Kite String, Rain Check, Strong Women, Pistachio, Bicycle Bell, Green Thumb, Wind Chime, Catkins, Pancake Stack, Ides of Mauve, Seed Packet, Clover, Spring Cleaning, Jelly Beans, Equinox, Robin Egg, Puddle Jump, Fresh Laundry, Rhubarb, Garden Hose, Daffodil, Egg Hunt, Chocolate Egg, Summer Time, New Leaf, Lamb's Wool`,
  /* Apr */ `Just Kidding, Cherry Blossom, Umbrella, Moss Garden, Bluebell, Picnic Rug, Ladybird, April Shower, Magnolia, Cloud Nine, Skipping Rope, Bubblegum, Grass Stain, Watering Can, Wild Garlic, Paper Boat, Hyacinth, Sparrow, Market Day, Lilac Wine, Honeybee, Blue Marble, Bookshop, Dandelion Clock, Sun Patch, Bare Feet, Tea Garden, Sidewalk Chalk, Forget Me Not, Spring Bonfire`,
  /* May */ `May Day, Peony, Iced Coffee, Force Field, White Balcony, Strawberry Milk, Wisteria, Lily Pad, Mother's Garden, Sandals, Kitchen Dance, Apple Blossom, Hammock, Roller Skates, Chestnut Candles, Butter Mint, Freckles, Linen Shirt, Nightingale, Bee Balm, Ice Cream Van, Sundress, Turtle Dove, Poppy Seed, Rooftop, Lemon Balm, Gelato, Meadow Nap, Pool Float, Foxglove, Last Bell`,
  /* Jun */ `School's Out, Elderflower, Tan Lines, Sprinkler, Cornflower, Wild Strawberry, Sea Breeze, Peach Fuzz, Bonfire Smoke, Sunhat, Glow Worm, Open Road, Swallowtail, Watermelon, Beach Towel, Rose Garden, Salt Hair, Popsicle, Lighthouse, Flower Crown, Longest Day, Meadow Wreath, Midsummer Fire, Fern Flower, Oak Crown, Hay Bale, Daisy Chain, Dew Point, White Night, Fizzy Water`,
  /* Jul */ `Sunflower, Barefoot, Firework, Sparkler, Tomato Vine, Starfish, Cherry Pit, Paddle Board, Sand Castle, Pool Flamingo, Dragonfly, Night Swim, Sweet Corn, Bastille, Lavender Field, Blueberry Stain, Garden Party, Sea Urchin, Corner Store, Moon Landing, Raspberry Cane, Road Trip, Driftwood, Tan Tent, Passion Project, Thunderhead, Beach Ball, Peach Pit, Tiki Torch, Slip and Slide, Hot Pavement`,
  /* Aug */ `Lazy River, Sun Tea, Melon Ball, Coconut Oil, Oyster Shell, Mosquito Net, Open Air Cinema, Cat Nap, Dahlia, Wishing Well, Shooting Star, Perseids, Left Handed, Fishing Boat, Blackcurrant, Vending Machine, Black Cat, Camp Fire, Polaroid, Honey Cake, Postcard, Fig Tree, Drive In, Plum Jam, Ferry Ride, Waffle Cone, Heat Haze, Gladiolus, Sea Salt, Evening Cardigan, Last Swim`,
  /* Sep */ `Sharp Pencils, Coconut Water, Apple Crate, Golden Hour, Library Card, Spider Silk, Chanterelle, Corduroy, Harvest Mouse, Rain Coat, Crab Apple, Fresh Notebook, Pepper Mill, Amber Drop, Mushroom Hat, Second Coffee, Heather, Acorn, Talk Like a Pirate, Pear Cider, Migration, Fox Tail, Even Night, Plum Pudding, Marigold, Toffee, Rowan Berry, Woodsmoke, Blanket Weather, Conker`,
  /* Oct */ `Maple Syrup, Knit Sweater, Pumpkin Patch, Cinnamon Stick, Chalkboard, Smoky Quartz, Foggy Bridge, Persimmon, Leaf Pile, Candle Shop, Cranberry, Tartan, Jackdaw, Honey Crisp, Ink Bottle, Toadstool, Pomegranate, Copper Kettle, Red Scarf, Velvet Curtain, Quince, Ghost Story, Cobweb, Witch Hazel, Full Moon Soup, Black Tea, Caramel Apple, Spell Book, Bat Wing, Pumpkin Spice, Trick or Treat`,
  /* Nov */ `Marzipan, First Fire, Mulled Wine, Rainy Window, Sparkling Cider, Chestnut, Attic Light, Slow Cooker, Lantern Walk, Little Lanterns, Torchlight, Umbrella Stand, Lucky Thirteen, Grey Goose, Thick Socks, Jazz Club, Candle Windows, Home Fires, Mustard Coat, Cocoa Dust, First Snow, Night Train, Fig Roll, Silver Birch, Cashmere, Ember, Advent Eve, Cardamom Bun, Frosted Glass, Evergreen`,
  /* Dec */ `Paper Star, Gingerbread, Tinsel, Snow Boots, Bauble, Shoe Surprise, Mistletoe, Skating Rink, Spiced Orange, Wrapping Paper, Sleigh Bell, Red Berries, Saint Lucy, Icing Sugar, Fairy Lights, Pine Needle, Mince Pie, Robin Redbreast, Snowed In, Cinnamon Star, Solstice, Shortest Day, Ribbon Curl, Candlelight, Unwrapped, Leftovers, Sledding Hill, Quiet Week, Glitter, Countdown, Midnight Fizz`,
].map(m => m.split(',').map(n => n.trim()));

const names = NAMES.flat(), FIRST = Date.UTC(YEAR, 0, 1) / 864e5;
//            Sunday                    Monday                    ...                                                                  Saturday
const WEEK = [[8, 11, 185, [4, 4]], [6, 8, 84, [3, 4]], [6, 9, 96, [3, 4]], [7, 8, 108, [3, 4]], [7, 9, 122, [4, 4]], [7, 10, 140, [4, 4]], [8, 10, 160, [4, 4]]];

/* colour families as hue angles: light corner, two vivid corners, deep corner. Neighbouring days use contrasting families.
   Deep corners stay in blue-violet-magenta-teal, where dark colours look clean. */
const FAMILIES = [
  [88, 42, 12, 345],   // sunset
  [195, 235, 168, 268], // ocean
  [98, 62, 25, 300],   // citrus
  [335, 20, 85, 262],  // candy
  [112, 148, 95, 205], // meadow
  [40, 5, 350, 320],   // berry
  [65, 28, 190, 258],  // coral reef
  [95, 72, 355, 285],  // golden rose
  [105, 178, 18, 290], // tropical
  null,                // anything goes
];
function corners(day, rand, free) {
  const col = (deg, L, C) => { const h = ((deg % 360) + 360) % 360, warm = h > 45 && h < 135; const a = (h * Math.PI) / 180, l = warm ? Math.max(L, 0.83) : L; return fit([l, Math.cos(a) * C, Math.sin(a) * C]); };
  const lead = day * 137.508, off = () => (rand() - 0.5) * 26;
  const hue = (!free && FAMILIES[day % 10]) || [lead + 60, lead, lead + 160, [215, 262, 285, 305, 335][Math.floor(rand() * 5)]];
  const set = [col(hue[0] + off(), lerp(0.88, 0.94, rand()), lerp(0.07, 0.14, rand())), col(hue[1] + off(), lerp(0.67, 0.78, rand()), lerp(0.15, 0.21, rand())),
    col(hue[2] + off(), lerp(0.68, 0.8, rand()), lerp(0.14, 0.2, rand())), col(hue[3] + off() * 0.6, lerp(0.38, 0.5, rand()), lerp(0.13, 0.18, rand()))];
  return [[0, 1, 2, 3], [1, 0, 3, 2], [2, 3, 0, 1], [3, 2, 1, 0]][Math.floor(day / 10 + day) % 4].map(i => set[i]); // the light corner moves around
}

function build(day, free = false) {
  const [cols, rows, target, [mc, mr]] = WEEK[(FIRST + day + 4) % 7];
  let best = null;
  for (let k = 0; k < 750; k++) {
    const rand = rng(k * 7919 + day * 100003 + (free ? 5 : 17));
    const l = { name: names[day], cols, rows, warp: +lerp(0.05, 0.115, rand()).toFixed(3), colors: mesh(corners(day, rand, free), mc, mr, rand),
      fixed: anchors(cols, rows, Math.round(cols * rows * lerp(0.2, 0.36, rand())), rand), bend: [+(rand() * 6.28).toFixed(2), +(rand() * 6.28).toFixed(2)] };
    let m = measure(l);
    for (let x = 0; x < 10 && m.min < FLOOR && l.fixed.length < cols * rows * 0.42; x++) { l.fixed.push(m.pair); m = measure(l); }
    const cost = Math.abs(Math.log(m.hard / target)) * 6 + Math.max(0, FLOOR - m.min) * 90 + Math.max(0, 0.02 - m.min) * 3000 + m.mud * 4 + m.dirty * 14 - m.vivid * 8;
    if (!best || cost < best.cost) best = { l, m, cost };
  }
  // some families can't fill a big Sunday board cleanly: let that day choose any colours
  if (!free && (best.m.min < 0.0196 || best.m.hard > target * 1.12 || best.m.dirty > 0.045)) return build(day, true);
  const look = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) look.push(sampleLab(best.l, (c + 0.5) / 4, (r + 0.5) / 5));
  delete best.l.lab;
  return { day, l: best.l, m: best.m, look };
}

if (!isMainThread) { for (let d = workerData.from; d < names.length; d += workerData.step) parentPort.postMessage(build(d)); }
else {
  const lens = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate());
  NAMES.forEach((m, i) => { if (m.length !== lens[i]) throw Error(`month ${i + 1}: ${m.length} names, needs ${lens[i]}`); });
  const J = new Function(fs.readFileSync(path.join(__dirname, '../levels.js'), 'utf8') + ';return JOURNEYS')().flatMap(j => j.levels);
  const all = [...J.map(l => l.name), ...names], twice = all.filter((n, i) => all.indexOf(n) !== i);
  if (twice.length) throw Error('used twice: ' + twice.join(', '));
  const step = 9, out = [];
  Promise.all(Array.from({ length: step }, (_, from) => new Promise((ok, no) => new Worker(__filename, { workerData: { from, step } }).on('message', x => out.push(x)).on('error', no).on('exit', ok)))).then(() => {
    out.sort((a, b) => a.day - b.day);
    fs.writeFileSync(path.join(__dirname, '../dailies.js'), `/* One gradient for every day of ${YEAR}, first entry 1 January. Made by tools/build-dailies.js. */\nconst DAILIES = [\n${out.map(x => JSON.stringify(x.l)).join(',\n')}\n];\n`);
    const old = J.map(l => { const look = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) look.push(sampleLab(l, (c + 0.5) / 4, (r + 0.5) / 5)); return { name: l.name, look }; });
    const every = [...old, ...out.map(x => ({ name: x.l.name, look: x.look }))], close = [];
    every.forEach((a, i) => { if (i < J.length) return; for (let j = 0; j < i; j++) close.push([a.look.reduce((s, p, k) => s + dist(p, every[j].look[k]), 0) / 20, a.name, every[j].name]); });
    close.sort((a, b) => a[0] - b[0]);
    console.log(out.length + ' made; closest pairs', close.slice(0, 5).map(c => c[0].toFixed(3) + ' ' + c[1] + '/' + c[2]).join('; '));
    WEEK.forEach(([c, r, t], w) => { const g = out.filter(x => (FIRST + x.day + 4) % 7 === w).map(x => x.m), h = g.map(m => m.hard); console.log(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][w], `${c}x${r} aim ${t} got ${Math.min(...h)}-${Math.max(...h)} min ${Math.min(...g.map(m => m.min)).toFixed(4)} dirty ${Math.max(...g.map(m => m.dirty)).toFixed(3)} mud ${Math.max(...g.map(m => m.mud)).toFixed(2)}`); });
    console.log('look-alikes:', out.filter(x => x.m.min < 0.0195).map(x => x.l.name + ' ' + x.m.min.toFixed(4)).join(', ') || 'none');
  });
}
