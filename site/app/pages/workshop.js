// Make your own themes, boards and piece sets. Only you see them, but you can
// hand somebody a code for one.
import { Position } from '../core/chess.js';
import { Board } from '../lib/board.js';
import { BOARDS, boardVars, TEXTURES } from '../lib/boards.js';
import { contrast, HEX } from '../lib/colors.js';
import { ask, chips, copy, dialog, field, fill, h, pick, sample, toast } from '../lib/dom.js';
import { head, subnav } from '../lib/parts.js';
import { FINISHES, PIECE_NAMES, PIECE_SETS, pieceSheet, pieceSrc, SHAPES } from '../lib/pieces.js';
import { pickImage } from '../lib/pictures.js';
import { isGuest, settings, store } from '../lib/store.js';
import { themeVars } from '../lib/themes.js';

const TABS = [['#/workshop/themes', 'Themes'], ['#/workshop/board', 'Boards'], ['#/workshop/pieces', 'Pieces']], MAX = 12, ROOM = 450_000;
const KINDS = { themes: 'theme', boards: 'board', pieces: 'pieces' }; // which setting each list feeds
const PLAIN = { theme: 'night', board: 'plum', pieces: 'classic' };
const newId = () => Math.random().toString(36).slice(2, 9);
const shrink = (img, w, hgt, cover) => { // to a small data address
  const c = h('canvas', { width: w, height: hgt }), k = Math[cover ? 'max' : 'min'](w / img.naturalWidth, hgt / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k, x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, (w - dw) / 2, (hgt - dh) / 2, dw, dh);
  const webp = c.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL(cover ? 'image/jpeg' : 'image/png', 0.8);
};
function keep(list, item) {
  const shop = store.get('workshop'), next = shop[list].filter(x => x.id !== item.id);
  if (next.length >= MAX) { toast(`You can keep ${MAX}. Delete one first.`); return false; }
  next.push(item);
  if (JSON.stringify({ ...shop, [list]: next }).length > ROOM) { toast('That is too much to save. Use fewer pictures, or delete an old one.'); return false; }
  store.set('workshop', { [list]: next });
  store.set('settings', { [KINDS[list]]: `my:${item.id}` });
  dispatchEvent(new Event('made-something'));
  toast(isGuest() ? 'In use now. Guests lose it when the tab closes.' : 'Saved and in use');
  return true;
}
async function drop(list, item) {
  if (!await ask(`Delete ${item.name}?`, 'There is no undo.', 'Delete')) return false;
  store.set('workshop', { [list]: store.get('workshop')[list].filter(x => x.id !== item.id) });
  const key = KINDS[list];
  if (settings()[key] === `my:${item.id}`) store.set('settings', { [key]: PLAIN[key] });
  return true;
}
const color = (value, label, oninput) => h('label', h('input', { type: 'color', value, oninput: e => oninput(e.target.value) }), label);

// What each maker needs: its list, words, a blank one, the controls and a picture for the shelf
const MAKERS = {
  themes: { list: 'themes', one: 'theme', mine: 'Your themes', about: 'Pick three colours. The rest is worked out so the text always stays readable.', back: '#/settings/look', blank: () => blankTheme(), tools: (...a) => themeTools(...a), icon: x => h('span.swatch.still', h('i', { style: { background: `linear-gradient(135deg, ${themeVars(x).vars['--bg']} 50%, ${themeVars(x).vars['--amber']} 0)` } })) },
  board: { list: 'boards', one: 'board', mine: 'Your boards', about: 'Pick colours, add a texture or put a picture under the squares.', back: '#/settings/board', blank: () => blankBoard(), tools: (...a) => boardTools(...a), icon: x => h('span.swatch.still', h('i', { style: boardVars(x) })) },
  pieces: { list: 'pieces', one: 'pieces', mine: 'Your piece sets', about: 'Mix styles, pick colours or use your own pictures.', back: '#/settings/board', blank: () => blankSet(), tools: (...a) => setTools(...a), icon: x => h('span.duo', h('img', { src: pieceSrc('N', { set: x }), alt: '' }), h('img', { src: pieceSrc('q', { set: x }), alt: '' })) }
};

