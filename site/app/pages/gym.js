// Short exercises. Each one is a function that gets a stage and reports a score.
import { colorOf, FILES, other, Position, sqName } from '../core/chess.js';
import { Board } from '../lib/board.js';
import { clock, fill, h, plural, sample, shuffle } from '../lib/dom.js';
import { think } from '../lib/engine.js';
import { loose } from '../lib/explain.js';
import { head } from '../lib/parts.js';
import { pieceClass, PIECE_NAMES } from '../lib/pieces.js';
import { award } from '../lib/progress.js';
import { setup, tier } from '../lib/puzzles.js';
import { play } from '../lib/sound.js';
import { store } from '../lib/store.js';

const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
const GYM = {
  coords: ['Coordinates', 'Find the square we name. Thirty seconds.', 'squares', coords],
  routes: ['Knight routes', 'Get the knight there in the fewest jumps.', 'perfect routes', routes],
  loose: ['Loose pieces', 'Click every piece that can be taken for free.', 'boards', looseOnes],
  memory: ['Memory', 'Look at a position, then rebuild it.', 'pieces', memory],
  blind: ['Blindfold', 'Follow the moves in your head, then answer.', 'in a row', blind],
  judge: ['Who is winning?', 'Look at a real position and make the call.', 'in a row', judge]
};
export default function gym(root, [id]) {
  const best = store.get('progress').gym;
  if (!GYM[id]) {
    fill(root, head('Gym', 'Five-minute workouts for the parts of chess nobody practises.'), h('div.shelf', Object.entries(GYM).map(([k, [name, about, unit]]) => h('a.tile', { href: `#/gym/${k}` }, art(k), h('h3', name), h('p', about), h('p.small', best[k] ? `Best: ${best[k]} ${unit}` : 'Not tried yet')))));
    return;
  }
  const [name, about, unit, run] = GYM[id];
  const board = new Board({}), side = h('aside.side'), stage = { board, side, alive: true, timers: [] };
  stage.every = (fn, ms) => { const t = setInterval(fn, ms); stage.timers.push(t); return t; };
  stage.after = (fn, ms) => { const t = setTimeout(() => stage.alive && fn(), ms); stage.timers.push(t); return t; };
  // Board clicks that are not moves
  stage.tap = fn => { stage.onTap = fn; };
  board.el.addEventListener('pointerdown', e => { const s = board.squareAt(e); if (s !== null && e.button === 0) stage.onTap?.(s); });
  stage.end = score => {
    stage.onTap = null;
    const p = store.get('progress'), old = p.gym[id] || 0;
    if (score > old) store.set('progress', { gym: { ...p.gym, [id]: score } });
    if (score > 0) award({ type: 'gym' });
    play(score > old ? 'win' : 'start');
    fill(side, h('div.big-type', score), h('h2', unit), h('p.soft', score > old ? 'That is a new best.' : `Your best is ${old}.`), h('div.row', h('button.btn.go', { onclick: () => begin() }, 'Again'), h('a.btn', { href: '#/gym' }, 'Gym')));
  };
  const begin = () => { stage.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); stage.timers = []; board.setGlow([]); board.setArrows([]); board.setBadge(null); board.onMove = null; board.hidden = null; board.flipped = false; board.draw(); run(stage); };
  board.set(new Position(), { animate: false });
  fill(side, h('h1', name), h('p', about), h('button.btn.go.big', { onclick: begin }, 'Start'), h('a', { href: '#/gym' }, 'Back to the gym'));
  fill(root, h('div.table.roomy', h('section.board-col', h('div.board-box', board.el)), side));
  return () => { stage.alive = false; stage.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); board.destroy(); };
}
// Each exercise gets a little picture made from a real board
function art(k) {
  const b = new Board({ mini: true });
  const fen = { coords: EMPTY, routes: '8/8/8/8/3N4/8/8/8 w - - 0 1', loose: '4k3/8/2n5/8/5q2/8/3R4/4K3 w - - 0 1', memory: 'r4rk1/8/8/3Q4/8/2n5/8/2B1K3 w - - 0 1', blind: EMPTY, judge: '6k1/5ppp/8/8/8/8/4QPPP/1r4K1 w - - 0 1' }[k];
  b.set(new Position(fen), { animate: false });
  if (k === 'coords') b.setGlow([28, 11, 46]);
  if (k === 'routes') b.setArrows([{ from: 35, to: 20 }, { from: 20, to: 5 }]);
  if (k === 'loose') b.setGlow([18], 'good');
  if (k === 'blind') for (const c of b.cells) c.classList.add('fog');
  return b.el;
}

