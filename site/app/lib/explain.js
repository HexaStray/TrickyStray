// Plain-language reasons for why a move is good or bad.
import { colorOf, exchange, other, sqName, worth } from '../core/chess.js';
import { PIECE_NAMES } from './pieces.js';
import { isMate, mateIn } from './engine.js';

const nameAt = (pos, sq) => PIECE_NAMES[pos.board[sq].toLowerCase()];
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const LINES = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

// Pieces of `color` that can be won by force of simple captures
export function loose(pos, color) {
  const out = [];
  pos.board.forEach((p, s) => {
    if (colorOf(p) !== color || p.toLowerCase() === 'k') return;
    const gain = exchange(pos, s, other(color));
    if (gain > 0) out.push({ sq: s, gain });
  });
  return out.sort((a, b) => b.gain - a.gain);
}
// Enemy pieces worth hitting that `sq` attacks
function victims(pos, sq) {
  const us = colorOf(pos.board[sq]), mine = worth(pos.board[sq]);
  return pos.board.flatMap((p, s) => {
    if (!p || colorOf(p) === us || !pos.attackers(s, us).includes(sq)) return [];
    if (p.toLowerCase() === 'k') return [s];
    return worth(p) > mine || (worth(p) >= 3 && !pos.attackers(s, other(us)).length) ? [s] : [];
  });
}
// Pin or skewer from a line piece on `sq`
function lineTrick(pos, sq) {
  const t = pos.board[sq].toLowerCase(), us = colorOf(pos.board[sq]);
  if (!'brq'.includes(t)) return null;
  for (const [i, [dr, df]] of LINES.entries()) {
    if ((t === 'r' && i > 3) || (t === 'b' && i < 4)) continue;
    const hit = [];
    for (let r = (sq >> 3) + dr, f = (sq & 7) + df; r >= 0 && r < 8 && f >= 0 && f < 8 && hit.length < 2; r += dr, f += df) {
      const p = pos.board[r * 8 + f];
      if (!p) continue;
      if (colorOf(p) === us) break;
      hit.push(r * 8 + f);
    }
    if (hit.length < 2) continue;
    const [a, b] = hit.map(s => worth(pos.board[s]));
    if (b > a && b >= 5 && a >= 3) return { kind: 'pin', front: hit[0], back: hit[1] };
    if (a > b && a >= 5 && b >= 3) return { kind: 'skewer', front: hit[0], back: hit[1] };
  }
  return null;
}

