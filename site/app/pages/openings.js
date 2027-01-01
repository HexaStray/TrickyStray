import { Game } from '../core/chess.js';
import { STARTERS } from '../data/repertoire.js';
import { Board, thumb } from '../lib/board.js';
import { coachBox, line } from '../lib/coach.js';
import { ask, chips, fill, h, plural, sample, shuffle, toast } from '../lib/dom.js';
import { continuations, nameOf, openings } from '../lib/openings.js';
import { boardKeys, head, moveList, stepButtons, subnav } from '../lib/parts.js';
import { award } from '../lib/progress.js';
import { moveSound, play } from '../lib/sound.js';
import { store } from '../lib/store.js';

const TABS = [['#/openings', 'Explorer'], ['#/openings/trainer', 'Trainer'], ['#/openings/mine', 'Your openings'], ['#/openings/name', 'Name that opening']];
const GAPS = [0, 1, 3, 7, 16, 40]; // days between reviews as a line moves up a box
const DAY = 864e5;

export default function page(root, [what, arg]) {
  if (what === 'trainer') return trainer(root);
  if (what === 'train') return train(root, arg);
  if (what === 'mine') return mine(root);
  if (what === 'name') return quiz(root);
  return explorer(root, what === 'line' ? arg : '');
}

const bySans = sans => { const g = new Game(); for (const s of sans) { const m = g.pos.fromSan(s); if (!m) throw new Error(`Bad move ${s}`); g.push(m); } return g; };

// ---- walk the tree of named openings
function explorer(root, start) {
  let game = new Game(), at = 0;
  try { if (start) { game = Game.fromUcis(start.split('_')); at = game.ply; } } catch { /* bad link, start fresh */ }
  const board = new Board({ onMove: m => go(m) }), title = h('h2'), next = h('div.list'), own = h('p.soft.small'), list = moveList(i => { at = i + 1; draw(); });
  const search = h('input', { type: 'text', placeholder: 'Search 3,800 openings', 'aria-label': 'Search openings', oninput: () => find(search.value) }), found = h('div.list');
  fill(root, head('Openings', 'Walk through known theory one move at a time.'), subnav(TABS, '#/openings'), h('div.table.headed', h('section.board-col', h('div.board-box', board.el)), h('aside.side', { style: { 'margin-top': 0 } }, search, found, title, own, h('h3', 'Where it can go'), next, list.el, stepButtons(d => { at = Math.max(0, Math.min(game.ply, at + d)); draw(); }),
    h('div.actions', h('button.btn', { onclick: () => { board.flip(); } }, 'Flip'), h('button.btn', { onclick: learnIt }, 'Learn this line'), h('button.btn', { onclick: () => { location.hash = `#/analysis/fen/${encodeURIComponent(game.positions[at].fen())}`; } }, 'Analyse')))));
  function go(m) {
    while (game.ply > at) game.pop();
    game.push(m); at = game.ply; moveSound(m, game.pos.inCheck()); draw();
  }
  async function draw() {
    const here = at, pos = game.positions[at], ucis = game.ucis().slice(0, at);
    board.set(pos, { last: game.moves[at - 1] || null, side: 'both' });
    list.draw(game, null, at - 1);
    const [name, to] = await Promise.all([nameOf(ucis), continuations(ucis)]);
    if (here !== at) return;
    title.textContent = name ? `${name.name} (${name.eco})` : 'Starting position';
    fill(next, to.length ? to.slice(0, 9).map(x => { const m = pos.fromUci(x.uci); return h('button.item', { onclick: () => go(m) }, h('b', { style: { width: '3.6rem' } }, pos.san(m)), h('span.grow.small', x.name || ''), h('span.soft.small', plural(x.count, 'line'))); }) : h('p.soft', 'Past the end of named theory. You are on your own, in a good way.'));
    const key = ucis.join(' '), games = store.get('library').games.filter(g => g.me !== 'both' && g.variant === 'standard' && g.ucis.join(' ').startsWith(key));
    const w = games.filter(g => g.result === g.me).length;
    own.textContent = at && games.length ? `You have had this ${plural(games.length, 'time')} and won ${w}.` : '';
  }
  async function find(q) {
    q = q.trim().toLowerCase();
    if (q.length < 2) return fill(found);
    const { rows } = await openings(), hits = rows.filter(r => r[1].toLowerCase().includes(q) || r[0].toLowerCase() === q).sort((a, b) => a[2].length - b[2].length).slice(0, 6);
    fill(found, hits.length ? hits.map(([eco, name, moves]) => h('button.item', { onclick: () => { game = Game.fromUcis(moves.split(' ')); at = game.ply; search.value = ''; fill(found); draw(); } }, h('span.grow', name), h('span.soft', eco))) : h('p.soft.small', 'No opening with that name.'));
  }
  async function learnIt() {
    const ucis = game.ucis().slice(0, at);
    if (ucis.length < 4) return toast('Play at least two moves each first.');
    const n = await nameOf(ucis);
    addLine({ name: n?.name || 'My line', side: board.flipped ? 'b' : 'w', ucis });
    toast(`Saved for ${board.flipped ? 'Black' : 'White'}. Flip the board to save for the other side.`);
  }
  draw();
  const keys = boardKeys({ ArrowLeft: () => { at = Math.max(0, at - 1); draw(); }, ArrowRight: () => { at = Math.min(game.ply, at + 1); draw(); }, f: () => board.flip() });
  return () => { keys(); board.destroy(); };
}

