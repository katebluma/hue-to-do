/* Makes ../levels.js. Run: node tools/build-levels.js, or add journey ids to rebuild only those and keep the rest.
   Each line below is one puzzle: name | four corner colours. "*" reuses a hand-made original.
   Optional extras: | size | which tiles are locked | straight or swirl.
   Locks: corners, border, inner, sides, ends, stripes, cross, chess or diagonal; left out, they are scattered.
   straight is a plain blend between the four corners, swirl bends more than the rest of its journey.
   The script fills in the colours between the corners, picks the fixed tiles, and measures
   difficulty so every journey climbs from easier to harder. */
const fs = require('fs'), path = require('path');
const { rng, lerp, mesh, anchors, measure } = require('./gradients.js');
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
  { id: 'lazy-sunday', name: 'Lazy Sunday', shards: 5, from: 13, to: 46, floor: 0.04, warp: [0.01, 0.06], mesh: [[2,2],[2,3],[3,3]], list: `
Bed Head|ffe3b0 ff9a7a c0b0ff 6a5fd0|3x5|corners|straight
Oat Latte|fff0d0 ffb060 b0a0f0 a04080|4x4|chess|straight
Slippers|ffc0d0 ff7f90 a8e0ff 5a80e0|3x5
Buttered Toast|fff2a0 ffa030 ff90b0 7048c0|4x4|sides|straight
Peach Nap|ffe0c0 ff9f80 ffb0d8 8a6fe0|4x5|border
Soft Boiled|fff6b0 ffc050 a0e0d8 4a90d0|4x4|corners|straight
Bath Salts|d0f0ff 90a8ff ffc0e0 a060d0|4x5|chess
Cucumber Water|ecff90 60d090 b8d0ff 3060c8|4x5|ends|straight
Fresh Flowers|ffd0e8 ff80a8 fff090 70c870|4x5
Rice Pudding|ffe8d8 f8b0b8 c8d0ff 7070d8|4x5|stripes|straight
Morning Paper|d8e8ff 80a0f0 ffd8b0 e87888|4x5|inner
Plum Robe|e0b0f0 9050b8 ffb8a0 d04878|4x5|corners|straight
Honey Spoon|ffe880 ffa838 ffb0b0 b84890|4x6|cross
Cat Stretch|ffc890 f07858 90d8d0 4868b8|4x6|chess|swirl
Mango Lassi|ffd860 ff8850 ffc8d8 c860b8|4x6|sides
Silk Pillow|f0d0ff a890ff a8f0e8 4898d8|4x5|corners
Radio Song|ff90a0 ffd878 6888f0 48c8c0|5x5|diagonal
Matcha|fbffc0 a0e868 88f0e0 28a890|4x6|border|straight
Long Lunch|ffb078 ffe8a0 e05890 68b0f0|5x5|inner|swirl
Grapefruit|ffb8a8 ff5880 ffeca0 ff9848|4x6
Daydream|90c8ff b070ff ffe890 ff5888|4x5|corners|straight
Phone Off|88e8d8 4080d8 ffb098 8848a8|5x6|stripes
Vanilla Smoke|fff0c0 f0a8c0 98b8f0 6048b0|5x6|chess
Second Breakfast|ffe068 ff7870 88d8a0 5068d0|5x5
One More Episode|ff98b8 ffd070 58b8f0 6848d8|5x6|corners|swirl` },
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
  { id: 'velvet-tide', name: 'Velvet Tide', shards: 5, from: 25, to: 68, floor: 0.034, warp: [0.03, 0.08], mesh: [[2,3],[3,3],[3,3]], list: `
Sea Foam|e0ffd0 40d0b0 c0a8ff 3048d0|5x5|chess|straight
Coral Lipstick|ffc8a8 ff5868 ffa0d0 9038a0|5x5|cross
Pearl Diver|fff0d0 a080ff 70f0e0 2058c0|4x6|corners|straight
Night Market|ffc048 f04868 7858d8 2888b8|5x6|border
Salted Caramel|ffe8b0 ff8040 b0a0ff 702890|5x6|sides|straight
Moon Jelly|e8d8ff 9878f8 ffb8d8 40a8d0|5x6|inner|swirl
Harbour Lights|ffe078 ff8068 5890e0 4838a8|5x6
Turquoise Taxi|ffd840 68d898 28b8d0 3858c8|5x6|diagonal
Shell Phone|ffc8c0 ff88b0 ffe8a0 58b8b0|5x5|corners
Anemone|ff80c0 a058e0 ffb870 38a8b0|5x7|chess|swirl
Rum Punch|ffb850 f84858 f8d8a0 a838a0|5x7|ends
Kelp Forest|d0f080 48b078 50c0d8 2858a0|5x7|stripes|straight
Seahorse|ffd888 ff9858 80d0f0 7050c0|5x6
Silver Fish|c0f0ff 4070e8 ffb0b8 5028a0|5x5|corners|straight
Sunken Treasure|ffe058 e88040 40c0b0 4840a8|5x7|border|swirl
Deep Breath|b0f0f8 4898e8 b8a0ff 3040a8|5x7|cross
Sandbar|fff0c0 ffb880 70d8d8 d06090|5x6|corners
Plankton|c8f868 40c8a0 f890b8 4050c8|6x7|chess
Siren Song|f8a8e8 8850e8 68e8d8 d83880|6x7|inner
Octopus Ink|ff98a8 b83890 8878f0 283088|5x7
Cuttlefish|f8d0a0 e87098 58c8d0 5838b0|6x7|sides|swirl
Siesta|ffd068 ff6858 e898e0 4060c8|6x7|diagonal
Abalone|a8f0d8 58a0e8 ffa8d8 6838b8|5x6|corners|swirl
Full Sail|ff7868 ffe098 3888e0 60d8c0|6x7|stripes|swirl
High Water|70e8e0 3068e0 ffa068 c03098|6x7||swirl` },
  { id: 'cloud-parade', name: 'Cloud Parade', seed: 16, shards: 4, from: 26, to: 72, floor: 0.034, warp: [0.04, 0.08], mesh: [[3,3],[3,3],[3,3]], list: `
Soap Bubble|ffd84a ff6f91 4fc8f0 5a4fe0|5x6|chess
Peach Sorbet|ffe6b0 ff8a5a 7fd8d0 7a4fc0|5x6|border
Parakeet|c8f080 3fb890 ffb0c0 d04f90|4x7
Paper Plane|c0ecff 5a90f0 ffd890 f0607a|5x6|inner
Gumball|ff6f8f ffe27a 5fd0e8 7a50e8|5x7|chess
Tutti Frutti|ff9fc0 ffd070 4fb880 3f60c0|5x7|border
Chalk Dust|ffe0f0 a8d8ff ffc090 8a6fe0|5x6
Flamingo Feather|ff7ab0 ffb84a 6fe0c0 4a5fe0|5x7|inner
Lime Soda|fff09a 6fd8a0 ff8f70 a04fc0|5x7|chess
Penny Sweets|ffc0d8 ff6f70 a0e8d0 6a70e8|5x7
Tree Frog|e8f58a 4fb86a ffb870 2f7fb0|6x7|border
Confetti|ff5f6f ffd85a 40b8e0 6a40c8|6x7|chess
Cotton Sky|ffd0a0 f0609a 80e0f0 4050c0|5x8|inner
Brass Band|ffe070 f07050 60b8d8 503a98|5x7
Lemonade Stand|fff38a ffa850 80e0b0 d85090|6x7|border
Yo-Yo|a0f0e0 3f80e8 ff90a8 6a30b0|6x7|chess
Marble Run|b0f0c0 40a8d8 f8a0e0 5a40c0|6x7
Roller Disco|ffc85a f0508a 70d8f0 5a38b8|6x7|inner
Sticker Album|ff90d0 8a70ff ffe080 30b8a0|6x8|border
Grape Fizz|c8b0ff 5a50e0 ffa080 c03080|6x8|chess
Kite Day|90e0ff ffd8a0 4070e0 f07090|6x7
Treehouse|d8f070 40a870 ffa860 a03f80|6x8|inner
Hot Sauce|ff8050 ffd890 a040c0 30a8d0|6x8
Jawbreaker|ff70a0 ffe890 50c8b0 5038c8|6x8|chess
Big Finish|ffe050 ff5078 40d0e0 5a28c0|6x8` },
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
  { id: 'strange-orbit', name: 'Strange Orbit', from: 92, to: 225, floor: 0.0205, warp: [0.06, 0.11], mesh: [[4,4],[4,4],[4,5]],
    grids: [[7,8,4],[7,9,6],[7,10,6],[8,10,6],[8,11,3]], list: `
Pink Moon|ffd0e8 ff70b0 70c0f0 2a1a70
Rocket Pop|ff5060 fff0e0 4080ff 201a70
Saturn Swirl|ffe0a0 ff8050 b070e0 2a2070
Little Green Men|d0ff80 20b080 60d0f0 3a1a80
Zero Gravity|c0f0ff 6070f0 ffa0c0 501a80
Stardust|fff0c0 ffa0c0 80a0ff 3a2090
Mars Motel|ffb080 e03050 ffd060 601a70
Jupiter Jam|ffc070 f05070 7050d0 1a2a70
Tractor Beam|a0ffd0 30a0e0 f060c0 2a1070
Cosmic Latte|fff0d8 ffb070 e070a0 3a2a80
Space Junk|80e0e0 ff8060 6050e0 1a1a60
Blue Giant|c0f0ff 3080f0 a060f0 101a60
Lost Signal|ff80c0 4050e0 60e0c0 201050
Ice Moon|e0fff8 60c0e0 a090ff 202a80
Wormhole|ff60a0 5020b0 40d0e0 0a1a50
Supernova|fff080 ff5040 e040c0 201a80
Plasma|ff70e0 6030f0 40e0d0 1a1060
Alien Fruit|e0ff70 ff5090 30b0b0 401080
Ring Road|ffd080 e05080 50b0e0 2a1a70
Astronaut Dreams|b0d0ff ff90b0 5060e0 ffd080
Perihelion|ffe860 ff6040 9040d0 102070
Quasar|60f0f0 4040e0 ff50a0 1a0a50
Dwarf Planet|ffb0a0 9040c0 50d0b0 1a2060
Gravity Well|a0e0ff 5030d0 ff70b0 100a48
Far Side|f0c0ff 4060e0 ff7070 0a1450` },
  { id: 'second-sun', name: 'Second Sun', from: 118, to: 275, floor: 0.02, warp: [0.07, 0.12], mesh: [[4,4],[4,5],[4,5]],
    grids: [[7,9,3],[7,10,5],[8,10,8],[8,11,5],[8,12,4]], list: `
First Alarm|ffe880 ff7060 90d0ff 6040c0
Peach Horizon|fff0c0 ff9060 f080b0 4040b0
Morning Glory|d0e0ff 7060f0 ff90c0 ffd070
Hot Air Balloon|ff6050 ffe060 40b0f0 7030b0
Solar Flare|fff070 ff4030 ff80d0 501a90
Gold Rush|fff080 ffa030 f06090 5030a0
Tangerine Sky|ffb040 ff5060 a0d0ff 4030b0
Rainbow Trout|ffa0b0 60d0c0 ffe080 4050d0
Mirage|ffe0b0 40c0d0 ff70a0 3030a0
Desert Bloom|ffd090 ff4080 60c0a0 5020a0
Phoenix|ffe050 ff3040 b030b0 201a80
Sun Shower|fff880 50d0d0 ff80a0 3040c0
Birds of Paradise|ff8030 20b0c0 ffe060 5a20a0
Heatwave|ffe070 ff5030 ff60c0 3a1a90
Stained Glass|ff4070 ffd050 30a0e0 4a20b0
Honeycomb Light|fff090 ffa840 ff80a0 4060d0
Watercolour|c0f0e0 ff90b0 80a0ff ffe080
Kaleidoscope|40e0c0 ff50a0 ffd850 4030e0
Festival|ff50b0 ffe050 30c0b0 5020d0
Long Weekend|80e0ff ffd070 ff6080 4a30c0
Fire Opal|ff7040 ffe0c0 40d0c0 8020b0
Golden Ratio|fff0a0 ff8040 50b0e0 6020a0
Carnival Glass|60f0b0 4070f0 ff60a0 ffd060
Everything Bagel|ffe8a0 f05080 40b0d0 3a20a0
Encore|ff6060 ffe860 20c8d0 6a20d0` },
  { id: 'hall-of-mirrors', name: 'Hall of Mirrors', shards: 9, from: 110, to: 285, floor: 0.021, warp: [0.07, 0.12], mesh: [[4,4],[4,5],[4,5]], list: `
Red Velvet|ff6080 a02070 ffc890 3a2a90|8x10|border
Plum Wine|ffe8c0 e06090 60b8e0 2a2070|8x11|chess
Perfume|c8f4ff 60a0f0 ffa8d0 5030a8|8x10|inner
Masquerade|ff60b0 6a30d0 ffd070 20a0a8|7x10
Pearl Earring|fff0e0 f0a0b0 80d0e0 4a50b8|8x11|chess
Champagne|fff0a0 ffa048 e06098 3a2888|8x11|border
Powder Room|ffd8e8 ff80a8 b0a0ff 3a3a98|7x10
Emerald Ring|70e0c8 2a68c0 ff8868 5a1a80|8x11|inner
Tango|ffb060 e04068 7060e0 182060|8x12|chess
Crystal Ball|d0fff0 58c8e0 c088ff 28208a|8x10
Aria|ff7058 a82068 ffd898 38308a|8x11|border
Chandelier|fff4b8 ffb868 a0d8ff 7040c0|8x10
Disco Ball|60e8e0 4858e0 ffb080 b02878|8x12|inner
Sequins|ff5070 ffe068 38b8c8 5828b8|8x12|chess
Secret Passage|a8f088 209888 f088c0 302080|8x11
Mosaic|ffd058 f05868 48c0b0 3848c0|7x10
Ballroom|ffc8d8 d868d0 ffc070 38289a|8x11
Moonstone|b8d8ff 5868e0 ff90a0 58188a|8x11|border
Smoke and Mirrors|e8d8ff 9068e8 ff98a8 1c2870|8x11
Grand Staircase|ffe0a8 ff7060 80b8f8 48208a|8x12|inner
Magic Lantern|ffe858 ff6848 9848d8 104888|8x12
Phantom|88f0e8 3868d8 e868c8 180e58|8x12
Chameleon|d8f878 28a898 ff7088 301878|8x12|inner
Infinity Mirror|f8a0f0 5048e8 58e0d8 180a60|8x12
Curtain Call|ff6858 ffe078 8838d8 18b0d0|8x12` },
];

