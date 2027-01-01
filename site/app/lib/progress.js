// XP, streaks, daily quests and achievements.
import { seeded, toast, today } from './dom.js';
import { CATS } from '../data/bots.js';
import { ENGINES } from '../data/engines.js';
import { CODE, unpack } from './cats.js';
import { me } from './net.js';
import { settings, store } from './store.js';

const QUESTS = [
  ['win1', 'Win a game', 1, e => e.type === 'game' && e.won],
  ['play3', 'Finish three games', 3, e => e.type === 'game'],
  ['puzzle10', 'Solve ten puzzles', 10, e => e.type === 'puzzle' && e.ok],
  ['clean5', 'Solve five puzzles without a hint', 5, e => e.type === 'puzzle' && e.ok && e.clean],
  ['rush8', 'Score 8 in Puzzle Rush', 1, e => e.type === 'rush' && e.score >= 8],
  ['review1', 'Review one of your games', 1, e => e.type === 'review'],
  ['retry3', 'Fix three of your mistakes', 3, e => e.type === 'retry'],
  ['lesson1', 'Finish a lesson', 1, e => e.type === 'lesson'],
  ['drill1', 'Beat an endgame drill', 1, e => e.type === 'drill'],
  ['gym2', 'Do two gym exercises', 2, e => e.type === 'gym'],
  ['opening1', 'Train an opening line', 1, e => e.type === 'opening'],
  ['variant1', 'Play a variant', 1, e => e.type === 'game' && e.variant !== 'standard'],
  ['black1', 'Win with Black', 1, e => e.type === 'game' && e.won && e.color === 'b'],
  ['mate1', 'Win by checkmate', 1, e => e.type === 'game' && e.won && e.reason === 'checkmate']
];
// id, name, how, group, what is counted, how many. A last "true" keeps it secret until you have it.
export const ACHIEVEMENTS = [
  ['first-win', 'First blood', 'Win a game', 'Games', s => s.wins, 1],
  ['ten-wins', 'Regular', 'Win 10 games', 'Games', s => s.wins, 10],
  ['fifty-wins', 'Boss of the block', 'Win 50 games', 'Games', s => s.wins, 50],
  ['two-hundred-wins', 'Top cat', 'Win 200 games', 'Games', s => s.wins, 200],
  ['hundred-games', 'Nine lives, eleven times', 'Finish 100 games', 'Games', s => s.games, 100],
  ['hot-paws', 'Hot paws', 'Win 5 games in a row', 'Games', s => s.run, 5],
  ['mates', 'Cornered', 'Win 25 games by checkmate', 'Games', s => s.mates, 25],
  ['speedrun', 'Blink and you miss it', 'Win in 8 moves or fewer', 'Games', s => +(s.fastest > 0 && s.fastest <= 8), 1],
  ['short-win', 'Quick nap after', 'Win in under 20 moves', 'Games', s => +(s.fastest > 0 && s.fastest < 20), 1],
  ['marathon', 'Long night', 'Play a game of 80 moves or more', 'Games', s => s.longest, 80],
  ['knight-promo', 'Who needs a queen', 'Promote a pawn to something else and win', 'Games', s => s.oddPromo, 1],
  ['all-variants', 'Tourist', 'Play every variant', 'Games', s => s.variants.size, 8],
  ['variant-wins', 'At home anywhere', 'Win in 5 different variants', 'Games', s => s.variantWins.size, 5],
  ['online-win', 'Out of the house', 'Beat a real person', 'People', s => s.online, 1],
  ['online-25', 'Street cat', 'Beat real people 25 times', 'People', s => s.online, 25],
  ['faces', 'Making the rounds', 'Play 10 different people', 'People', s => s.faces.size, 10],
  ['giant', 'Giant slayer', 'Beat someone rated 1600 or more', 'People', s => s.bigFoe, 1600],
  ['known', 'Familiar face', 'Become a Known User', 'People', s => s.trust, 2],
  ['trusted', 'Has a key to the place', 'Become a Trusted User', 'People', s => s.trust, 3],
  ['beat-gus', 'Sorry, Gus', 'Beat Gus', 'The cats', s => +s.beaten.has('gus'), 1],
  ['beat-fig', 'Saw through it', 'Beat Fig', 'The cats', s => +s.beaten.has('fig'), 1],
  ['beat-onyx', 'Lights out', 'Beat Onyx', 'The cats', s => +s.beaten.has('onyx'), 1],
  ['beat-baron', 'Title stripped', 'Beat The Baron', 'The cats', s => +s.beaten.has('baron'), 1],
  ['beat-sf', 'Impossible', 'Beat Stockfish 19 at full strength', 'The engines', s => +s.beaten.has('stockfish'), 1],
  ['every-cat', 'Every cat in town', 'Beat all eleven cats', 'The cats', s => CATS.filter(c => s.beaten.has(c.id)).length, CATS.length],
  ['beat-horizon', 'Over the horizon', 'Beat HorizonXYZ at full strength', 'The engines', s => +s.beaten.has('horizonxyz'), 1],
  ['engines3', 'Spanner in the works', 'Beat 3 different engines, at any level', 'The engines', s => s.engines, 3],
  ['gauntlet5', 'Alley champion', 'Beat 5 bots in one Gauntlet', 'The cats', s => s.gauntlet, 5],
  ['gauntlet10', 'Untouchable', 'Beat 10 bots in one Gauntlet', 'The cats', s => s.gauntlet, 10],
  ['cup', 'Silverware', 'Win a cup', 'The cats', s => s.cups, 1],
  ['cup5', 'Full cabinet', 'Win 5 cups', 'The cats', s => s.cups, 5],
  ['brilliant', 'Shiny thing', 'Play a brilliant move', 'Good moves', s => s.ranks.brilliant || 0, 1],
  ['ten-brilliant', 'Collector', 'Play 10 brilliant moves', 'Good moves', s => s.ranks.brilliant || 0, 10],
  ['miracle', 'Landed on your feet', 'Play a miracle', 'Good moves', s => s.ranks.miracle || 0, 1],
  ['greats', 'Showing off now', 'Play 25 great moves', 'Good moves', s => s.ranks.great || 0, 25],
  ['acc90', 'Clean paws', 'Finish a reviewed game over 90% accuracy', 'Good moves', s => s.bestAcc, 90],
  ['acc97', 'Spotless', 'Finish a reviewed game over 97% accuracy', 'Good moves', s => s.bestAcc, 97],
  ['no-blunder', 'Steady', 'Win a reviewed game of 25+ moves with no blunders', 'Good moves', s => +s.steady, 1],
  ['reviews', 'Homework', 'Review 10 of your games', 'Good moves', s => s.reviewed, 10],
  ['puz100', 'Nibbler', 'Solve 100 puzzles', 'Puzzles', s => s.solved, 100],
  ['puz500', 'Second breakfast', 'Solve 500 puzzles', 'Puzzles', s => s.solved, 500],
  ['puz1000', 'Glutton', 'Solve 1,000 puzzles', 'Puzzles', s => s.solved, 1000],
  ['gold', 'Gold digger', 'Reach Gold in puzzles', 'Puzzles', s => s.puzzlePeak, 1600],
  ['diamond', 'Unscratchable', 'Reach Diamond in puzzles', 'Puzzles', s => s.puzzlePeak, 2200],
  ['obsidian', 'Into the dark', 'Reach Obsidian in puzzles', 'Puzzles', s => s.puzzlePeak, 2450],
  ['streak10', 'On a roll', 'Solve 10 puzzles in a row', 'Puzzles', s => s.puzzleBest, 10],
  ['streak30', 'Cannot be stopped', 'Solve 30 puzzles in a row', 'Puzzles', s => s.puzzleBest, 30],
  ['rush20', 'Zoomies', 'Score 20 in Puzzle Rush', 'Puzzles', s => s.rush, 20],
  ['survival25', 'Still standing', 'Get 25 in Survival', 'Puzzles', s => s.survival, 25],
  ['lessons', 'House-trained', 'Finish 10 lessons', 'Learning', s => s.lessons, 10],
  ['all-lessons', 'Teacher\'s pet', 'Finish all 30 lessons', 'Learning', s => s.lessons, 30],
  ['drills', 'Last cat standing', 'Beat every endgame drill', 'Learning', s => s.drills, 12],
  ['rep5', 'Notebook', 'Learn 5 opening lines', 'Learning', s => s.lines, 5],
  ['rep20', 'Walking library', 'Learn 20 opening lines', 'Learning', s => s.lines, 20],
  ['week', 'Creature of habit', 'Keep a 7-day streak', 'Being here', s => s.streak, 7],
  ['month', 'Part of the furniture', 'Keep a 30-day streak', 'Being here', s => s.streak, 30],
  ['level10', 'Growing up', 'Reach level 10', 'Being here', s => s.level, 10],
  ['level25', 'Big cat', 'Reach level 25', 'Being here', s => s.level, 25],
  ['not-a-cat', 'Identity crisis', 'Use a profile picture that is not a cat. Uploads do not count', 'Being here', s => +s.notCat, 1],
  ['maker', 'Interior designer', 'Make your own theme, board or pieces', 'Being here', s => s.made, 1],
  ['night-owl', 'Zoomies at 3 a.m.', 'Win a game between 2 and 5 in the morning', 'Secrets', s => s.night, 1, true],
  ['stalemate', 'If I fits, I sits', 'Draw a game by stalemate', 'Secrets', s => s.stalemates, 1, true],
  ['catastrophe', 'Knocked it off the table', 'Play a catastrophe', 'Secrets', s => s.ranks.catastrophe || 0, 1, true],
  ['left-pawed', 'Left-pawed', 'Put the menu on the left', 'Secrets', s => +s.leftBar, 1, true],
  ['lose-to-pip', 'We will not tell anyone', 'Lose to Pip', 'Secrets', s => s.lostToPip, 1, true]
];