// Short facts about what a move does, most important first
export function facts(pos, m) {
  const us = pos.turn, them = other(us), next = pos.play(m), me = PIECE_NAMES[m.piece.toLowerCase()], out = [];
  const end = next.variantOver() || (!next.moves().length && next.inCheck() ? { mate: true } : null);
  if (end?.mate) return [{ id: 'mate', text: 'it is checkmate' }];
  if (end) return [{ id: 'mate', text: `it wins by ${end.reason}` }];
  if (m.promo) out.push({ id: 'promote', text: `it turns a pawn into a ${PIECE_NAMES[m.promo]}` });
  const safe = exchange(next, m.to, them) === 0 || m.castle;
  const hit = safe ? victims(next, m.to) : [];
  const check = next.inCheck();
  if (m.captured) {
    const net = exchange(pos, m.to, us);
    if (m.ep) out.push({ id: 'take', text: 'it takes a pawn in passing' });
    else if (net >= 1 && safe) out.push({ id: 'take', text: `it wins a ${PIECE_NAMES[m.captured.toLowerCase()]}` });
    else if (worth(m.captured) === worth(m.piece) || (worth(m.captured) === 3 && worth(m.piece) === 3)) out.push({ id: 'trade', text: `it trades ${me}s`.replace('pawns', 'pawns') });
    else out.push({ id: 'take', text: `it takes the ${PIECE_NAMES[m.captured.toLowerCase()]} on ${sqName(m.to)}` });
  }
  if (hit.length >= 2) out.push({ id: 'fork', text: `the ${me} hits the ${list(hit.map(s => nameAt(next, s)))} at once`, sqs: hit });
  const line = safe && lineTrick(next, m.to);
  if (line) out.push({ id: line.kind, text: line.kind === 'pin' ? `it pins the ${nameAt(next, line.front)} to the ${nameAt(next, line.back)}` : `it skewers the ${nameAt(next, line.front)}, with the ${nameAt(next, line.back)} behind it`, sqs: [line.front, line.back] });
  if (check) {
    const giver = next.attackers(next.kingSq(them), us);
    if (giver.length > 1) out.push({ id: 'double', text: 'it is double check, so the king has to move' });
    else if (giver[0] !== m.to && !m.castle) out.push({ id: 'discover', text: 'moving away uncovers a check' });
    else if (hit.length < 2) out.push({ id: 'check', text: 'it comes with check' });
  } else if (hit.length === 1 && !m.captured) out.push({ id: 'attack', text: `it attacks the ${nameAt(next, hit[0])} on ${sqName(hit[0])}`, sqs: hit });
  const before = loose(pos, us), after = loose(next, us);
  const saved = before.find(x => x.gain >= 1 && !after.some(y => y.sq === x.sq || y.sq === m.to));
  if (saved && !m.captured) out.push({ id: 'save', text: saved.sq === m.from ? `it gets the ${me} out of danger` : `it protects the ${nameAt(pos, saved.sq)} on ${sqName(saved.sq)}` });
  if (m.castle) out.push({ id: 'castle', text: 'it gets the king safe and brings a rook out' });
  const home = us === 'w' ? 7 : 0, t = m.piece.toLowerCase();
  if (!out.length && (t === 'n' || t === 'b') && m.from >> 3 === home && pos.full < 15) out.push({ id: 'develop', text: `it brings the ${me} into the game` });
  if (!out.length && t === 'p' && [27, 28, 35, 36].includes(m.to)) out.push({ id: 'centre', text: 'it takes space in the middle' });
  if (!out.length && t === 'p' && passed(next, m.to)) out.push({ id: 'passer', text: 'the pawn is free to run, nothing can block it with a pawn' });
  if (!out.length && t === 'r' && !pos.board.some((p, s) => p?.toLowerCase() === 'p' && colorOf(p) === us && (s & 7) === (m.to & 7))) out.push({ id: 'file', text: 'the rook gets an open road' });
  if (!out.length && t === 'k' && pos.board.filter(Boolean).length <= 12) out.push({ id: 'king', text: 'in an endgame the king should join in' });
  return out;
}
function passed(pos, sq) {
  const w = pos.board[sq] === 'P', f = sq & 7, r = sq >> 3;
  return !pos.board.some((p, s) => p === (w ? 'p' : 'P') && Math.abs((s & 7) - f) <= 1 && (w ? s >> 3 < r : s >> 3 > r));
}
const say = f => f.map(x => x.text);

export function whyGood(pos, m) {
  const f = facts(pos, m).slice(0, 2);
  if (!f.length) return 'It improves your position without giving anything away.';
  const s = list(say(f));
  return s[0].toUpperCase() + s.slice(1) + '.';
}
// lines: engine lines after the bad move, from White's side
export function whyBad(pos, m, best, after) {
  const us = pos.turn, next = pos.play(m), out = [], sign = us === 'w' ? 1 : -1;
  const reply = after?.pv?.[0] && next.fromUci(after.pv[0]);
  if (after && isMate(after.cp) && after.cp * sign < 0) {
    const n = Math.abs(mateIn(after.cp));
    out.push(reply ? `It allows mate${n > 1 ? ` in ${n}` : ''}, starting with ${next.san(reply)}.` : 'It allows mate.');
  } else if (reply) {
    const f = facts(next, reply).filter(x => ['mate', 'take', 'fork', 'pin', 'skewer', 'double', 'discover', 'promote', 'attack'].includes(x.id)).slice(0, 2);
    const left = loose(next, us)[0];
    if (left && reply.to === left.sq) out.push(`The ${nameAt(next, left.sq)} on ${sqName(left.sq)} is left hanging, and ${next.san(reply)} takes it.`);
    else if (f.length) out.push(`It runs into ${next.san(reply)}: ${list(say(f))}.`);
    else out.push(`${next.san(reply)} is a strong reply.`);
  }
  if (best && !(best.from === m.from && best.to === m.to)) {
    const g = facts(pos, best).slice(0, 2);
    out.push(`${pos.san(best)} was better${g.length ? `: ${list(say(g))}` : ''}.`);
  }
  return out.join(' ');
}