/* locked tiles in a shape instead of scattered */
function shape(kind, cols, rows, flip) {
  const deep = Math.min(cols, rows) > 6 ? 2 : 1, out = []; // inner: how many rings around the locked middle stay loose
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const edge = Math.min(r, c, rows - 1 - r, cols - 1 - c);
    const side = c === 0 || c === cols - 1, end = r === 0 || r === rows - 1;
    const on = { corners: side && end, border: edge === 0, inner: edge >= deep, sides: side, ends: end, stripes: (r + flip) % 2 === 0,
      cross: r === rows >> 1 || c === cols >> 1, chess: (r + c + flip) % 2 === 0, diagonal: (r + c + flip) % 3 === 0 };
    if (on[kind]) out.push([r, c]);
  }
  return out;
}

/* journeys with shards are split between workers, puzzle by puzzle */
function buildPack(pack, shard = 0) {
  const lines = pack.list.trim().split('\n').map(x => x.split('|'));
  const grids = pack.grids && pack.grids.flatMap(([c, r, n]) => Array(n).fill([c, r]));
  if (lines.length !== 25 || (grids && grids.length !== 25)) throw Error(pack.name + ' ' + lines.length);
  let prev = 0;
  const levels = lines.map(([name, spec, size, lock, style], i) => {
    if (pack.shards && i % pack.shards !== shard) return null;
    const t = i / 24, [cols, rows] = size ? size.split('x').map(Number) : grids[i], target = pack.from * (pack.to / pack.from) ** t;
    const old = spec === '*' && originals[name];
    const [mc, mr] = style === 'straight' ? [2, 2] : style === 'swirl' ? [3, 4] : pack.mesh[Math.min(2, Math.floor(t * 3))];
    let best = null;
    for (let k = 0; k < (old ? 1500 : lock ? 120000 : 2500); k++) {
      const rand = rng(k * 7919 + i * 131 + (pack.seed || pack.id.length) * 104729 + 1);
      const share = lerp(0.18, 0.36, rand());
      const l = {
        name, cols, rows,
        warp: old ? old.warp : style === 'straight' ? 0 : +((style === 'swirl' ? 0.11 : lerp(...pack.warp, t)) * lerp(0.8, 1.2, rand())).toFixed(3),
        colors: old ? old.colors : mesh(spec.split(' ').map(h => '#' + h), mc, mr, rand),
        fixed: lock ? shape(lock, cols, rows, k % 2) : anchors(cols, rows, Math.max(4, Math.round(cols * rows * share)), rand),
      };
      if (!old && l.warp) l.bend = [+(rand() * 6.28).toFixed(2), +(rand() * 6.28).toFixed(2)];
      let m = measure(l);
      for (let x = 0; !lock && x < 10 && m.min < (old ? 0.02 : pack.floor) && l.fixed.length < cols * rows * 0.42; x++) { l.fixed.push(m.pair); m = measure(l); }
      const cost = Math.abs(Math.log(m.hard / target)) * 3 + Math.max(0, pack.floor - m.min) * 90 + Math.max(0, 0.0195 - m.min) * 3000 + m.mud * 4 + m.dirty * 14 - m.vivid * 8 + Math.max(0, m.hard / target - 1.07) * 25
        + (pack.shards ? Math.max(0, 0.0202 - m.min) * 9000 + Math.max(0, m.mud - 0.08) * 60 : m.hard <= prev ? 60 + (prev - m.hard) : 0);
      if (!best || cost < best.cost) best = { l, m, cost, lock, style };
    }
    prev = best.m.hard;
    return best;
  }).filter(Boolean);
  levels.sort((a, b) => a.m.hard - b.m.hard); // measured order wins
  return { id: pack.id, name: pack.name, levels };
}

