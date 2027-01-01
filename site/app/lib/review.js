// Turns a game into ranks, accuracy and comments.
import { colorOf, exchange, other, worth } from '../core/chess.js';
import { KNOWS, analyst, isMate, miniSearch, winPct } from './engine.js';
import { whyBad, whyGood } from './explain.js';
import { bookMoves } from './openings.js';
import { settings } from './store.js';
import { SLIPS } from '../data/ranks.js';

const DEPTH = { quick: [12, 250], normal: [16, 700], deep: [20, 2500] };

// Did this move leave a piece to be taken on purpose?
function gaveUp(pos, m, next) {
  const us = pos.turn;
  let most = 0;
  next.board.forEach((p, s) => {
    if (colorOf(p) !== us || 'kp'.includes(p.toLowerCase())) return;
    const lose = exchange(next, s, other(us)) - (s === m.to && m.captured ? worth(m.captured) : 0);
    const was = s === m.to ? 0 : exchange(pos, s, other(us));
    if (lose > most && lose > was) most = lose;
  });
  return most;
}

// before/after: { lines: [{ cp, pv }] } from White's side
export function judge({ pos, move, before, after, book, prevLoss = 0, ply }) {
  const us = pos.turn, sign = us === 'w' ? 1 : -1, next = pos.play(move), legal = pos.moves().length;
  const best = pos.fromUci(before.lines[0]?.pv[0]);
  const top = (before.lines[0]?.cp ?? 0) * sign, second = before.lines[1] ? before.lines[1].cp * sign : null;
  const over = next.outcome();
  const same = best && best.from === move.from && best.to === move.to && best.promo === move.promo;
  let now = over ? (over.winner === us ? 100000 : over.winner ? -100000 : 0) : (after.lines[0]?.cp ?? 0) * sign;
  if (same && !over && !isMate(now)) now = Math.max(now, top - 15); // deeper search wobble is not your fault
  const loss = same ? 0 : Math.max(0, winPct(top) - winPct(now));
  const gap = second === null ? 0 : winPct(top) - winPct(second);
  const lostMate = isMate(top) && top > 0 && !(isMate(now) && now > 0);
  const walks = isMate(now) && now < 0 && !(isMate(top) && top < 0);
  const given = gaveUp(pos, move, next);

  let rank;
  if (legal === 1) rank = 'forced';
  else if (over?.winner === us) rank = given >= 3 || gap > 30 ? 'miracle' : 'best';
  else if (walks && winPct(top) > 12) rank = 'catastrophe';
  else if (book && loss < 7) rank = 'book';
  else if (loss < 2 && given >= 2.5 && winPct(now) >= 45 && winPct(second ?? -1000) < 97 && !isMate(second ?? 0)) rank = 'brilliant';
  else if ((same || loss < 1) && gap >= 32 && winPct(second) < 58) rank = 'miracle';
  else if ((same || loss < 1) && gap >= 14 && !(move.captured && exchange(pos, move.to, us) >= 3 && ply > 0)) rank = 'great';
  else if (same || loss < 0.6) rank = 'best';
  else if (lostMate && winPct(now) > 90) rank = 'miss';
  else if (ply < 20 && loss < 9 && move.piece.toLowerCase() === 'p' && exchange(next, move.to, other(us)) >= 1) rank = 'gambit';
  else if (loss < 2.5) rank = 'excellent';
  else if (loss < 11 && after.lines[1] && Math.abs(winPct(after.lines[0].cp) - winPct(after.lines[1].cp)) > 22 && !(next.fromUci(after.lines[0].pv[0])?.captured)) rank = 'tricky';
  else if (loss < 5) rank = 'good';
  else if (loss < 8) rank = 'okay';
  else if (prevLoss >= 12 && loss >= 10 && winPct(now) > 30) rank = 'miss';
  else if (loss < 13) rank = 'inaccuracy';
  else if (loss < 22) rank = 'mistake';
  else rank = loss >= 50 ? 'catastrophe' : 'blunder';

  const bad = SLIPS.includes(rank) || rank === 'okay';
  const won = isMate(now) && now > 0;
  const gift = { 9: 'the queen', 5: 'a rook', 3: 'a piece' }[Math.floor(given)] || 'material';
  return {
    rank, loss: Math.round(loss * 10) / 10,
    acc: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
    best: best ? pos.uci(best) : null, bestSan: best ? pos.san(best) : null,
    why: bad ? whyBad(pos, move, best, over ? null : after.lines[0]) : rank === 'forced' ? 'There was nothing else to play.' : given >= 2.5 && ['brilliant', 'miracle', 'great'].includes(rank) ? `It gives up ${gift}, and ${won ? 'mate follows whatever they do' : 'you come out ahead'}.` : whyGood(pos, move)
  };
}