// ---- spaced repetition
function addLine(l) {
  const lines = store.get('repertoire').lines, key = l.ucis.join(' ');
  if (lines.some(x => x.side === l.side && x.ucis.join(' ') === key)) return;
  store.set('repertoire', { lines: [...lines, { id: crypto.randomUUID().slice(0, 8), box: 0, due: 0, ...l }] });
}
function trainer(root) {
  const lines = store.get('repertoire').lines, due = lines.filter(l => l.due <= Date.now());
  const remove = async l => { if (await ask('Remove this line?', l.name, 'Remove')) { store.set('repertoire', { lines: store.get('repertoire').lines.filter(x => x.id !== l.id) }); trainer(root); } };
  const card = (l, action) => h('div.stack.s', thumb(Game.fromUcis(l.ucis).pos.fen(), { flipped: l.side === 'b' }), h('h3', l.name), h('p.soft.small', l.idea || `For ${l.side === 'w' ? 'White' : 'Black'}`), action);
  const have = new Set(lines.map(l => l.side + l.ucis.join(' ')));
  const more = STARTERS.map(s => ({ ...s, ucis: bySans(s.sans).ucis() })).filter(s => !have.has(s.side + s.ucis.join(' ')));
  fill(root, head('Openings', 'Play a line until it sticks. It comes back just before you would forget it.', due.length > 0 && h('a.btn.go.big', { href: '#/openings/train/due' }, `Train ${plural(due.length, 'line')} due`)), subnav(TABS, '#/openings/trainer'),
    h('div.stack.l', lines.length > 0 && h('section.stack', h('h2', 'Your lines'), h('div.shelf', lines.map(l => card(l, h('div.row', h('a.btn.s', { href: `#/openings/train/${l.id}` }, l.due <= Date.now() ? 'Train' : `Again in ${plural(Math.ceil((l.due - Date.now()) / DAY), 'day')}`), h('button.btn.plain.s', { onclick: () => remove(l) }, 'Remove')))))),
      h('section.stack', h('h2', lines.length ? 'Add more' : 'Pick something to start with'), h('div.shelf', more.map(s => card(s, h('div.row.apart', h('span.tag', s.side === 'w' ? 'White' : 'Black'), h('button.btn.s', { onclick: () => { addLine({ name: s.name, side: s.side, ucis: s.ucis, idea: s.idea }); toast(`${s.name} added`); trainer(root); } }, 'Learn it'))))))));
}
function train(root, id) {
  const all = store.get('repertoire').lines, queue = id === 'due' ? shuffle(all.filter(l => l.due <= Date.now())) : all.filter(l => l.id === id);
  const board = new Board({ onMove: m => answer(m) }), talk = coachBox(), info = h('div.stack.s'), tools = h('div.row');
  let l, game, slips, dead = false, showing = false;
  fill(root, h('div.table.roomy', h('section.board-col', h('div.row.apart', h('a', { href: '#/openings/trainer' }, 'All lines')), h('div.board-box', board.el)), h('aside.side', talk.el, info, tools)));
  const mineNow = () => game.pos.turn === l.side;
  async function next() {
    l = queue.shift();
    if (!l) { talk.say('Nothing else due. Go and use it in a game.'); fill(info, h('h2', 'Done for now')); fill(tools, h('a.btn.go', { href: '#/play' }, 'Play'), h('a.btn', { href: '#/openings/trainer' }, 'All lines')); return; }
    slips = 0;
    board.flipped = l.side === 'b'; board.draw();
    fill(info, h('h2', l.name), h('p.soft', l.idea || ''));
    if (l.box === 0) { // first time: watch it once
      showing = true;
      talk.say('New one. Watch it once, then it is your turn.');
      fill(tools);
      const g = new Game(); board.set(g.pos, { side: null, animate: false });
      for (const u of l.ucis) { await new Promise(f => setTimeout(f, 800)); if (dead) return; const m = g.pos.fromUci(u); g.push(m); board.set(g.pos, { last: m, side: null }); moveSound(m, g.pos.inCheck()); }
      await new Promise(f => setTimeout(f, 1000)); if (dead) return;
      showing = false;
    }
    game = new Game(); board.set(game.pos, { side: l.side });
    talk.say(`You are ${l.side === 'w' ? 'White' : 'Black'}. Play the line from memory.`);
    fill(tools, h('button.btn', { onclick: () => { if (showing || !mineNow()) return; slips++; const m = game.pos.fromUci(l.ucis[game.ply]); board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]); } }, 'Show move'));
    reply();
  }
  function reply() {
    if (game.ply >= l.ucis.length) return done();
    if (mineNow()) { board.side = l.side; return; }
    setTimeout(() => { if (dead) return; const m = game.pos.fromUci(l.ucis[game.ply]); game.push(m); board.set(game.pos, { last: m, side: l.side }); moveSound(m, game.pos.inCheck()); if (game.ply >= l.ucis.length) done(); }, 380);
  }
  function answer(m) {
    const want = l.ucis[game.ply];
    if (game.pos.uci(m) !== want) {
      slips++; play('wrong');
      const b = game.pos.fromUci(want);
      board.set(game.pos, { side: l.side, last: game.moves[game.ply - 1] || null }); board.setArrows([{ from: b.from, to: b.to, kind: 'best' }]);
      talk.say(`In this line it is ${game.pos.san(b)}.`);
      return;
    }
    board.setArrows([]); game.push(m); board.set(game.pos, { last: m }); moveSound(m, game.pos.inCheck());
    reply();
  }
  function done() {
    board.side = null;
    const box = slips === 0 ? Math.min(GAPS.length - 1, l.box + 1) : Math.max(1, l.box - 1), days = slips === 0 ? GAPS[box] : 0;
    store.set('repertoire', { lines: store.get('repertoire').lines.map(x => (x.id === l.id ? { ...x, box, due: Date.now() + days * DAY } : x)) });
    award({ type: 'opening' });
    play(slips ? 'start' : 'win');
    talk.say(slips ? `${plural(slips, 'slip')}. We will do it again soon.` : line('right'));
    fill(info, h('h2', l.name), h('p', slips ? 'Back in the pile for today.' : `Clean. See you in ${plural(days, 'day')}.`));
    const again = l;
    fill(tools, queue.length ? h('button.btn.go', { onclick: next }, 'Next line') : h('a.btn.go', { href: '#/openings/trainer' }, 'Done'), h('button.btn', { onclick: () => { queue.unshift({ ...again, box: 1 }); next(); } }, 'Once more'));
  }
  next();
  return () => { dead = true; board.destroy(); talk.off(); };
}