/* one worker per journey or shard, so they build side by side */
const only = process.argv.slice(2);
if (!isMainThread) parentPort.postMessage(buildPack(PLAN[workerData.i], workerData.shard));
else Promise.all(PLAN.map(async (pack, i) => {
  if (only.length && !only.includes(pack.id)) {
    const kept = new Function(fs.readFileSync(path.join(__dirname, '../levels.js'), 'utf8') + ';return JOURNEYS')().find(j => j.id === pack.id);
    return { ...kept, levels: kept.levels.map(l => ({ l, m: null })) };
  }
  const parts = await Promise.all(Array.from({ length: pack.shards || 1 }, (_, shard) => new Promise((ok, no) => new Worker(__filename, { workerData: { i, shard } }).on('message', ok).on('error', no))));
  return { ...parts[0], levels: parts.flatMap(p => p.levels).sort((a, b) => a.m.hard - b.m.hard) };
})).then(out => {
const names = out.flatMap(p => p.levels.map(x => x.l.name));
const taken = new Function(fs.readFileSync(path.join(__dirname, '../dailies.js'), 'utf8') + ';return DAILIES')().map(l => l.name), again = names.filter(n => taken.includes(n));
if (again.length) throw Error('already a daily: ' + again.join(', '));
if (new Set(names).size !== PLAN.length * 25) throw Error('names must be unique');
fs.writeFileSync(path.join(__dirname, '../levels.js'),
  `/* ${PLAN.length} journeys of 25 puzzles, easiest first. Made by tools/build-levels.js.
   colors: control colours, rows top to bottom. warp/bend: how the gradient curves. fixed: [row, col] tiles that never move. */
const JOURNEYS = [\n` + out.map(p => `  { id: '${p.id}', name: '${p.name}', levels: [\n` + p.levels.map(x => '    ' + JSON.stringify(x.l)).join(',\n') + '\n  ] }').join(',\n') + '\n];\n');
out.forEach(p => p.levels.forEach(({ l, m, lock, style }, i) => m && console.log(`${p.name} ${i + 1} ${l.name}: ${l.cols}x${l.rows}=${l.cols * l.rows} ${lock || 'scattered'} ${style || '-'} loose ${m.loose} hard ${m.hard.toFixed(1)} min ${m.min.toFixed(3)} dirty ${m.dirty.toFixed(2)} mud ${m.mud.toFixed(2)}${m.min < 0.0195 ? '  <-- LOOKALIKE' : ''}`)));
});