const searchAt = async (pos, signal, level) => {
  const over = pos.outcome();
  if (over) return { lines: [{ cp: over.winner === 'w' ? 100000 : over.winner === 'b' ? -100000 : 0, pv: [] }] };
  if (!KNOWS.includes(pos.variant)) return miniSearch(pos, { depth: 4, time: 500 });
  const [depth, time] = DEPTH[level];
  return analyst.search(pos.fen(), { depth, time, multi: 2, variant: pos.variant, signal });
};

// game: a core Game. Returns null if it was stopped.
export async function reviewGame(game, { onProgress, signal, level = settings().depth } = {}) {
  const evals = [], moves = [];
  let inBook = game.variant === 'standard';
  const book = await bookMoves().catch(() => new Set());
  for (let i = 0; i <= game.ply; i++) {
    if (signal?.aborted) return null;
    evals.push(await searchAt(game.positions[i], signal, level));
    if (!evals[i] || signal?.aborted) return null;
    if (i > 0) {
      const line = game.ucis().slice(0, i).join(' ');
      inBook &&= book.has(line);
      const j = judge({ pos: game.positions[i - 1], move: game.moves[i - 1], before: evals[i - 1], after: evals[i], book: inBook, prevLoss: moves[i - 2]?.loss || 0, ply: i - 1 });
      moves.push({ ...j, cp: evals[i].lines[0].cp, line: evals[i - 1].lines[0].pv.slice(0, 8) });
    }
    onProgress?.(i, game.ply, moves);
  }
  return { at: Date.now(), level, start: evals[0].lines[0]?.cp ?? 0, moves, ...summarise(game, moves) };
}

function summarise(game, moves) {
  const sides = { w: [], b: [] };
  moves.forEach((m, i) => sides[game.positions[i].turn].push({ ...m, i }));
  const of = list => {
    if (!list.length) return { acc: null, counts: {} };
    // mix of the plain average and a harsher one, so one blunder still shows
    const mean = list.reduce((n, m) => n + m.acc, 0) / list.length;
    const harm = list.length / list.reduce((n, m) => n + 1 / Math.max(8, m.acc), 0);
    const counts = {};
    for (const m of list) counts[m.rank] = (counts[m.rank] || 0) + 1;
    return { acc: Math.round((mean + harm) / 2 * 10) / 10, counts };
  };
  const phase = i => {
    const big = game.positions[i].board.filter(p => p && !'kp'.includes(p.toLowerCase())).length;
    return big <= 6 ? 'end' : i < 20 ? 'open' : 'mid';
  };
  const phases = {};
  for (const c of 'wb') for (const p of ['open', 'mid', 'end']) {
    const l = sides[c].filter(m => phase(m.i) === p);
    (phases[c] ??= {})[p] = l.length ? Math.round(l.reduce((n, m) => n + m.acc, 0) / l.length) : null;
  }
  return { w: of(sides.w), b: of(sides.b), phases };
}
// The handful of moves the game turned on
export function keyMoments(review) {
  return review.moves.map((m, i) => ({ ...m, i }))
    .filter(m => ['brilliant', 'miracle', 'great'].includes(m.rank) || SLIPS.slice(1).includes(m.rank))
    .sort((a, b) => (b.loss || 30) - (a.loss || 30)).slice(0, 6).sort((a, b) => a.i - b.i);
}