// ---- what you actually play
function mine(root) {
  const body = h('div'), games = store.get('library').games.filter(g => g.me !== 'both' && g.opening);
  const draw = side => {
    const t = new Map();
    for (const g of games.filter(g => g.me === side)) {
      const k = g.opening.split(':')[0], r = t.get(k) || { n: 0, w: 0, d: 0, acc: [] };
      r.n++; if (g.result === side) r.w++; else if (!g.result) r.d++;
      if (g.review) r.acc.push(g.review[side].acc);
      t.set(k, r);
    }
    const rows = [...t].sort((a, b) => b[1].n - a[1].n);
    fill(body, rows.length ? h('div.table-wrap', h('table', h('thead', h('tr', h('th', 'Opening'), h('th.r', 'Games'), h('th.r', 'Score'), h('th.r', 'Accuracy'))), h('tbody', rows.map(([k, r]) => h('tr', h('td', h('b', k)), h('td.r', r.n), h('td.r', `${Math.round((r.w + r.d / 2) / r.n * 100)}%`), h('td.r', r.acc.length ? `${Math.round(r.acc.reduce((a, b) => a + b) / r.acc.length)}%` : '-')))))) : h('div.empty', h('p', 'No games with this colour yet. Play some, or bring them in from another site.'), h('a.btn', { href: '#/review' }, 'Bring in games')));
  };
  fill(root, head('Openings', 'How your openings are really going.'), subnav(TABS, '#/openings/mine'), h('div.stack', chips([['w', 'As White'], ['b', 'As Black']], 'w', draw), body));
  draw('w');
}

