// Chess rules. Used by the site, the bot worker and the live game server.
// Squares are 0-63, a8 = 0, h1 = 63. Positions are never changed in place.

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const HORDE = 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1';
export const FILES = 'abcdefgh';

export const sqName = s => FILES[s & 7] + (8 - (s >> 3));
export const sqIndex = n => FILES.indexOf(n[0]) + (8 - Number(n[1])) * 8;
export const colorOf = p => (p ? (p < 'a' ? 'w' : 'b') : null);
export const other = c => (c === 'w' ? 'b' : 'w');

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const table = dirs => Array.from({ length: 64 }, (_, s) => dirs
  .map(([dr, df]) => [(s >> 3) + dr, (s & 7) + df])
  .filter(([r, f]) => r >= 0 && r < 8 && f >= 0 && f < 8)
  .map(([r, f]) => r * 8 + f));
const rays = dirs => Array.from({ length: 64 }, (_, s) => dirs.map(([dr, df]) => {
  const out = [];
  let r = (s >> 3) + dr, f = (s & 7) + df;
  while (r >= 0 && r < 8 && f >= 0 && f < 8) { out.push(r * 8 + f); r += dr; f += df; }
  return out;
}));
const KNIGHT_TO = table(KNIGHT), KING_TO = table(KING);
const DIAG_RAYS = rays(DIAG), LINE_RAYS = rays(LINE);