function coords({ board, side, every, tap, end, after }) {
  let n = 0, want, left = 30000, last = performance.now(), t;
  const name = h('div.big-type'), time = h('div.clock.run'), score = h('p');
  const next = () => { let s; do s = Math.floor(Math.random() * 64); while (s === want); want = s; name.textContent = sqName(s); };
  board.flipped = Math.random() < 0.5; board.draw();
  board.set(new Position(EMPTY), { animate: false });
  for (const c of board.cells) c.replaceChildren(); // no peeking at the edges
  fill(side, h('div.row.apart', h('p.soft', board.flipped ? 'You are Black' : 'You are White'), time), name, score);
  next();
  tap(s => {
    const ok = s === want;
    board.setGlow([s], ok ? 'good' : 'bad'); after(() => board.setGlow([]), 220);
    play(ok ? 'move' : 'wrong');
    if (ok) { n++; score.textContent = `${n} so far`; next(); } else left -= 1000;
  });
  t = every(() => { const now = performance.now(); left -= now - last; last = now; time.textContent = clock(left); if (left <= 0) { clearInterval(t); end(n); } }, 100);
}

function dist(from, to) {
  const seen = new Map([[from, 0]]), q = [from];
  while (q.length) {
    const s = q.shift();
    if (s === to) return seen.get(s);
    const b = Array(64).fill(null); b[s] = 'N';
    const p = new Position(EMPTY); p.board = b;
    for (const m of p.pseudo()) if (!seen.has(m.to)) { seen.set(m.to, seen.get(s) + 1); q.push(m.to); }
  }
  return 0;
}
function routes({ board, side, end, after }) {
  let n = 0, lives = 3;
  const info = h('p'), need = h('div.big-type');
  fill(side, h('p.soft', 'Jumps left'), need, info);
  const round = () => {
    let at = Math.floor(Math.random() * 64), to, d;
    do { to = Math.floor(Math.random() * 64); d = to === at ? 0 : dist(at, to); } while (d < Math.min(2 + Math.floor(n / 4), 4));
    const start = at;
    const draw = last => { const p = new Position(EMPTY); p.board[at] = 'N'; board.set(p, { side: 'w', last, animate: !!last }); board.setGlow([to]); need.textContent = d; };
    info.textContent = `${n} perfect, ${plural(lives, 'life').replace('lifes', 'lives')} left`;
    draw();
    board.onMove = m => {
      at = m.to; d--; play('move'); draw(m);
      if (at === to) { n++; play('right'); board.side = null; after(round, 450); }
      else if (d <= 0 || dist(at, to) > d) {
        lives--; play('wrong'); board.side = null;
        info.textContent = 'Not reachable from there any more.';
        if (!lives) { after(() => end(n), 800); return; }
        after(() => { at = start; round(); }, 900);
      }
    };
  };
  round();
}
const randomPosition = async () => setup(sample(await tier(sample(['stone', 'bronze', 'iron', 'silver', 'gold'])))).pos;

