// Chess engines other people wrote, plus our own. r is roughly how strong each one is,
// from a dozen games in a browser against Stockfish 19 at its own rated levels.
// steps: how many moves ahead it looks (second number) to play at a rating (first number),
// from 30 or 40 games each against HorizonXYZ.
// run: how to talk to it (lib/engines.js). plays: the variants it knows. levels: the strength slider.
const NORMAL = ['standard', 'nocastle', 'gambit', 'fog'], SHUFFLED = [...NORMAL, 'chess960'];
const e = (id, name, r, about, opts) => ({ id, name, r, about, art: `assets/engines/${id}.svg`, plays: NORMAL, ...opts });
export const ENGINES = [
  e('shallowpink', 'Shallow Pink', 800, 'Deep Blue it is not. By Brian and Kyle Glaws.', { run: 'old', says: ['Only up to my ankles.'] }),
  e('js-chess-engine', 'js-chess-engine', 1300, 'Small, tidy and a bit short-sighted. By Josef Jadrny.', { run: 'old', says: ['return move;'] }),
  e('p4wn', 'P4wn', 1600, 'Started as a contest entry that had to fit in 5 kilobytes. By Douglas Bagnall.', { run: 'old', says: ['5k ought to be enough.'] }),
  e('betafish', 'Betafish', 2000, 'Still in beta, still better than most of us. By Gavin Ong.', { run: 'old', says: ['Blub.'] }),
  e('garbochess', 'GarboChess', 2200, 'One of the first strong engines on the web. By Gary Linscott.', { run: 'old', says: ['I want to be alone.'] }),
  e('4ku', '4ku', 2600, 'A whole engine in 4 kilobytes. By kz04px.', { run: 'wasm', levels: { from: 700, to: 2400, step: 50 }, steps: [[1290, 1], [1450, 2], [1620, 3], [1790, 5], [2015, 7], [2320, 9], [2450, 11]], says: ['4,096 bytes left you behind.'] }),
  e('tomitankchess', 'tomitankChess', 2800, 'Slow and steady, with a lot of armour. By Tamas Kuzmics.', { run: 'uci', file: 'tomitankchess.js', levels: { from: 750, to: 2650, step: 50 }, steps: [[1380, 1], [1650, 2], [1980, 3], [2270, 5], [2420, 7], [2740, 9]], says: ['Rolling.'] }),
  e('horizonxyz', 'HorizonXYZ', 2850, 'Our own engine. It taught itself by playing itself, and it will meet you at any level.', { run: 'wasm', plays: SHUFFLED, levels: { from: 500, to: 2750, step: 50, first: 1500 }, says: ['I see where this goes.', 'Just past the horizon.'] }),
  e('lozza', 'Lozza', 2950, 'Lives in the browser and likes it there. By Colin Jenkins.', { run: 'uci', file: 'lozza.js', levels: { from: 850, to: 2700, step: 50 }, steps: [[1560, 1], [1820, 2], [2210, 4], [2530, 7], [2700, 9]], says: ['Cup of tea?'] }),
  e('stockfish-10', 'Stockfish 10', 3000, 'The 2018 one, from before the neural nets. Knows every variant here.', { run: 'uci', file: 'stockfish-10.js', plays: null, variants: true, levels: { from: 800, to: 2750, step: 50 }, steps: [[1430, 1], [1630, 5], [2070, 7], [2370, 9], [2780, 11]], says: ['Back in my day...'] }),
  e('ethereal', 'Ethereal', 3050, 'You rarely see the move that beats you. By Andrew Grant.', { run: 'wasm', plays: SHUFFLED, levels: { from: 500, to: 2700, step: 50 }, steps: [[450, 3], [670, 4], [1100, 5], [1320, 6], [1580, 7], [1700, 8], [1970, 9], [2360, 10], [2740, 12]], says: ['...'] }),
  e('weiss', 'Weiss', 3200, 'Clean, quick and very hard to crack. By Terje Kirstihagen.', { run: 'wasm', plays: SHUFFLED, levels: { from: 700, to: 2500, step: 50 }, steps: [[1390, 1], [1690, 3], [1870, 5], [2050, 7], [2400, 9], [2510, 11]], says: ['Hm. No.'] }),
  { id: 'stockfish', name: 'Stockfish 19', r: 3400, about: 'The strongest there is. Pick a level, or find out what full strength feels like.', art: 'assets/cats/stockfish.svg', full: true, levels: { from: 1350, to: 3150, step: 50 }, says: ['0101', 'Evaluation complete.'] }
];