// Codes hold colours and choices, never pictures
const CODE = /^TS1-(themes|board|pieces)-([A-Za-z0-9_-]{10,1500})$/;
const codeFor = (what, { id, pic, pics, ...rest }) => `TS1-${what}-${btoa(unescape(encodeURIComponent(JSON.stringify(rest)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
function fromCode(text) { // only known fields with sensible values get through
  const m = CODE.exec(text.trim());
  if (!m) throw new Error('That does not look like a TrickyStray code.');
  let x;
  try { x = JSON.parse(decodeURIComponent(escape(atob(m[2].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { throw new Error('That code is broken. Copy it again.'); }
  const hex = (v, or) => (HEX.test(v) ? v : or), name = String(x.name || '').slice(0, 24), d = MAKERS[m[1]].blank();
  if (m[1] === 'pieces') {
    for (const c of 'wb') d[c] = d[c].map((v, i) => hex(x[c]?.[i], v));
    for (const t of TYPES) if (SHAPES[x.shapes?.[t]]) d.shapes[t] = x.shapes[t];
    if (FINISHES[x.finish]) d.finish = x.finish;
    d.size = Math.max(70, Math.min(115, Number(x.size) || 100));
  } else for (const k of ['bg', 'accent', 'link', 'light', 'dark', 'last']) if (k in d) d[k] = hex(x[k], d[k]);
  if (m[1] === 'board' && TEXTURES[x.tex]) d.tex = x.tex;
  return [m[1], { ...d, name }];
}
let handed = null; // a design pasted in, waiting for its own tab to open

export default function workshop(root, [what = 'board', id]) {
  const M = MAKERS[what] || MAKERS.board, kind = MAKERS[what] ? what : 'board', list = M.list, sheet = document.createElement('style');
  const b = kind === 'themes' ? null : new Board({}), tools = h('div.stack'), shelf = h('section.stack.s');
  b?.set(new Position('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'), { last: { from: 61, to: 34 }, animate: false });
  const view = b ? h('div.draft', b.el) : sampleSite();
  document.head.append(sheet);
  const found = store.get('workshop')[list].find(x => x.id === id);
  let d = handed?.[0] === kind ? handed[1] : found ? structuredClone(found) : M.blank();
  handed = null;
  const show = () => {
    if (kind === 'pieces') sheet.textContent = pieceSheet('.draft ', d);
    else for (const [k, v] of Object.entries(kind === 'themes' ? themeVars(d).vars : boardVars(d))) view.style.setProperty(k, v);
  };
  const paste = () => {
    const box = h('textarea', { rows: 4, placeholder: 'TS1-...' }), err = h('p.error', { role: 'alert' });
    dialog('Paste a code', h('div.stack.s', h('p', 'Somebody gave you a code for a theme, a board or pieces? Put it here.'), box, err), [['Cancel'], ['Open it', () => {
      try { handed = fromCode(box.value); } catch (e) { err.textContent = e.message; return false; }
      if (handed[0] === kind) { d = handed[1]; handed = null; draw(); } else location.hash = `#/workshop/${handed[0]}`;
    }, 'go']]);
  };
  const draw = () => { show(); fill(tools, M.tools(d, show, draw), h('div.row', h('button.btn.go', { onclick: () => { d.name = d.name.trim() || `My ${M.one}`; if (keep(list, structuredClone(d))) { draw(); drawShelf(); } } }, 'Save and use it'), h('button.btn', { onclick: () => { d = M.blank(); draw(); } }, 'Start a new one'), h('button.btn', { onclick: paste }, 'Paste a code'))); };
  const drawShelf = () => {
    const mine = store.get('workshop')[list];
    fill(shelf, h('h2', M.mine), mine.length ? h('div.list', mine.map(x => h('div.item', M.icon(x), h('b.grow', x.name),
      h('button.btn.s', { onclick: () => { d = structuredClone(x); draw(); scrollTo(0, 0); } }, 'Edit'), h('button.btn.s', { onclick: () => { copy(codeFor(kind, x)); if (x.pic || Object.keys(x.pics || {}).length) toast('Copied, without the pictures'); } }, 'Share'), h('button.btn.plain.s', { onclick: async () => { if (await drop(list, x)) { if (d.id === x.id) d.id = newId(); drawShelf(); } } }, 'Delete')))) : h('p.soft', 'Nothing here yet. Save one and it shows up here and in Settings.'));
  };
  fill(root, head('Workshop', M.about, h('a.btn', { href: M.back }, 'Back to settings')), subnav(TABS, `#/workshop/${kind}`), h('div.workshop', h('div.workshop-view', view), tools), shelf);
  draw(); drawShelf();
  return () => { b?.destroy(); sheet.remove(); };
}

