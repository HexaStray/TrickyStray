// A small alpha-beta search for King of the Hill, Three-Check and Horde.
import { Position } from '../core/chess.js';

const VAL = { p: 100, n: 310, b: 325, r: 500, q: 950, k: 0 };
const WIN = 100000;
let stopAt = 0, nodes = 0;

function evaluate(pos) { // from the side to move
  let s = 0;
  const v = pos.variant;
  for (let i = 0; i < 64; i++) {
    const p = pos.board[i];
    if (!p) continue;
    const t = p.toLowerCase(), w = p < 'a', r = i >> 3, f = i & 7;
    const mid = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5));
    let x = VAL[t];
    if (t === 'p') { const up = w ? 6 - r : r - 1; x += up * up * 2 + (f === 3 || f === 4 ? 12 : 0); if (v === 'horde' && w) x = 55 + up * 6; }
    else if (t === 'k') x += v === 'koth' ? mid * 45 : -mid * 12;
    else x += mid * (t === 'n' ? 14 : 6);
    s += w ? x : -x;
  }
  if (v === 'threecheck') s += (pos.checks.w ** 2 - pos.checks.b ** 2) * 130;
  return pos.turn === 'w' ? s : -s;
}
const order = ms => ms.sort((a, b) => score(b) - score(a));
const score = m => (m.captured ? 10 * VAL[m.captured.toLowerCase()] - VAL[m.piece.toLowerCase()] : 0) + (m.promo ? 800 : 0);

function search(pos, depth, a, b, ply) {
  if ((++nodes & 255) === 0 && performance.now() > stopAt) throw 'time';
  const over = pos.variantOver();
  if (over) return over.winner === pos.turn ? WIN - ply : -WIN + ply;
  const moves = pos.moves();
  if (!moves.length) return pos.inCheck() ? -WIN + ply : 0;
  if (depth <= 0) {
    const stand = evaluate(pos);
    if (stand >= b || depth < -4) return stand;
    a = Math.max(a, stand);
    for (const m of order(moves.filter(m => m.captured || m.promo === 'q'))) {
      const s = -search(pos.play(m), depth - 1, -b, -a, ply + 1);
      if (s >= b) return s;
      a = Math.max(a, s);
    }
    return a;
  }
  for (const m of order(moves.slice())) {
    const s = -search(pos.play(m), depth - 1, -b, -a, ply + 1);
    if (s >= b) return s;
    a = Math.max(a, s);
  }
  return a;
}

onmessage = ({ data: { id, fen, variant, depth, time } }) => {
  const pos = new Position(fen, variant), sign = pos.turn === 'w' ? 1 : -1;
  stopAt = performance.now() + time; nodes = 0;
  let moves = order(pos.moves().slice()).map(m => ({ m, s: 0 })), reached = 0;
  try {
    for (let d = 1; d <= depth; d++) {
      const round = [];
      for (const { m } of moves) round.push({ m, s: -search(pos.play(m), d - 1, -WIN * 2, WIN * 2, 1) });
      moves = round.sort((x, y) => y.s - x.s);
      reached = d;
    }
  } catch (e) { if (e !== 'time') throw e; }
  postMessage({ id, depth: reached, lines: moves.slice(0, 8).map(({ m, s }) => ({ cp: (Math.abs(s) > 90000 ? Math.sign(s) * (WIN - Math.ceil((WIN - Math.abs(s)) / 2)) : Math.round(s)) * sign, pv: [pos.uci(m)] })) });
};
