// The analysis board: a tree of moves, live engine lines, an editor, saved studies.
import { Game, Position, START, VARIANTS } from '../core/chess.js';
import { EVERYONE, canPlay, findBot } from '../data/bots.js';
import { Board } from '../lib/board.js';
import { ask, chips, copy, dialog, fill, h, pick, toast, toggle } from '../lib/dom.js';
import { KNOWS, pvToSan, showScore, think } from '../lib/engine.js';
import { boardKeys, evalBar, head, showKeys, stepButtons, subnav } from '../lib/parts.js';
import { nameOf } from '../lib/openings.js';
import { pieceClass, PIECE_NAMES } from '../lib/pieces.js';
import { moveSound } from '../lib/sound.js';
import { settings, store } from '../lib/store.js';
import { addPgn } from '../lib/imports.js';
import { startTable } from '../lib/table.js';
import { locked } from './review.js';

const TABS = [['#/analysis', 'Board'], ['#/analysis/edit', 'Set up a position'], ['#/analysis/studies', 'Studies']];
export default function analysis(root, [what, arg, variant]) {
  if (locked(root)) return;
  if (what === 'edit') return editor(root, arg);
  if (what === 'studies') return studies(root);
  if (what === 'study') return lab(root, store.get('studies').list.find(s => s.id === arg));
  if (what === 'play') return playOn(root, arg);
  return lab(root, null, what === 'fen' ? arg : START, VARIANTS[variant] ? variant : 'standard');
}