const blankTheme = () => ({ id: newId(), name: '', bg: '#1d2b2a', accent: '#ff9f5a', link: '#8fd8c8', cover: 82 });
const IDEAS = [['#1b1430', '#ffcf5c', '#b79cff'], ['#10251f', '#9be36b', '#7fd6c8'], ['#2a1220', '#ff7aa8', '#ffb38a'], ['#0e1a2b', '#5cc8ff', '#a7b8ff'], ['#f3ecff', '#7a3fd0', '#a02c6e'], ['#eaf6ee', '#14795a', '#1d6090'], ['#fff1e6', '#c04b12', '#8a3a7a'], ['#1a1a1d', '#e8e8ec', '#9aa7ff'], ['#241a10', '#ffb347', '#e0c08a'], ['#e6f0fb', '#0f5cc0', '#7a2f9e']];
function sampleSite() { // a small pretend page, so you see what you are doing
  return h('div.theme-view', h('div.bar-row', h('span', 'TrickyStray'), h('span.now', 'Play'), h('span.soft', 'Puzzles')), h('div.in', h('h2', 'Evening'), h('p.soft', 'Hi! I saved you the warm spot.'), h('div.panel.stack.s', h('b', 'Win a game'), h('div.bar', h('i', { style: { width: '60%' } })), h('p', 'You are ', h('b.good', 'up 12'), ' today, ', h('b.bad', 'down 4'), ' in blitz. ', h('a', { href: '#/workshop/themes', onclick: e => e.preventDefault() }, 'See your games'))), h('div.row', h('span.btn.go', 'Play Marbles'), h('span.btn', 'Settings'))));
}
function themeTools(d, show, draw) {
  return [
    h('label.stack.s', h('b', 'Name'), h('input', { type: 'text', maxLength: 24, value: d.name, placeholder: 'My theme', oninput: e => { d.name = e.target.value; } })),
    h('div.hues', color(d.bg, 'Background', v => { d.bg = v; show(); }), color(d.accent, 'Buttons', v => { d.accent = v; show(); }), color(d.link, 'Links', v => { d.link = v; show(); })),
    h('div', h('button.btn.s', { onclick: () => { [d.bg, d.accent, d.link] = sample(IDEAS.filter(x => x[0] !== d.bg)); draw(); } }, 'Surprise me')),
    h('div.field', h('span.field-label', 'Wallpaper', h('small', 'Sits behind every page.')), h('div.row', pickImage(img => { d.pic = shrink(img, 1120, 700, true); draw(); }, d.pic ? 'Change' : 'Choose', '.btn.s'), d.pic && h('button.btn.plain.s', { onclick: () => { delete d.pic; draw(); } }, 'Remove'))),
    d.pic && field('How much to dim it', h('input', { type: 'range', min: 60, max: 96, value: String(d.cover), oninput: e => { d.cover = +e.target.value; show(); } })),
    h('p.soft.small', 'Colours that would be hard to read get nudged a little darker or lighter.')];
}