// ---- guess the name
function quiz(root) {
  const board = new Board({}), side = h('aside.side', { style: { 'margin-top': 0 } });
  let n = 0, best = store.get('progress').gym.openings || 0, dead = false;
  fill(root, head('Openings', 'We show the moves, you name it.'), subnav(TABS, '#/openings/name'), h('div.table.headed', h('section.board-col', h('div.board-box', board.el)), side));
  async function round() {
    const { rows } = await openings(), pool = rows.filter(r => !r[1].includes(':') && r[2].split(' ').length >= 3 && r[2].split(' ').length <= 9);
    const right = sample(pool), others = shuffle(pool.filter(r => r[1] !== right[1])).slice(0, 3), game = Game.fromUcis(right[2].split(' '));
    if (dead) return;
    board.set(new Game().pos, { animate: false });
    fill(side, h('h2', 'What is this called?'), h('div.stack.s', shuffle([right, ...others]).map(r => h('button.btn.wide', { onclick: e => pick(r === right, right, e.target) }, r[1]))), h('p.soft.small', `${n} in a row. Best: ${best}`));
    for (const [i, m] of game.moves.entries()) { await new Promise(f => setTimeout(f, 420)); if (dead) return; board.set(game.positions[i + 1], { last: m }); }
  }
  function pick(ok, right) {
    play(ok ? 'right' : 'wrong');
    if (ok) { n++; if (n > best) { best = n; store.set('progress', { gym: { ...store.get('progress').gym, openings: n } }); } if (n === 5) award({ type: 'gym' }); } else n = 0;
    fill(side, h('h2', ok ? 'Yes' : 'No'), h('p', `${right[1]} (${right[0]})`), h('div.row', h('button.btn.go', { onclick: round }, 'Next'), h('a.btn', { href: `#/openings/line/${right[2].replace(/ /g, '_')}` }, 'Explore it')));
  }
  round();
  return () => { dead = true; board.destroy(); };
}
