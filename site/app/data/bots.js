import { ENGINES } from './engines.js';

// temp: how loosely a bot picks among good moves. wild: chance of any legal move.
// elo: hands strength to Stockfish's own limiter instead.
const b = (id, name, r, about, opts) => ({ id, name, r, about, art: `assets/cats/${id}.svg`, ...opts });
export const CATS = [
  b('pip', 'Pip', 250, 'A kitten. Moves whatever wiggles.', { temp: 60, wild: 0.35, says: ['Mew?', 'Is that one yours?', 'I like the horses.'] }),
  b('mochi', 'Mochi', 400, 'Knows the rules. Forgets them under pressure.', { temp: 40, wild: 0.22, says: ['I am round.', 'Oops, was that my queen?'] }),
  b('tofu', 'Tofu', 600, 'Takes anything you leave out. Anything.', { temp: 26, wild: 0.12, says: ['Yoink.', 'Are you eating that?'] }),
  b('clover', 'Clover', 800, 'Careful with pieces, careless with kings.', { temp: 17, wild: 0.06, says: ['I think this is fine.', 'Lucky me!'] }),
  b('gus', 'Gus', 1000, 'Plays the same three openings every night.', { temp: 11, wild: 0.03, says: ['Hm.', 'Seen this before.'] }),
  b('marbles', 'Marbles', 1200, 'Club regular. Spots most two-move tricks.', { temp: 7, wild: 0.01, says: ['Your turn.', 'Good one.'] }),
  b('fig', 'Fig', 1400, 'Sets traps and grins about it.', { elo: 1400, says: ['Go on, take it.', 'You sure?'] }),
  b('sable', 'Sable', 1600, 'Quiet. Then your position is gone.', { elo: 1600, says: ['...', 'Mm.'] }),
  b('onyx', 'Onyx', 1800, 'Plays for the attack from move one.', { elo: 1800, says: ['Tick tock.', 'Your king looks lonely.'] }),
  b('tigerlily', 'Tigerlily', 2000, 'Expert. Punishes one slow move.', { elo: 2000, says: ['Too slow.', 'I saw that two moves ago.'] }),
  b('baron', 'The Baron', 2300, 'Master strength, terrible manners.', { elo: 2300, says: ['How quaint.', 'Do continue.'] })
];
export const BOTS = [...CATS, ENGINES.find(e => e.id === 'stockfish')]; // who turns up in the Gauntlet and the Cup
export const EVERYONE = [...CATS, ...ENGINES];

// "stockfish" is full strength, "stockfish@1800" is the slider at 1800
export function findBot(ref) {
  const [id, level] = String(ref).split('@'), bot = EVERYONE.find(x => x.id === id) || CATS[5];
  return bot.levels && Number(level) ? { ...bot, ref, r: Number(level), elo: Number(level), full: false } : bot;
}
export const canPlay = (bot, variant) => !bot.plays || bot.plays.includes(variant);