const blankBoard = () => ({ id: newId(), name: '', light: '#f3e6d0', dark: '#5f7fb8', last: '#ffc850', tex: 'none', tint: 55 });
function boardTools(d, show, draw) {
  const note = h('p.small.bad', { role: 'status' }), redo = () => { show(); note.textContent = contrast(d.light, d.dark) < 1.35 ? 'The two squares look nearly the same. That will be hard to play on.' : ''; };
  redo();
  return [
    h('label.stack.s', h('b', 'Name'), h('input', { type: 'text', maxLength: 24, value: d.name, placeholder: 'My board', oninput: e => { d.name = e.target.value; } })),
    h('div.hues', color(d.light, 'Light squares', v => { d.light = v; redo(); }), color(d.dark, 'Dark squares', v => { d.dark = v; redo(); }), color(d.last, 'Last move', v => { d.last = v; redo(); })),
    h('div.row', h('button.btn.s', { onclick: () => { [d.light, d.dark] = [d.dark, d.light]; draw(); } }, 'Swap colours'), h('button.btn.s', { onclick: () => { const [, l, k] = sample(Object.values(BOARDS)), [, l2, k2] = sample(Object.values(BOARDS)); Object.assign(d, { light: Math.random() < 0.5 ? l : l2, dark: k2 === k ? k : sample([k, k2]), tex: sample(Object.keys(TEXTURES)) }); draw(); } }, 'Surprise me')),
    field('Texture', pick(Object.entries(TEXTURES).map(([k, [n]]) => [k, n]), d.tex, v => { d.tex = v; show(); })),
    h('div.field', h('span.field-label', 'Picture', h('small', 'Goes under the whole board.')), h('div.row', pickImage(img => { d.pic = shrink(img, 560, 560, true); draw(); }, d.pic ? 'Change' : 'Choose', '.btn.s'), d.pic && h('button.btn.plain.s', { onclick: () => { delete d.pic; draw(); } }, 'Remove'))),
    d.pic && field('How much the squares cover it', h('input', { type: 'range', min: 10, max: 95, value: String(d.tint), oninput: e => { d.tint = +e.target.value; show(); } })),
    note];
}

const TYPES = [...'kqrbnp'];
const blankSet = () => ({ id: newId(), name: '', w: [...PIECE_SETS.classic[1]], b: [...PIECE_SETS.classic[2]], finish: 'flat', size: 100, shapes: Object.fromEntries(TYPES.map(t => [t, 'chubby'])), pics: {} });
function setTools(d, show, draw) {
  const note = h('p.small.bad', { role: 'status' }), redo = () => { show(); note.textContent = contrast(d.w[0], d.b[0]) < 1.6 ? 'Both sides look nearly the same. You will mix them up.' : ''; };
  redo();
  const styles = Object.entries(SHAPES).map(([k, [n]]) => [k, n]), same = new Set(Object.values(d.shapes)).size === 1;
  const hues = (side, name) => h('section.stack.s', h('h4', name), h('div.hues', ['Body', 'Outline', 'Details'].map((n, i) => color(d[side][i], n, v => { d[side][i] = v; redo(); }))));
  const slot = (side, t) => { // one picture of your own
    const key = side + t, code = side === 'w' ? t.toUpperCase() : t;
    return h('div.slot', h('img', { src: pieceSrc(code, { set: d }), alt: '' }), pickImage(img => { d.pics[key] = shrink(img, 128, 128, false); draw(); }, 'Picture', '.btn.s'), d.pics[key] && h('button.btn.plain.s', { onclick: () => { delete d.pics[key]; draw(); } }, 'Remove'));
  };
  return [
    h('label.stack.s', h('b', 'Name'), h('input', { type: 'text', maxLength: 24, value: d.name, placeholder: 'My pieces', oninput: e => { d.name = e.target.value; } })),
    h('div.split', hues('w', 'White side'), hues('b', 'Black side')), note,
    field('Copy colours from', pick([['', 'Pick one'], ...Object.entries(PIECE_SETS).map(([k, [n]]) => [k, n])], '', v => { const s = PIECE_SETS[v]; if (s) { Object.assign(d, { w: [...s[1]], b: [...s[2]], finish: s[3] || 'flat' }); draw(); } })),
    h('section.stack.s', h('h4', 'Finish'), chips(Object.entries(FINISHES), d.finish, v => { d.finish = v; draw(); })),
    field('Size', h('input', { type: 'range', min: 70, max: 115, value: String(d.size), oninput: e => { d.size = +e.target.value; show(); } })),
    field('Style for every piece', pick([...(same ? [] : [['', 'Mixed']]), ...styles], same ? d.shapes.p : '', v => { if (v) { for (const t of TYPES) d.shapes[t] = v; draw(); } })),
    h('section.stack.s', h('h4', 'Piece by piece'), h('p.soft.small', 'See-through PNGs work best for your own pictures.'), h('div.list', TYPES.map(t => h('div.item.piece-row', h('b', PIECE_NAMES[t][0].toUpperCase() + PIECE_NAMES[t].slice(1)), pick(styles, d.shapes[t], v => { d.shapes[t] = v; draw(); }), slot('w', t), slot('b', t)))))];
}
