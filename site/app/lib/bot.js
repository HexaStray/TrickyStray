import { askEngine } from './engines.js';
import { KNOWS, miniSearch, player, winPct } from './engine.js';
import { continuations } from './openings.js';
import { sample, sleep } from './dom.js';

// Picks a bot's move. Weak cats see a list of moves and choose badly on purpose, stronger
// ones let Stockfish limit itself, and the other engines think for themselves.
export async function botMove(bot, game, { signal, left = Infinity } = {}) {
  const pos = game.pos, began = performance.now(), moves = pos.moves();
  let uci = null;
  if (moves.length === 1) uci = pos.uci(moves[0]);
  else if (bot.wild && Math.random() < bot.wild) uci = pos.uci(sample(moves));
  else if (game.variant === 'standard' && game.ply < 8 && game.startFen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/') && bot.r >= 800) {
    const book = await continuations(game.ucis()).catch(() => []);
    if (book.length && Math.random() < 0.85) {
      let n = Math.random() * book.reduce((t, b) => t + b.count, 0);
      uci = book.find(b => (n -= b.count) <= 0)?.uci;
    }
  }
  if (!uci) {
    const sign = pos.turn === 'w' ? 1 : -1, time = Math.max(60, Math.min(900, left / 40));
    let lines;
    if (bot.run) { uci = await askEngine(bot, game, { time, signal }); if (!signal?.aborted && !uci) lines = (await miniSearch(pos, { depth: 4, time })).lines; }
    else if (!KNOWS.includes(pos.variant)) lines = (await miniSearch(pos, { depth: bot.r < 800 ? 1 : bot.r < 1500 ? 2 : 4, time })).lines;
    else if (bot.elo || bot.full) uci = (await player.search(pos.fen(), { time, variant: pos.variant, elo: bot.elo || 0, signal }))?.best;
    else lines = (await player.search(pos.fen(), { depth: 6, time: 250, multi: 8, variant: pos.variant, signal }))?.lines;
    if (signal?.aborted) return null;
    if (lines?.length) {
      const top = winPct(lines[0].cp * sign), t = bot.temp || (bot.r < 1500 ? 6 : bot.r < 2100 ? 3 : 0.5);
      const w = lines.map(l => Math.exp(-(top - winPct(l.cp * sign)) / t));
      let n = Math.random() * w.reduce((a, b) => a + b, 0);
      uci = (lines.find((_, i) => (n -= w[i]) <= 0) || lines[0]).pv[0];
    }
  }
  const wait = Math.min(900, left / 60) - (performance.now() - began);
  if (wait > 0) await sleep(wait * (0.5 + Math.random() * 0.5));
  return signal?.aborted ? null : pos.fromUci(uci) || sample(moves);
}