// Puzzle themes in words: [name, what to look for, what happened]
export const THEMES = {
  fork: ['Forks', 'One piece can hit two things at once.', 'A fork: one piece attacked two targets, and only one could be saved.'],
  pin: ['Pins', 'Something cannot move without exposing a bigger piece.', 'A pin: the front piece could not move because of what stood behind it.'],
  skewer: ['Skewers', 'Attack the big piece, win what hides behind it.', 'A skewer: the valuable piece had to step aside and left the one behind it.'],
  hangingPiece: ['Hanging pieces', 'Something is not defended.', 'A piece was simply undefended.'],
  discoveredAttack: ['Discovered attacks', 'Move one piece to unleash another.', 'A discovered attack: one piece moved and the one behind it did the damage.'],
  doubleCheck: ['Double checks', 'Two pieces can give check together.', 'A double check. The king has to move, nothing else helps.'],
  sacrifice: ['Sacrifices', 'Give something up first.', 'A sacrifice: material went in, and more came back.'],
  deflection: ['Deflection', 'A defender has one job. Drag it away.', 'Deflection: a key defender was pulled off its post.'],
  attraction: ['Attraction', 'Lure a piece onto a bad square.', 'Attraction: a piece was forced onto a square where it could be hit.'],
  capturingDefender: ['Removing the defender', 'Take the piece that holds it together.', 'The defender was removed, and what it guarded fell.'],
  trappedPiece: ['Trapped pieces', 'One of their pieces has nowhere to go.', 'A piece ran out of safe squares.'],
  backRankMate: ['Back-rank mates', 'Their king has no window to escape through.', 'Back-rank mate: the king was stuck behind its own pawns.'],
  smotheredMate: ['Smothered mates', 'The king is boxed in by its own pieces. Knights like that.', 'Smothered mate: a knight checked a king with no free square.'],
  mateIn1: ['Mate in 1', 'There is a checkmate right now.', 'Checkmate in one.'],
  mateIn2: ['Mate in 2', 'Mate in two. Start with the forcing move.', 'Mate in two.'],
  mateIn3: ['Mate in 3', 'Mate in three. Checks first.', 'Mate in three.'],
  promotion: ['Promotion', 'A pawn is close to becoming something else.', 'The pawn got through.'],
  advancedPawn: ['Advanced pawns', 'Look at the pawn far up the board.', 'The far-advanced pawn decided it.'],
  quietMove: ['Quiet moves', 'The answer is not a check or a capture.', 'A quiet move: no check, no capture, no defence.'],
  defensiveMove: ['Defence', 'You need to hold on, not attack.', 'The only move that held everything together.'],
  zugzwang: ['Zugzwang', 'They would love to pass their turn.', 'Zugzwang: every move they had made things worse.'],
  exposedKing: ['Exposed kings', 'Their king has no cover.', 'The king had nobody left to hide behind.'],
  intermezzo: ['In-between moves', 'Before the obvious move, is there a better one?', 'An in-between move came first and changed everything.'],
  xRayAttack: ['X-rays', 'Look through the pieces, not just at them.', 'An X-ray: the attack went straight through another piece.'],
  clearance: ['Clearance', 'Your own piece is in the way.', 'Clearance: a piece moved off so another could use the square.'],
  interference: ['Interference', 'Put something between their pieces.', 'Interference: the line between two defenders was cut.'],
  attackingF2F7: ['Attacks on f2 and f7', 'Only the king guards that pawn.', 'The weak pawn next to the king gave way.'],
  kingsideAttack: ['Kingside attacks', 'Bring one more piece to the king.', 'The attack on the kingside broke through.'],
  rookEndgame: ['Rook endgames', 'Active rook, active king.', 'Rook endgame technique.'],
  pawnEndgame: ['Pawn endgames', 'Count the steps.', 'A pawn race, decided by one step.']
};
export const themeInfo = t => THEMES[t] || [t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()), 'Look for the forcing moves.', 'A classic pattern.'];