async function looseOnes({ board, side, tap, end }) {
  let n = 0;
  const info = h('p'), act = h('div.row');
  fill(side, h('h2', 'What is free to take?'), h('p.soft', 'Both colours count. A piece is loose if taking it wins material.'), info, act);
  const round = async () => {
    let pos, all;
    do { pos = await randomPosition(); all = new Set([...loose(pos, 'w'), ...loose(pos, 'b')].filter(x => pos.board[x.sq].toLowerCase() !== 'p').map(x => x.sq)); } while (all.size < 1 || all.size > 4);
    const mine = new Set();
    board.set(pos, { animate: false, side: null }); board.setGlow([]);
    info.textContent = `${plural(all.size, 'piece')} to find. ${n} ${n === 1 ? 'board' : 'boards'} cleared.`;
    fill(act, h('button.btn', { onclick: () => { board.setGlow([...all], 'bad'); tap(null); fill(act, h('button.btn.go', { onclick: () => end(n) }, 'Finish')); } }, 'I give up'));
    tap(s => {
      if (!pos.board[s] || mine.has(s)) return;
      if (all.has(s)) {
        mine.add(s); play('right'); board.setGlow([...mine], 'good');
        if (mine.size === all.size) { n++; tap(null); fill(act, h('button.btn.go', { onclick: round }, 'Next board')); info.textContent = 'All of them.'; }
      } else {
        tap(null); play('wrong'); board.setGlow([s], 'bad');
        const by = pos.attackers(s, other(colorOf(pos.board[s]))).length;
        info.textContent = `The ${PIECE_NAMES[pos.board[s].toLowerCase()]} on ${sqName(s)} ${by ? 'is attacked, but it is defended well enough' : 'is not attacked by anything'}.`;
        fill(act, h('button.btn', { onclick: () => board.setGlow([...all], 'good') }, 'Show me'), h('button.btn.go', { onclick: () => end(n) }, 'Finish'));
      }
    });
  };
  await round();
}

async function memory({ board, side, tap, end, every }) {
  let size = 5, total = 0;
  const round = async () => {
    const real = await randomPosition(), keep = shuffle(real.board.map((p, s) => (p && p.toLowerCase() !== 'k' ? s : -1)).filter(s => s >= 0)).slice(0, size - 2);
    const want = Array(64).fill(null);
    real.board.forEach((p, s) => { if (p && (p.toLowerCase() === 'k' || keep.includes(s))) want[s] = p; });
    const p = new Position(EMPTY); p.board = want;
    board.set(p, { animate: false, side: null });
    let left = 4 + size;
    const t = h('div.big-type', left);
    fill(side, h('h2', `${want.filter(Boolean).length} pieces`), h('p.soft', 'Remember where everything stands.'), t, h('button.btn', { onclick: () => { left = 0; } }, 'I have got it'));
    const tick = every(() => { left--; t.textContent = Math.max(0, left); if (left <= 0) { clearInterval(tick); rebuild(want); } }, 1000);
  };
  const rebuild = want => {
    const b = Array(64).fill(null), need = shuffle(want.filter(Boolean)).sort();
    let hold = need[0];
    const tray = h('div.tray'), act = h('div.row');
    const draw = () => {
      const p = new Position(EMPTY); p.board = b; board.set(p, { animate: false, side: null });
      const left = need.slice(); b.forEach(x => { if (x) left.splice(left.indexOf(x), 1); });
      if (!left.includes(hold)) hold = left[0];
      fill(tray, [...new Set(left)].map(x => h('button' + (x === hold ? '.on' : ''), { 'aria-label': PIECE_NAMES[x.toLowerCase()], onclick: () => { hold = x; draw(); } }, h('div.pc.' + pieceClass(x)))));
      fill(act, h('button.btn.go', { disabled: left.length > 0, onclick: check }, 'Check'));
    };
    const check = () => {
      tap(null);
      const right = [], wrong = [];
      want.forEach((x, s) => { if (x && b[s] === x) right.push(s); else if (b[s]) wrong.push(s); });
      const p = new Position(EMPTY); p.board = want; board.set(p, { animate: false }); board.setGlow(right, 'good');
      total += right.length;
      const all = !wrong.length;
      play(all ? 'right' : 'wrong');
      fill(side, h('h2', `${right.length} of ${need.length}`), h('p.soft', all ? 'Perfect. One more piece next time.' : 'This is how it was.'), h('button.btn.go', { onclick: () => { board.setGlow([]); if (all) { size++; round(); } else end(total); } }, all ? 'Next' : 'Finish'));
    };
    fill(side, h('h2', 'Put them back'), h('p.soft', 'Pick a piece, then a square. Tap a placed piece to lift it.'), tray, act);
    tap(s => { if (b[s]) { hold = b[s]; b[s] = null; } else if (hold) b[s] = hold; play('move'); draw(); });
    draw();
  };
  await round();
}