export const level = xp => { let n = 1, need = 100, left = xp; while (left >= need) { left -= need; n++; need += 50; } return { n, left, need }; };
// The XP it takes to reach a level, the other way round from level()
export const xpFor = n => 100 * (n - 1) + 25 * (n - 1) * (n - 2);
export function streak(days = store.get('progress').days) {
  const d = new Date();
  if (!days[today(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[today(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function quests(date = today()) {
  const rnd = seeded('quests' + date), pool = QUESTS.slice(), out = [];
  while (out.length < 3) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  const done = store.get('progress').quests[date] || {};
  return out.map(([id, text, goal, test]) => ({ id, text, goal, test, have: Math.min(goal, done[id] || 0) }));
}
const XP = { game: e => (e.won ? 30 : e.drew ? 18 : 10), puzzle: e => (e.ok ? 8 : 1), rush: e => e.score * 2, review: () => 10, retry: () => 6, lesson: () => 20, drill: () => 25, gym: () => 8, opening: () => 10, cup: () => 100, gauntlet: e => e.score * 10 };

export function award(event) {
  const p = store.get('progress'), date = today(), before = level(p.xp).n;
  let xp = XP[event.type]?.(event) || 0;
  const count = { ...p.quests[date] };
  for (const q of quests(date)) {
    if (q.have >= q.goal || !q.test(event)) continue;
    count[q.id] = (count[q.id] || 0) + 1;
    if (count[q.id] >= q.goal) { xp += 50; toast(`Quest done: ${q.text}`); }
  }
  store.set('progress', { xp: p.xp + xp, days: { ...p.days, [date]: (p.days[date] || 0) + xp }, quests: { [date]: count } });
  if (level(p.xp).n > before) toast(`Level ${level(p.xp).n}!`);
  checkAchievements();
  return xp;
}

export function stats() {
  const games = store.get('library').games.filter(g => g.me === 'w' || g.me === 'b'), pz = store.get('puzzles'), pr = store.get('progress');
  const own = games.filter(g => g.kind !== 'import');
  const s = { games: own.length, wins: 0, losses: 0, draws: 0, ranks: {}, bestAcc: 0, steady: false, fastest: 0, longest: 0, beaten: new Set(store.get('botrating').beaten), variants: new Set(), variantWins: new Set(), faces: new Set(), run: 0, mates: 0, oddPromo: 0, online: 0, bigFoe: 0, night: 0, stalemates: 0, lostToPip: 0, reviewed: 0 };
  let run = 0;
  for (const g of own.slice().reverse()) { // oldest first, for winning streaks
    const won = g.result === g.me, odd = g.fen?.split(' ')[1] === 'b' ? 1 : 0;
    run = won ? run + 1 : 0;
    s.run = Math.max(s.run, run);
    if (won) {
      s.variantWins.add(g.variant);
      if (g.reason === 'checkmate') s.mates++;
      if (g.ucis.some((u, i) => /[nbr]$/.test(u.slice(4)) && ((i + odd) % 2 === 0) === (g.me === 'w'))) s.oddPromo++;
      const hour = new Date(g.at).getHours();
      if (hour >= 2 && hour < 5) s.night++;
      if (g.kind === 'online') { s.online++; s.bigFoe = Math.max(s.bigFoe, g.foeRating || 0); }
    } else if (g.result && g.kind === 'bot' && g.foe === 'pip') s.lostToPip++;
    if (/stalemate/.test(g.reason || '')) s.stalemates++;
    if (g.kind === 'online' && g.foe) s.faces.add(g.foe);
    const n = Math.ceil(g.ucis.length / 2);
    if (g.result === g.me) { s.wins++; if (!s.fastest || n < s.fastest) s.fastest = n; } else if (g.result) s.losses++; else s.draws++;
    s.longest = Math.max(s.longest, n);
    s.variants.add(g.variant);
  }
  for (const g of own) {
    const side = g.review?.[g.me];
    if (!side) continue;
    s.reviewed++;
    for (const k in side.counts) s.ranks[k] = (s.ranks[k] || 0) + side.counts[k];
    if (g.ucis.length >= 20) s.bestAcc = Math.max(s.bestAcc, side.acc);
    if (g.result === g.me && g.ucis.length >= 50 && !side.counts.blunder && !side.counts.catastrophe) s.steady = true;
  }
  return Object.assign(s, {
    engines: ENGINES.filter(e => [...s.beaten].some(x => x.split('@')[0] === e.id)).length,
    solved: pz.solved, puzzlePeak: Math.max(...pz.history), puzzleBest: pz.best, rush: pz.rush, lessons: Object.keys(pr.lessons).length, drills: Object.keys(pr.drills).length,
    lines: store.get('repertoire').lines.filter(l => l.box > 0).length, gauntlet: pr.gauntlet, cups: pr.cups, streak: streak(),
    survival: pz.survival || 0, level: level(pr.xp).n, trust: me.profile?.trust || 0, leftBar: settings().bar === 'left',
    notCat: CODE.test(me.profile?.avatar || '') && unpack(me.profile.avatar).animal !== 0,
    made: Object.values(store.get('workshop')).reduce((n, list) => n + list.length, 0)
  });
}
export function checkAchievements() {
  if (me.user && !me.ready) return; // still fetching what this account already has
  const p = store.get('progress'), s = stats(), got = { ...p.got };
  let fresh = 0;
  for (const [id, name, , , count, goal] of ACHIEVEMENTS) if (!got[id] && count(s) >= goal) { got[id] = Date.now(); fresh++; setTimeout(() => toast(`Achievement: ${name}`), 600 * fresh); }
  if (fresh) store.set('progress', { got });
}