export class Position {
  constructor(fen = START, variant = 'standard') {
    const [placement, turn = 'w', castle = '-', ep = '-', half = '0', full = '1', checks] = fen.trim().split(/\s+/);
    this.variant = variant;
    this.board = [];
    for (const ch of placement.replace(/\//g, '')) {
      if (ch >= '1' && ch <= '8') for (let i = 0; i < Number(ch); i++) this.board.push(null);
      else this.board.push(ch);
    }
    if (this.board.length !== 64) throw new Error('That FEN does not describe a full board.');
    this.turn = turn === 'b' ? 'b' : 'w';
    this.rights = this.readCastling(castle); // rook squares, so Chess960 works too
    this.ep = ep === '-' ? null : sqIndex(ep);
    this.half = Number(half) || 0;
    this.full = Number(full) || 1;
    const c = /^\+(\d)\+(\d)$/.exec(checks || '');
    this.checks = c ? { w: +c[1], b: +c[2] } : { w: 0, b: 0 };
    this.cache = null;
  }

  readCastling(text) {
    const rights = { K: null, Q: null, k: null, q: null };
    for (const ch of text) {
      if (ch === '-') continue;
      const white = ch < 'a', row = white ? 56 : 0, rook = white ? 'R' : 'r';
      const king = this.board.indexOf(white ? 'K' : 'k');
      if (king < 0 || (king & 56) !== row) continue;
      const low = ch.toLowerCase();
      let sq = null;
      if (low === 'k') { for (let f = 7; f > (king & 7); f--) if (this.board[row + f] === rook) { sq = row + f; break; } }
      else if (low === 'q') { for (let f = 0; f < (king & 7); f++) if (this.board[row + f] === rook) { sq = row + f; break; } }
      else { const f = FILES.indexOf(low); if (f >= 0 && this.board[row + f] === rook) sq = row + f; }
      if (sq === null) continue;
      rights[sq > king ? (white ? 'K' : 'k') : (white ? 'Q' : 'q')] = sq;
    }
    return rights;
  }

  copy() {
    const p = Object.create(Position.prototype);
    p.variant = this.variant; p.board = this.board.slice(); p.turn = this.turn;
    p.rights = { ...this.rights }; p.ep = this.ep; p.half = this.half; p.full = this.full;
    p.checks = { ...this.checks }; p.cache = null;
    return p;
  }

  placement() {
    let out = '';
    for (let r = 0; r < 8; r++) {
      let gap = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 8 + f];
        if (!p) { gap++; continue; }
        if (gap) { out += gap; gap = 0; }
        out += p;
      }
      out += (gap || '') + (r < 7 ? '/' : '');
    }
    return out;
  }
  castlingText() {
    let out = '';
    for (const k of 'KQkq') {
      const sq = this.rights[k];
      if (sq === null) continue;
      const usual = { K: 63, Q: 56, k: 7, q: 0 }[k];
      const letter = FILES[sq & 7];
      out += sq === usual ? k : (k < 'a' ? letter.toUpperCase() : letter);
    }
    return out || '-';
  }
  fen() {
    const base = `${this.placement()} ${this.turn} ${this.castlingText()} ${this.ep === null ? '-' : sqName(this.ep)} ${this.half} ${this.full}`;
    return this.variant === 'threecheck' ? `${base} +${this.checks.w}+${this.checks.b}` : base;
  }
  // Same position for repetition: en passant only counts when it can be played.
  key() {
    const ep = this.ep !== null && this.moves().some(m => m.ep) ? sqName(this.ep) : '-';
    return `${this.placement()} ${this.turn} ${this.castlingText()} ${ep}`;
  }

  kingSq(color) { return this.board.indexOf(color === 'w' ? 'K' : 'k'); }

  attackers(sq, by) {
    const b = this.board, out = [], W = by === 'w';
    const r = sq >> 3, f = sq & 7, pr = W ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) for (const df of [-1, 1]) {
      const pf = f + df;
      if (pf >= 0 && pf < 8 && b[pr * 8 + pf] === (W ? 'P' : 'p')) out.push(pr * 8 + pf);
    }
    for (const t of KNIGHT_TO[sq]) if (b[t] === (W ? 'N' : 'n')) out.push(t);
    for (const t of KING_TO[sq]) if (b[t] === (W ? 'K' : 'k')) out.push(t);
    const q = W ? 'Q' : 'q', bi = W ? 'B' : 'b', ro = W ? 'R' : 'r';
    for (const ray of DIAG_RAYS[sq]) for (const t of ray) if (b[t]) { if (b[t] === bi || b[t] === q) out.push(t); break; }
    for (const ray of LINE_RAYS[sq]) for (const t of ray) if (b[t]) { if (b[t] === ro || b[t] === q) out.push(t); break; }
    return out;
  }
  attacked(sq, by) {
    const b = this.board, W = by === 'w';
    const r = sq >> 3, f = sq & 7, pr = W ? r + 1 : r - 1, pawn = W ? 'P' : 'p';
    if (pr >= 0 && pr < 8) {
      if (f > 0 && b[pr * 8 + f - 1] === pawn) return true;
      if (f < 7 && b[pr * 8 + f + 1] === pawn) return true;
    }
    const n = W ? 'N' : 'n', k = W ? 'K' : 'k', q = W ? 'Q' : 'q', bi = W ? 'B' : 'b', ro = W ? 'R' : 'r';
    for (const t of KNIGHT_TO[sq]) if (b[t] === n) return true;
    for (const t of KING_TO[sq]) if (b[t] === k) return true;
    for (const ray of DIAG_RAYS[sq]) for (const t of ray) if (b[t]) { if (b[t] === bi || b[t] === q) return true; break; }
    for (const ray of LINE_RAYS[sq]) for (const t of ray) if (b[t]) { if (b[t] === ro || b[t] === q) return true; break; }
    return false;
  }
  inCheck(color = this.turn) {
    const k = this.kingSq(color);
    return k >= 0 && this.attacked(k, other(color));
  }

  pseudo() {
    const b = this.board, us = this.turn, W = us === 'w', out = [];
    const add = (from, to, extra) => out.push({ from, to, piece: b[from], captured: b[to], ...extra });
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || colorOf(p) !== us) continue;
      const t = p.toLowerCase(), r = s >> 3, f = s & 7;
      if (t === 'p') {
        const d = W ? -8 : 8, last = W ? 0 : 7, one = s + d;
        const push = (to, extra) => {
          if (to >> 3 === last) for (const promo of 'qrbn') add(s, to, { ...extra, promo });
          else add(s, to, extra);
        };
        if (!b[one]) {
          push(one);
          const home = r === (W ? 6 : 1) || (this.variant === 'horde' && W && r === 7);
          if (home && !b[one + d]) add(s, one + d, { double: r !== 7 });
        }
        for (const df of [-1, 1]) {
          if (f + df < 0 || f + df > 7) continue;
          const to = one + df;
          if (b[to] && colorOf(b[to]) !== us) push(to);
          else if (to === this.ep) out.push({ from: s, to, piece: p, captured: W ? 'p' : 'P', ep: true });
        }
      } else if (t === 'n' || t === 'k') {
        for (const to of (t === 'n' ? KNIGHT_TO : KING_TO)[s]) if (colorOf(b[to]) !== us) add(s, to);
        if (t === 'k') this.castles(s, out);
      } else {
        const sets = t === 'b' ? [DIAG_RAYS] : t === 'r' ? [LINE_RAYS] : [DIAG_RAYS, LINE_RAYS];
        for (const set of sets) for (const ray of set[s]) for (const to of ray) {
          if (!b[to]) { add(s, to); continue; }
          if (colorOf(b[to]) !== us) add(s, to);
          break;
        }
      }
    }
    return out;
  }
  castles(king, out) {
    const W = this.turn === 'w', row = W ? 56 : 0, them = other(this.turn);
    for (const side of ['k', 'q']) {
      const rook = this.rights[W ? side.toUpperCase() : side];
      if (rook === null) continue;
      const kTo = row + (side === 'k' ? 6 : 2), rTo = row + (side === 'k' ? 5 : 3);
      const lo = Math.min(king, rook, kTo, rTo), hi = Math.max(king, rook, kTo, rTo);
      let ok = true;
      for (let s = lo; s <= hi && ok; s++) if (this.board[s] && s !== king && s !== rook) ok = false;
      for (let s = Math.min(king, kTo); s <= Math.max(king, kTo) && ok; s++) if (this.attacked(s, them)) ok = false;
      if (ok) out.push({ from: king, to: kTo, piece: this.board[king], captured: null, castle: side, rook, rookTo: rTo });
    }
  }

  moves() {
    if (this.cache) return this.cache;
    if (this.variantOver()) return (this.cache = []);
    const us = this.turn;
    this.cache = this.pseudo().filter(m => !this.after(m).inCheck(us));
    return this.cache;
  }
  movesFrom(sq) { return this.moves().filter(m => m.from === sq); }

  after(m) {
    const p = this.copy(), b = p.board, W = this.turn === 'w';
    if (m.castle) { b[m.from] = null; b[m.rook] = null; b[m.to] = m.piece; b[m.rookTo] = W ? 'R' : 'r'; }
    else {
      b[m.from] = null;
      if (m.ep) b[m.to + (W ? 8 : -8)] = null;
      b[m.to] = m.promo ? (W ? m.promo.toUpperCase() : m.promo) : m.piece;
    }
    const t = m.piece.toLowerCase();
    if (t === 'k') { p.rights[W ? 'K' : 'k'] = null; p.rights[W ? 'Q' : 'q'] = null; }
    for (const k of 'KQkq') if (p.rights[k] === m.from || p.rights[k] === m.to) p.rights[k] = null;
    p.ep = m.double ? (m.from + m.to) / 2 : null;
    p.half = t === 'p' || m.captured ? 0 : this.half + 1;
    if (!W) p.full++;
    p.turn = other(this.turn);
    return p;
  }
  play(m) {
    const p = this.after(m);
    if (this.variant === 'threecheck' && p.inCheck()) p.checks[this.turn]++;
    return p;
  }

  find({ from, to, promo }) {
    const list = this.moves().filter(m => m.from === from && (m.to === to || (m.castle && m.rook === to)));
    return list.find(m => (m.promo || null) === (promo || null)) || (list[0]?.promo && !promo ? list.find(m => m.promo === 'q') : null) || (list[0]?.promo ? null : list[0]) || null;
  }
  uci(m) {
    const to = m.castle && (this.variant === 'chess960') ? m.rook : m.to;
    return sqName(m.from) + sqName(to) + (m.promo || '');
  }
  fromUci(u) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u || '')) return null;
    const from = sqIndex(u), to = sqIndex(u.slice(2)), promo = u[4];
    return this.moves().find(m => m.from === from && (m.promo || undefined) === promo &&
      (m.castle ? (m.rook === to || (m.to === to && this.variant !== 'chess960')) : m.to === to)) || null;
  }

  san(m) {
    let s;
    if (m.castle) s = m.castle === 'k' ? 'O-O' : 'O-O-O';
    else {
      const t = m.piece.toUpperCase();
      if (t === 'P') s = (m.captured ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
      else {
        const same = this.moves().filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from && !o.castle);
        let d = '';
        if (same.length) {
          if (!same.some(o => (o.from & 7) === (m.from & 7))) d = FILES[m.from & 7];
          else if (!same.some(o => o.from >> 3 === m.from >> 3)) d = String(8 - (m.from >> 3));
          else d = sqName(m.from);
        }
        s = t + d + (m.captured ? 'x' : '') + sqName(m.to);
      }
    }
    const n = this.play(m);
    if (n.inCheck()) s += n.moves().length || n.variantOver() ? '+' : '#';
    return s;
  }
  fromSan(text) {
    const clean = s => s.replace(/[+#!?=]/g, '').replace(/0/g, 'O');
    const want = clean(text);
    return this.moves().find(m => clean(this.san(m)) === want) || null;
  }

  variantOver() {
    if (this.variant === 'koth') {
      for (const s of [27, 28, 35, 36]) {
        if (this.board[s] === 'K') return { winner: 'w', reason: 'king of the hill' };
        if (this.board[s] === 'k') return { winner: 'b', reason: 'king of the hill' };
      }
    }
    if (this.variant === 'threecheck') {
      if (this.checks.w >= 3) return { winner: 'w', reason: 'three checks' };
      if (this.checks.b >= 3) return { winner: 'b', reason: 'three checks' };
    }
    if (this.variant === 'horde' && !this.board.some(p => p && p < 'a')) return { winner: 'b', reason: 'horde captured' };
    return null;
  }
  canWin(color) {
    if (this.variant !== 'standard' && this.variant !== 'chess960' && this.variant !== 'nocastle' && this.variant !== 'fog' && this.variant !== 'gambit') return true;
    const mine = this.board.filter(p => p && colorOf(p) === color).map(p => p.toLowerCase()).filter(p => p !== 'k');
    if (mine.some(p => p === 'p' || p === 'r' || p === 'q')) return true;
    return mine.length > 1;
  }
  deadDraw() {
    if (['koth', 'threecheck', 'horde'].includes(this.variant)) return false;
    const rest = [];
    this.board.forEach((p, s) => { if (p && p.toLowerCase() !== 'k') rest.push([p.toLowerCase(), ((s >> 3) + (s & 7)) % 2]); });
    if (rest.length === 0) return true;
    if (rest.length === 1) return rest[0][0] === 'n' || rest[0][0] === 'b';
    return rest.every(([t, shade]) => t === 'b' && shade === rest[0][1]);
  }
  // keys: every earlier position key in the game, including this one
  outcome(keys = []) {
    const v = this.variantOver();
    if (v) return v;
    if (!this.moves().length) return this.inCheck() ? { winner: other(this.turn), reason: 'checkmate' } : { winner: null, reason: 'stalemate' };
    if (this.deadDraw()) return { winner: null, reason: 'insufficient material' };
    if (this.half >= 100) return { winner: null, reason: 'fifty-move rule' };
    const k = keys[keys.length - 1];
    if (k && keys.filter(x => x === k).length >= 3) return { winner: null, reason: 'repetition' };
    return null;
  }
  material(color) {
    const v = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    return this.board.reduce((n, p) => n + (p && colorOf(p) === color ? v[p.toLowerCase()] : 0), 0);
  }
}

// What a capture sequence on `sq` is worth to `by`, in pawns.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
export function exchange(pos, sq, by) {
  const target = pos.board[sq];
  if (!target) return 0;
  const from = pos.attackers(sq, by).sort((a, b) => WORTH[pos.board[a].toLowerCase()] - WORTH[pos.board[b].toLowerCase()])[0];
  if (from === undefined) return 0;
  const next = pos.copy();
  next.board[sq] = next.board[from];
  next.board[from] = null;
  if (next.board[sq].toLowerCase() === 'k' && next.attackers(sq, other(by)).length) return 0;
  return Math.max(0, WORTH[target.toLowerCase()] - exchange(next, sq, other(by)));
}
export const worth = p => WORTH[p.toLowerCase()];

export function chess960Fen(n = Math.floor(Math.random() * 960)) {
  const row = Array(8).fill(null);
  row[(n % 4) * 2 + 1] = 'b'; n = Math.floor(n / 4);
  row[(n % 4) * 2] = 'b'; n = Math.floor(n / 4);
  const empty = () => row.map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
  row[empty()[n % 6]] = 'q'; n = Math.floor(n / 6);
  const pairs = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][n], e = empty();
  row[e[pairs[0]]] = 'n'; row[e[pairs[1]]] = 'n';
  const [a, k, b] = empty();
  row[a] = 'r'; row[k] = 'k'; row[b] = 'r';
  const back = row.join('');
  return `${back}/pppppppp/8/8/8/8/PPPPPPPP/${back.toUpperCase()} w KQkq - 0 1`;
}