async function blind({ board, side, end }) {
  let n = 0;
  const round = () => {
    const plies = 3 + Math.floor(n / 2);
    let pos = new Position();
    const sans = [];
    for (let i = 0; i < plies; i++) { const ms = pos.moves().filter(m => !'rk'.includes(m.piece.toLowerCase())), caps = ms.filter(m => m.captured), m = caps.length && Math.random() < 0.5 ? sample(caps) : sample(ms); sans.push((i % 2 ? '' : `${i / 2 + 1}. `) + pos.san(m)); pos = pos.play(m); }
    board.hidden = () => new Set(); board.set(new Position(), { animate: false, side: null });
    const kind = sample(['where', 'what', 'count']);
    let q, right, options;
    if (kind === 'where') {
      const s = sample(pos.board.map((p, i) => (p && 'nbqNBQ'.includes(p) && pos.board.filter(x => x === p).length === 1 ? i : -1)).filter(i => i >= 0).concat([pos.kingSq('w')]));
      q = `Where is the ${pos.board[s] < 'a' ? 'white' : 'black'} ${PIECE_NAMES[pos.board[s].toLowerCase()]}?`; right = sqName(s);
      options = [right]; while (options.length < 4) { const x = FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8)); if (!options.includes(x)) options.push(x); }
    } else if (kind === 'what') {
      const s = sample([...Array(64).keys()].filter(i => pos.board[i] !== new Position().board[i] || Math.random() < 0.05));
      const nm = p => (p ? `${p < 'a' ? 'White' : 'Black'} ${PIECE_NAMES[p.toLowerCase()]}` : 'Nothing');
      q = `What is on ${sqName(s)}?`; right = nm(pos.board[s]); options = [...new Set([right, 'Nothing', 'White pawn', 'Black pawn', 'White knight', 'Black knight'])].slice(0, 4);
    } else { const c = pos.board.filter(Boolean).length; q = 'How many pieces are left on the board?'; right = String(c); options = [c, c - 1, c + 1, c - 2].map(String); }
    fill(side, h('h2', sans.join(' ')), h('p', q), h('div.chips', shuffle(options).map(o => h('button.btn', { onclick: () => answer(o === right, right, pos) }, o))), h('p.soft.small', `${n} in a row`));
  };
  const answer = (ok, right, pos) => {
    board.hidden = null; board.set(pos, { animate: false }); play(ok ? 'right' : 'wrong');
    fill(side, h('h2', ok ? 'Right' : `It was ${right}`), h('p.soft', 'Here is the real board.'), h('button.btn.go', { onclick: () => { if (ok) { n++; round(); } else end(n); } }, ok ? 'Next' : 'Finish'));
  };
  round();
}

async function judge({ board, side, end }) {
  let n = 0;
  const round = async () => {
    fill(side, h('p.soft', 'Setting up a position...'));
    const p = sample(await tier(sample(['silver', 'gold', 'platinum']))), pos = new Position(p.fen); // before the mistake, so often balanced
    const pick = Math.random() < 0.5 ? pos : setup(p).pos, r = await think(pick, { depth: 14, time: 500 }).catch(() => null);
    if (!r?.lines[0]) { fill(side, h('p.error', 'The engine did not load. Try again in a moment.')); return; }
    const cp = r.lines[0].cp, right = cp > 130 ? 'w' : cp < -130 ? 'b' : '=';
    board.set(pick, { animate: false, side: null }); board.setArrows([]);
    const say = { w: 'White', b: 'Black', '=': 'Roughly equal' };
    fill(side, h('h2', `${pick.turn === 'w' ? 'White' : 'Black'} to move. Who is better?`), h('div.row', Object.entries(say).map(([k, t]) => h('button.btn', { onclick: () => {
      const ok = k === right, m = pick.fromUci(r.lines[0].pv[0]);
      play(ok ? 'right' : 'wrong');
      board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]);
      fill(side, h('h2', ok ? 'Right' : `No, ${say[right].toLowerCase()}`), h('p', `The engine gives ${(cp / 100).toFixed(1)}${Math.abs(cp) > 90000 ? ', a forced mate' : ''}, starting with ${pick.san(m)}.`.replace(/-?\d{3,}\.\d/, 'it')), h('button.btn.go', { onclick: () => { if (ok) { n++; round(); } else end(n); } }, ok ? 'Next' : 'Finish'));
    } }, t))), h('p.soft.small', `${n} in a row`));
  };
  await round();
}
