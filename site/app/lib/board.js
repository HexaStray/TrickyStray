import { Position, colorOf, sqName, sqIndex } from '../core/chess.js';
import { h } from './dom.js';
import { settings, store } from './store.js';
import { pieceClass, PIECE_NAMES } from './pieces.js';
import { play } from './sound.js';

const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (name, attrs) => { const e = document.createElementNS(SVG, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

// Where a piece could go if nothing was in the way. Used for premoves, when
// we can't know yet what the board will look like.
function reach(board, sq) {
  const p = board[sq], t = p.toLowerCase(), r = sq >> 3, f = sq & 7, out = [];
  for (let s = 0; s < 64; s++) {
    if (s === sq) continue;
    const dr = (s >> 3) - r, df = (s & 7) - f, ar = Math.abs(dr), af = Math.abs(df);
    const line = !dr || !df, diag = ar === af;
    let ok = false;
    if (t === 'p') {
      const d = p === 'P' ? -1 : 1, home = p === 'P' ? r >= 6 : r <= 1;
      ok = (dr === d && af <= 1) || (df === 0 && dr === 2 * d && home);
    } else if (t === 'n') ok = ar * af === 2;
    else if (t === 'b') ok = diag;
    else if (t === 'r') ok = line;
    else if (t === 'q') ok = line || diag;
    else ok = (ar <= 1 && af <= 1) || (ar === 0 && (r === 0 || r === 7) && (af === 2 || board[s] === (p === 'K' ? 'R' : 'r')));
    if (ok) out.push(s);
  }
  return out;
}

export class Board {
  constructor({ onMove, onPremove, flipped = false, mini = false, hidden = null } = {}) {
    Object.assign(this, { onMove, onPremove, flipped, mini, hidden });
    this.pos = new Position();
    this.side = null;          // 'w', 'b', 'both' or null for look only
    this.premoves = [];
    this.sel = null;
    this.lastMove = null;
    this.arrows = []; this.drawn = []; this.circles = new Set();
    this.badge = null; this.glow = [];
    this.pieces = new Map();   // square -> element
    this.cursor = 52;

    this.squares = h('div.squares');
    this.layer = h('div.pieces');
    this.svg = svgEl('svg', { viewBox: '0 0 8 8', class: 'arrows' });
    this.top = h('div.board-top');
    this.live = h('p.sr', { 'aria-live': 'polite' });
    this.el = h('div.board' + (mini ? '.mini' : ''), { role: 'application', 'aria-label': 'Chess board', tabindex: mini ? '-1' : '0' }, this.squares, this.layer, this.svg, this.top, this.live);
    this.cells = Array.from({ length: 64 }, (_, i) => h('div.sq'));
    this.squares.append(...this.cells);
    if (!mini) {
      this.el.addEventListener('pointerdown', e => this.down(e));
      this.el.addEventListener('contextmenu', e => e.preventDefault());
      this.el.addEventListener('keydown', e => this.keys(e));
    }
    this.off = mini ? () => {} : store.on('settings', () => this.draw(true));
    this.draw(true);
  }
  destroy() { this.off(); }

  // ---- what to show
  set(pos, { last = null, animate = true, side = this.side } = {}) {
    const before = this.shown();
    this.pos = pos; this.lastMove = last; this.side = side;
    if (this.sel !== null && !this.mine(this.sel)) this.sel = null;
    this.paint(before, animate ? last : null, animate);
    if (last && settings().announce) this.say(last);
    return this;
  }
  flip(to = !this.flipped) { this.flipped = to; this.draw(true); }
  setBadge(sq, rank) { this.badge = rank ? { sq, rank } : null; this.decorate(); }
  setArrows(list) { this.arrows = list; this.drawArrows(); }
  setGlow(list, kind = 'hint') { this.glow = list; this.glowKind = kind; this.decorate(); }
  say(m) {
    const who = PIECE_NAMES[m.piece.toLowerCase()];
    this.live.textContent = m.castle ? 'Castles' : `${who} ${m.captured ? 'takes' : 'to'} ${sqName(m.to)}${this.pos.inCheck() ? ', check' : ''}`;
  }

  // The board with queued premoves played out on it
  shown() {
    if (!this.premoves.length) return this.pos.board;
    const b = this.pos.board.slice();
    for (const m of this.premoves) this.pretend(b, m);
    return b;
  }
  pretend(b, m) {
    const p = b[m.from], king = p?.toLowerCase() === 'k';
    b[m.from] = null;
    if (king && (b[m.to] === (p === 'K' ? 'R' : 'r') || Math.abs(m.to - m.from) === 2)) {
      const row = m.from & 56, short = (m.to & 7) > (m.from & 7);
      const rook = b[m.to] ? m.to : row + (short ? 7 : 0);
      const r = b[rook]; b[rook] = null;
      b[row + (short ? 6 : 2)] = p; if (r) b[row + (short ? 5 : 3)] = r;
    } else b[m.to] = m.promo ? (p < 'a' ? m.promo.toUpperCase() : m.promo) : p;
  }

  at(sq) { const i = this.flipped ? 63 - sq : sq; return [i & 7, i >> 3]; }
  place(el, sq) { const [x, y] = this.at(sq); el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }

  draw() {
    const s = settings();
    for (let i = 0; i < 64; i++) {
      const sq = this.flipped ? 63 - i : i, c = this.cells[i];
      c.className = 'sq ' + (((sq >> 3) + (sq & 7)) % 2 ? 'dark' : 'light');
      c.dataset.sq = sq;
      c.replaceChildren();
      if (!this.mini && s.coords === 'inside') {
        if ((i & 7) === 0) c.append(h('span.rank-no', String(8 - (sq >> 3))));
        if (i >> 3 === 7) c.append(h('span.file-no', 'abcdefgh'[sq & 7]));
      } else if (!this.mini && s.coords === 'every') c.append(h('span.file-no', sqName(sq)));
    }
    this.layer.replaceChildren(); this.pieces.clear();
    this.paint(Array(64).fill(null), null, false);
  }

  // Move piece elements from where they were to where they should be
  paint(before, last, animate) {
    const want = this.shown(), ms = animate && settings().motion ? settings().anim : 0;
    this.layer.style.setProperty('--ms', `${ms}ms`);
    const spare = [], need = [];
    for (let s = 0; s < 64; s++) {
      const el = this.pieces.get(s), have = el?.dataset.p;
      if (have === (want[s] || undefined)) continue;
      if (el) { spare.push({ s, p: have, el }); this.pieces.delete(s); }
      if (want[s]) need.push(s);
    }
    for (const s of need) {
      const p = want[s];
      let i = -1;
      if (last && last.to === s) i = spare.findIndex(x => x.s === last.from);
      if (i < 0) {
        const near = spare.filter(x => x.p === p).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
        i = spare.indexOf(near);
      }
      let el;
      if (i >= 0) { el = spare.splice(i, 1)[0].el; el.classList.add('moving'); setTimeout(() => el.classList.remove('moving'), ms + 30); }
      else { el = h('div.pc'); this.place(el, s); this.layer.append(el); }
      el.dataset.p = p;
      el.className = 'pc ' + pieceClass(p) + (el.classList.contains('moving') ? ' moving' : '');
      this.place(el, s);
      this.pieces.set(s, el);
    }
    for (const x of spare) x.el.remove();
    this.decorate();
  }

  decorate() {
    const s = settings(), on = (sq, cls) => { const c = this.cells[this.flipped ? 63 - sq : sq]; c?.classList.add(cls); };
    for (const c of this.cells) {
      c.classList.remove('last', 'sel', 'check', 'pre', 'circle', 'cursor', 'hint', 'good', 'bad', 'fog', 'hill');
      c.querySelectorAll('.dot,.ring,.badge').forEach(x => x.remove());
    }
    if (this.pos.variant === 'koth') for (const q of [27, 28, 35, 36]) on(q, 'hill');
    if (this.lastMove && (s.last || this.mini)) { on(this.lastMove.from, 'last'); on(this.lastMove.to, 'last'); }
    if (this.pos.inCheck()) on(this.pos.kingSq(this.pos.turn), 'check');
    for (const m of this.premoves) { on(m.from, 'pre'); on(m.to, 'pre'); }
    for (const q of this.circles) on(q, 'circle');
    for (const q of this.glow) on(q, this.glowKind || 'hint');
    if (this.showCursor) on(this.cursor, 'cursor');
    if (this.sel !== null) {
      on(this.sel, 'sel');
      if (s.legal) for (const t of this.targets(this.sel)) {
        const c = this.cells[this.flipped ? 63 - t : t];
        c.append(h(this.shown()[t] ? 'span.ring' : 'span.dot'));
      }
    }
    if (this.badge) this.cells[this.flipped ? 63 - this.badge.sq : this.badge.sq].append(h('img.badge', { src: `assets/moveRanks/${this.badge.rank}.svg`, alt: this.badge.rank }));
    const see = this.hidden?.(this.pos);
    for (const [sq, el] of this.pieces) el.classList.toggle('unseen', !!see && !see.has(sq));
    if (see) for (let q = 0; q < 64; q++) if (!see.has(q)) on(q, 'fog');
  }

  drawArrows() {
    this.svg.replaceChildren();
    for (const a of [...this.arrows, ...this.drawn]) {
      const [x1, y1] = this.at(a.from), [x2, y2] = this.at(a.to);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const tip = [x2 + 0.5 - ux * 0.1, y2 + 0.5 - uy * 0.1], neck = [tip[0] - ux * 0.38, tip[1] - uy * 0.38];
      const g = svgEl('g', { class: 'arrow ' + (a.kind || 'mine') });
      g.append(svgEl('line', { x1: x1 + 0.5 + ux * 0.3, y1: y1 + 0.5 + uy * 0.3, x2: neck[0], y2: neck[1] }),
        svgEl('polygon', { points: `${tip} ${neck[0] - uy * 0.2},${neck[1] + ux * 0.2} ${neck[0] + uy * 0.2},${neck[1] - ux * 0.2}` }));
      this.svg.append(g);
    }
  }
  clearMarks() { this.drawn = []; this.circles.clear(); this.drawArrows(); this.decorate(); }

  // ---- input
  mine(sq) {
    const c = colorOf(this.shown()[sq]);
    return !!c && (this.side === 'both' ? c === this.pos.turn : c === this.side);
  }
  get early() { return this.side && this.side !== 'both' && this.pos.turn !== this.side; }
  targets(sq) {
    if (this.early || this.premoves.length) return settings().premove === 'off' ? [] : reach(this.shown(), sq);
    return this.pos.movesFrom(sq).flatMap(m => (m.castle && this.pos.variant === 'chess960' ? [m.to, m.rook] : [m.to]));
  }
  squareAt(e) {
    const b = this.squares.getBoundingClientRect();
    const f = Math.floor((e.clientX - b.left) / b.width * 8), r = Math.floor((e.clientY - b.top) / b.height * 8);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return this.flipped ? 63 - (r * 8 + f) : r * 8 + f;
  }

  down(e) {
    if (this.top.childElementCount) return;
    const sq = this.squareAt(e);
    if (sq === null) return;
    this.showCursor = false;
    if (e.button === 2) return this.startArrow(e, sq);
    if (e.button !== 0) return;
    if (this.drawn.length || this.circles.size) this.clearMarks();
    if (!this.side) return;
    const { input } = settings(), had = this.sel;
    if (had !== null && had !== sq && this.targets(had).includes(sq)) { this.sel = null; return this.attempt(had, sq); }
    if (!this.mine(sq)) { this.sel = null; if (this.premoves.length) this.clearPremoves(); else this.decorate(); return; }
    e.preventDefault();
    if (settings().keyboard) this.el.focus({ preventScroll: true });
    this.sel = sq;
    this.decorate();
    if (input === 'click') { if (had === sq) { this.sel = null; this.decorate(); } return; }

    const el = this.pieces.get(sq), box = this.squares.getBoundingClientRect(), size = box.width / 8;
    let moved = false;
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
      moved = true;
      el.classList.add('drag');
      el.style.transform = `translate(${ev.clientX - box.left - size / 2}px, ${ev.clientY - box.top - size / 2}px)`;
      const over = this.squareAt(ev);
      for (const c of this.cells) c.classList.toggle('over', over !== null && Number(c.dataset.sq) === over);
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      el.classList.remove('drag');
      for (const c of this.cells) c.classList.remove('over');
      const to = this.squareAt(ev);
      if (moved) {
        this.layer.style.setProperty('--ms', '0ms');
        if (to !== null && to !== sq && ev.type === 'pointerup' && this.targets(sq).includes(to)) { this.sel = null; this.dropped = true; this.attempt(sq, to); this.dropped = false; }
        else if (this.pieces.get(sq) === el) this.place(el, sq);
        if (input === 'drag') { this.sel = null; this.decorate(); }
      } else if (had === sq) { this.sel = null; this.decorate(); }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  startArrow(e, from) {
    if (this.premoves.length) { this.clearPremoves(); return; }
    addEventListener('pointerup', ev => {
      const to = this.squareAt(ev);
      if (to === null) return;
      if (to === from) { if (!this.circles.delete(from)) this.circles.add(from); this.decorate(); return; }
      const i = this.drawn.findIndex(a => a.from === from && a.to === to);
      if (i >= 0) this.drawn.splice(i, 1); else this.drawn.push({ from, to });
      this.drawArrows();
    }, { once: true });
  }
  keys(e) {
    if (!settings().keyboard) return;
    const step = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault(); e.stopPropagation();
      const view = this.flipped ? 63 - this.cursor : this.cursor;
      if ((step === -1 && (view & 7) === 0) || (step === 1 && (view & 7) === 7)) return;
      const next = view + step;
      if (next < 0 || next > 63) return;
      this.cursor = this.flipped ? 63 - next : next;
      this.showCursor = true;
      const p = this.shown()[this.cursor];
      this.live.textContent = sqName(this.cursor) + (p ? ` ${p < 'a' ? 'white' : 'black'} ${PIECE_NAMES[p.toLowerCase()]}` : '');
      this.decorate();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); e.stopPropagation();
      const had = this.sel;
      if (had !== null && this.targets(had).includes(this.cursor)) { this.sel = null; this.attempt(had, this.cursor); }
      else { this.sel = this.mine(this.cursor) ? this.cursor : null; this.decorate(); }
    }
  }

  async attempt(from, to) {
    const p = this.shown()[from], last = p < 'a' ? 0 : 7;
    const early = this.early || this.premoves.length > 0;
    let promo;
    if (p.toLowerCase() === 'p' && to >> 3 === last) {
      promo = settings().autoQueen || early ? 'q' : await this.choose(p, to);
      if (!promo) return this.paint(null, null, false), this.reset(from);
    }
    if (early) {
      if (settings().premove === 'one') this.premoves = [];
      this.premoves.push({ from, to, promo });
      play('premove');
      this.paint(null, { from, to }, !this.dropped);
      this.onPremove?.(this.premoves);
      return;
    }
    const m = this.pos.find({ from, to, promo });
    if (m) this.onMove?.(m);
    this.reset(from);
  }
  reset(sq) { const el = this.pieces.get(sq); if (el) this.place(el, sq); this.decorate(); }
  choose(pawn, to) {
    return new Promise(done => {
      const finish = v => { this.top.replaceChildren(); this.top.className = 'board-top'; done(v); };
      const [x, y] = this.at(to);
      this.top.className = 'board-top choosing';
      this.top.append(h('div.promo' + (y > 3 ? '.up' : ''), { style: { left: `${x * 12.5}%` } }, [...'qnrb'].map(t =>
        h('button', { 'aria-label': PIECE_NAMES[t], onclick: e => { e.stopPropagation(); finish(t); } }, h('div.pc.' + pieceClass(pawn < 'a' ? t.toUpperCase() : t))))));
      this.top.onclick = e => { if (e.target === this.top) finish(null); };
      this.top.querySelector('button').focus();
    });
  }

  // ---- premoves
  clearPremoves() {
    if (!this.premoves.length) return;
    this.premoves = []; this.sel = null;
    this.paint(null, null, true);
    this.onPremove?.(this.premoves);
  }
  // Call when it becomes this side's turn. Returns the move to play, if any.
  nextPremove() {
    const p = this.premoves[0];
    if (!p) return null;
    const m = this.pos.find(p);
    if (!m) { this.clearPremoves(); return null; }
    this.premoves.shift();
    return m;
  }
}

// What one side can see in Fog of War
export function sight(pos, color) {
  const p = pos.copy(), see = new Set();
  p.turn = color; p.cache = null;
  p.board.forEach((x, s) => { if (colorOf(x) === color) see.add(s); });
  for (const m of p.pseudo()) see.add(m.to);
  return see;
}
// A small, still board for lists
export function thumb(fen, { flipped = false, last = null, variant = 'standard' } = {}) {
  const b = new Board({ mini: true, flipped });
  b.set(new Position(fen, variant), { animate: false, last: last && { from: sqIndex(last), to: sqIndex(last.slice(2)) } });
  return b.el;
}