// Tree nodes: { uci, san, note, kids }. The first kid is the main line.
const node = (uci, san) => ({ uci, san, note: '', kids: [] });
function lab(root, study, fen = START, variant = 'standard') {
  if (study) { fen = study.fen; variant = study.variant || 'standard'; }
  try { new Position(fen, variant).moves(); } catch { fen = START; }
  let tree = study ? structuredClone(study.tree) : node(), path = [], token = 0, on = true, multi = 3, abort = null, dead = false;
  const board = new Board({ onMove: m => push(m) }), meter = evalBar(), lines = h('div'), depth = h('span.soft.small'), moves = h('div'), name = h('p.soft'), note = h('textarea', { rows: 2, placeholder: 'Notes on this position', oninput: () => { here().note = note.value; } });
  const engineBox = h('section.stack.s', h('div.row.apart', h('label.row', toggle(true, v => { on = v; look(); }), h('b', KNOWS.includes(variant) ? 'Stockfish 19' : 'Built-in engine')), depth, h('div', { style: { width: '6.5rem' } }, pick([[1, '1 line'], [2, '2 lines'], [3, '3 lines'], [5, '5 lines']], 3, v => { multi = +v; look(); }))), lines);
  fill(root, head('Analysis', variant === 'standard' ? 'Try things. Nothing here counts.' : VARIANTS[variant].name), subnav(TABS, '#/analysis'),
    h('div.table.headed', h('section.board-col', h('div.board-row.with-eval', meter.el, h('div.board-box', board.el))), h('aside.side', { style: { 'margin-top': 0 } }, engineBox, name, moves, stepButtons(step), note,
      h('div.actions', h('button.btn', { onclick: () => { board.flip(); look(); } }, 'Flip'), h('button.btn', { onclick: load }, 'Load'), h('button.btn', { onclick: () => copy(`${location.origin}${location.pathname}#/analysis/fen/${encodeURIComponent(pos().fen())}`) }, 'Share'), h('button.btn', { onclick: () => copy(pos().fen()) }, 'Copy FEN'), h('button.btn', { onclick: save }, study ? 'Save' : 'Save study'), h('button.btn', { onclick: challenge }, 'Play from here')))));
  const walk = () => { let n = tree; const g = new Game(fen, variant); for (const i of path) { n = n.kids[i]; g.push(g.pos.fromUci(n.uci)); } return { n, g }; };
  const here = () => walk().n, pos = () => walk().g.pos;
  function push(m) {
    const { n, g } = walk(), u = g.pos.uci(m);
    let i = n.kids.findIndex(k => k.uci === u);
    if (i < 0) i = n.kids.push(node(u, g.pos.san(m))) - 1;
    path.push(i); moveSound(m, g.pos.play(m).inCheck()); draw();
  }
  function step(d) {
    if (d === -999) path = []; else if (d < 0) path.pop();
    else { let n = here(), c = d; while (n.kids.length && c-- > 0) { path.push(0); n = n.kids[0]; } }
    draw();
  }
  function draw() {
    const { n, g } = walk();
    board.set(g.pos, { last: g.moves[g.ply - 1] || null, side: 'both' });
    note.value = n.note;
    fill(moves, h('div', { style: { 'line-height': 1.9 } }, line(tree, [], new Position(fen, variant), true)));
    if (variant === 'standard' && fen === START) nameOf(g.ucis()).then(x => { name.textContent = x ? `${x.name} (${x.eco})` : ''; });
    look();
  }
  function line(n, at, p, lead) { // main line, side lines in brackets
    const out = [];
    while (n.kids.length) {
      n.kids.forEach((k, i) => {
        if (i) { out.push(' (', one(k, [...at, i], p, true), line(k, [...at, i], p.play(p.fromUci(k.uci)), false), ') '); lead = true; }
        else out.push(one(k, [...at, 0], p, lead));
      });
      const k = n.kids[0];
      lead = n.kids.length > 1 || !!k.note;
      p = p.play(p.fromUci(k.uci)); at = [...at, 0]; n = k;
    }
    return out;
  }
  const one = (k, to, p, lead) => [h('button.chip' + (to.join() === path.join() ? '.on' : ''), { style: { border: 0, padding: '.05rem .4rem', 'border-radius': '.35rem' }, onclick: () => { path = to; draw(); }, oncontextmenu: e => { e.preventDefault(); prune(to); }, title: 'Right-click to delete from here' }, p.turn === 'w' ? `${p.full}. ` : lead ? `${p.full}... ` : '', k.san), ' ', k.note && h('span.soft.small', ` ${k.note} `)];
  async function prune(to) {
    if (!await ask('Delete from here?', 'This move and everything after it will go.', 'Delete')) return;
    let n = tree; for (const i of to.slice(0, -1)) n = n.kids[i];
    n.kids.splice(to[to.length - 1], 1); path = to.slice(0, -1); draw();
  }
  async function look() {
    abort?.abort(); abort = new AbortController();
    const mine = ++token, p = pos(), end = p.outcome();
    board.setArrows([]);
    if (end) { fill(lines, h('p.soft', end.winner ? `${end.winner === 'w' ? 'White' : 'Black'} wins by ${end.reason}.` : `Draw by ${end.reason}.`)); depth.textContent = ''; return; }
    if (!on) { fill(lines); depth.textContent = ''; return; }
    const show = r => {
      if (mine !== token || dead || !r?.lines.length) return;
      depth.textContent = `depth ${r.depth}`;
      meter.set(r.lines[0].cp, board.flipped);
      fill(lines, r.lines.slice(0, multi).map(l => h('div.engine-line', h('b', showScore(l.cp)), h('button', { title: 'Play this line', onclick: () => push(pos().fromUci(l.pv[0])) }, pvToSan(p.fen(), l.pv, variant, 9)))));
      if (settings().bestArrow) board.setArrows(r.lines.slice(0, multi > 1 ? 2 : 1).map((l, i) => { const m = p.fromUci(l.pv[0]); return m && { from: m.from, to: m.to, kind: i ? 'alt' : 'best' }; }).filter(Boolean).reverse());
    };
    let wait = 0;
    try { show(await think(p, { depth: 24, time: 9000, multi, signal: abort.signal, onInfo: r => { const now = performance.now(); if (now - wait > 160) { wait = now; show(r); } } })); }
    catch (e) { if (mine === token) fill(lines, h('p.error', `${e.message}.`)); }
  }
  function load() {
    const t = h('textarea', { rows: 6, placeholder: 'Paste a FEN or a PGN' }), err = h('p.error');
    dialog('Load a game or position', h('div.stack.s', t, err), [['Cancel'], ['Load', async () => {
      const v = t.value.trim();
      try {
        if (/^[pnbrqkPNBRQK1-8/]+ [wb] /.test(v)) { const p = new Position(v); if (p.kingSq('w') < 0 || p.kingSq('b') < 0) throw new Error('Both sides need a king.'); p.moves(); fen = v; tree = node(); path = []; draw(); return; }
        const r = await addPgn(v);
        if (!r.added) throw new Error('That does not look like a FEN or a PGN.');
        location.hash = `#/review/${r.first}`;
      } catch (e) { err.textContent = e.message; return false; }
    }, 'go']]);
  }
  function save() {
    const title = h('input', { type: 'text', value: study?.name || '', placeholder: 'Name this study', maxLength: 60 });
    dialog('Save study', title, [['Cancel'], ['Save', () => {
      const list = store.get('studies').list, s = { id: study?.id || crypto.randomUUID().slice(0, 8), name: title.value.trim() || 'Untitled study', fen, variant, tree, at: Date.now() };
      store.set('studies', { list: [s, ...list.filter(x => x.id !== s.id)].slice(0, 60) }); study = s; toast('Saved');
    }, 'go']]);
  }
  function challenge() {
    let bot = store.get('setup').bot, side = pos().turn;
    dialog('Play from here', h('div.stack', pick(EVERYONE.filter(b => canPlay(b, variant)).map(b => [b.id, `${b.name}, ${b.r}`]), bot, v => { bot = v; }), chips([['w', 'You are White'], ['b', 'You are Black']], side, v => { side = v; })), [['Cancel'], ['Play', () => { sessionStorage.setItem('from', JSON.stringify({ fen: pos().fen(), variant, bot, me: side })); location.hash = '#/analysis/play'; }, 'go']]);
  }
  draw();
  const keys = boardKeys({ ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: () => step(-999), ArrowDown: () => step(999), f: () => { board.flip(); look(); }, x: () => board.clearMarks(), '?': showKeys });
  return () => { dead = true; token++; abort?.abort(); keys(); board.destroy(); };
}
function playOn(root) {
  const s = JSON.parse(sessionStorage.getItem('from') || 'null');
  if (!s) { location.replace('#/analysis'); return; }
  const bot = findBot(s.bot);
  let stop;
  const begin = () => { stop?.(); stop = startTable(root, { kind: 'bot', bot, me: s.me, fen: s.fen, variant: s.variant, goal: 'Let us see if your idea holds up.', again: begin }); };
  begin();
  return () => stop?.();
}