export const VARIANTS = {
  standard: { name: 'Standard', blurb: 'Regular chess.' },
  chess960: { name: 'Chess960', blurb: 'The back row is shuffled. Castling still works.' },
  koth: { name: 'King of the Hill', blurb: 'Walk your king to the centre to win.' },
  threecheck: { name: 'Three-Check', blurb: 'Give check three times to win.' },
  horde: { name: 'Horde', blurb: '36 white pawns against a normal army.' },
  nocastle: { name: 'No Castling', blurb: 'Kings stay in the middle. Games get messy.' },
  gambit: { name: 'Gambit Start', blurb: 'Starts after 1. e4 e5 2. f4.' },
  fog: { name: 'Fog of War', blurb: 'You only see squares your pieces can reach.' }
};
export function startFen(variant) {
  if (variant === 'chess960') return chess960Fen();
  if (variant === 'horde') return HORDE;
  if (variant === 'nocastle') return START.replace('KQkq', '-');
  if (variant === 'gambit') return 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2';
  return START;
}

// A finished or running game: start position plus moves.
export class Game {
  constructor(fen = START, variant = 'standard') {
    this.variant = variant;
    this.startFen = fen;
    this.positions = [new Position(fen, variant)];
    this.moves = [];
    this.sans = [];
    this.keys = [this.positions[0].key()];
  }
  get pos() { return this.positions[this.positions.length - 1]; }
  get ply() { return this.moves.length; }
  push(m) {
    const before = this.pos;
    this.sans.push(before.san(m));
    this.moves.push(m);
    this.positions.push(before.play(m));
    this.keys.push(this.pos.key());
    return this.pos;
  }
  pop() {
    this.sans.pop(); this.positions.pop(); this.keys.pop();
    return this.moves.pop();
  }
  ucis() { return this.moves.map((m, i) => this.positions[i].uci(m)); }
  outcome() { return this.pos.outcome(this.keys); }
  static fromUcis(ucis, fen = START, variant = 'standard') {
    const g = new Game(fen, variant);
    for (const u of ucis) {
      const m = g.pos.fromUci(u);
      if (!m) throw new Error(`Illegal move ${u}`);
      g.push(m);
    }
    return g;
  }
  pgn(tags = {}) {
    const t = { Event: 'TrickyStray game', Site: 'TrickyStray', Date: '????.??.??', Round: '-', White: '?', Black: '?', Result: '*', ...tags };
    if (this.startFen !== START) { t.SetUp = '1'; t.FEN = this.startFen; }
    if (this.variant !== 'standard') t.Variant = VARIANTS[this.variant]?.name || this.variant;
    let body = '', n = this.positions[0].full, turn = this.positions[0].turn;
    this.sans.forEach((s, i) => {
      if (turn === 'w') body += `${n}. `;
      else if (i === 0) body += `${n}... `;
      body += s + ' ';
      if (turn === 'b') n++;
      turn = other(turn);
    });
    return Object.entries(t).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + `\n\n${body}${t.Result}\n`;
  }
}

export function parsePgn(text) {
  const tags = {};
  const body = text.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { tags[k] = v; return ''; });
  let moves = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  while (/\([^()]*\)/.test(moves)) moves = moves.replace(/\([^()]*\)/g, ' ');
  const named = (tags.Variant || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const variant = { chess960: 'chess960', kingofthehill: 'koth', threecheck: 'threecheck', horde: 'horde', nocastling: 'nocastle', fogofwar: 'fog' }[named] || 'standard';
  const game = new Game(tags.FEN || (variant === 'horde' ? HORDE : START), variant);
  for (const tok of moves.split(/\s+/)) {
    const san = tok.replace(/^\d+\.+/, '');
    if (!san || /^(\$\d+|1-0|0-1|1\/2-1\/2|\*|\.+)$/.test(san)) continue;
    const m = game.pos.fromSan(san);
    if (!m) throw new Error(`Could not read the move "${san}" (move ${game.pos.full}).`);
    game.push(m);
  }
  return { tags, game };
}