function editor(root, start) {
  const board = new Board({}), err = h('p.error'), tray = h('div.tray'), fenBox = h('input', { type: 'text', 'aria-label': 'FEN' });
  let p = new Position(start || START), hold = 'P';
  const rights = { K: true, Q: true, k: true, q: true };
  const build = () => { const c = Object.keys(rights).filter(k => rights[k]).join('') || '-'; const q = new Position(`${p.placement()} ${p.turn} ${c} - 0 1`); return q; };
  const check = () => {
    const q = build(), n = k => q.board.filter(x => x === k).length;
    if (n('K') !== 1 || n('k') !== 1) return 'Each side needs exactly one king.';
    if (q.board.some((x, s) => x?.toLowerCase() === 'p' && (s < 8 || s > 55))) return 'Pawns cannot stand on the first or last row.';
    if (q.inCheck(q.turn === 'w' ? 'b' : 'w')) return 'The side that just moved is in check. Change whose turn it is.';
    return '';
  };
  const draw = () => { board.set(p, { animate: false, side: null }); fenBox.value = build().fen(); err.textContent = check(); fill(tray, [...'PNBRQKpnbrqk'].map(x => h('button' + (x === hold ? '.on' : ''), { 'aria-label': `${x < 'a' ? 'White' : 'Black'} ${PIECE_NAMES[x.toLowerCase()]}`, onclick: () => { hold = x; draw(); } }, h('div.pc.' + pieceClass(x)))), h('button' + (hold ? '' : '.on'), { onclick: () => { hold = null; draw(); }, style: { width: 'auto', padding: '0 .7rem', color: '#251638' } }, 'Erase')); };
  board.el.addEventListener('pointerdown', e => { const s = board.squareAt(e); if (s === null || e.button !== 0) return; p = p.copy(); p.board[s] = p.board[s] === hold ? null : hold; draw(); });
  fenBox.onchange = () => { try { p = new Position(fenBox.value); for (const k in rights) rights[k] = p.rights[k] !== null; editorRights(); draw(); } catch (e) { err.textContent = e.message; } };
  const boxes = h('div.row'), editorRights = () => fill(boxes, [['K', 'White short'], ['Q', 'White long'], ['k', 'Black short'], ['q', 'Black long']].map(([k, t]) => h('label.row', toggle(rights[k], v => { rights[k] = v; draw(); }), t)));
  const use = go => { const e = check(); if (e) { toast(e); return; } go(build()); };
  editorRights();
  fill(root, head('Analysis', 'Pick a piece, then tap the board. Tap it again to remove it.'), subnav(TABS, '#/analysis/edit'), h('div.table.headed', h('section.board-col', h('div.board-box', board.el)), h('aside.side', { style: { 'margin-top': 0 } }, tray, chips([['w', 'White to move'], ['b', 'Black to move']], p.turn, v => { p = p.copy(); p.turn = v; draw(); }), h('div.stack.s', h('h3', 'May still castle'), boxes), fenBox, err,
    h('div.actions', h('button.btn', { onclick: () => { p = new Position('8/8/8/8/8/8/8/8 w - - 0 1'); draw(); } }, 'Clear'), h('button.btn', { onclick: () => { p = new Position(START); draw(); } }, 'Start position'), h('button.btn', { onclick: () => board.flip() }, 'Flip')),
    h('button.btn.go.big', { onclick: () => use(q => { location.hash = `#/analysis/fen/${encodeURIComponent(q.fen())}`; }) }, 'Analyse this'))));
  draw();
  return () => board.destroy();
}
function studies(root) {
  const list = store.get('studies').list;
  fill(root, head('Analysis', 'Lines and notes you saved.', h('a.btn.go', { href: '#/analysis' }, 'New study')), subnav(TABS, '#/analysis/studies'), list.length ? h('div.list', list.map(s => h('div.item', h('a.grow', { href: `#/analysis/study/${s.id}` }, h('h3', s.name)), h('span.soft.small', new Date(s.at).toLocaleDateString()), h('button.btn.s', { onclick: async () => { if (await ask('Delete this study?', s.name, 'Delete')) { store.set('studies', { list: store.get('studies').list.filter(x => x.id !== s.id) }); studies(root); } } }, 'Delete')))) : h('div.empty', h('h2', 'No studies yet'), h('p', 'Work something out on the board, then press Save study.'), h('a.btn.go', { href: '#/analysis' }, 'Open the board')));
}

