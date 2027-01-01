// Piece sets. A set is a shape (how the pieces are drawn) plus colours.
// In the drawings F is the fill, S the outline and A the small details.
import { HEX, mix, PICTURE } from './colors.js';
import { settings, store } from './store.js';

const classic = {
  p: '<path d="M22 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38-1.95 1.12-3.28 3.21-3.28 5.62 0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="F" stroke="S" stroke-width="1.6" stroke-linecap="round"/>',
  r: '<g fill="F" stroke="S" stroke-width="1.6" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none"/></g>',
  n: '<g fill="F" stroke="S" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><circle cx="9.5" cy="25.5" r="0.8" fill="A"/><circle cx="15" cy="15.5" r="1.2" fill="A"/></g>',
  b: '<g fill="F" stroke="S" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="A" stroke-width="1.5"/></g>',
  q: '<g fill="F" stroke="S" stroke-width="1.6" stroke-linejoin="round"><circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/><circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="A" stroke-width="1.3"/></g>',
  k: '<g fill="F" stroke="S" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" fill="none"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="A" stroke-width="1.3"/></g>'
};

const foot = '<path d="M11 39.5v-2c0-2.2 1.5-3.5 3.5-3.5h16c2 0 3.5 1.3 3.5 3.5v2z" fill="F" stroke="S"/>';
const wrap = s => `<g stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${s}</g>`;
const chubby = {
  p: wrap(`<path d="M17 34c2.5-3.5 3.2-7 2.5-11h6c-.7 4 0 7.5 2.5 11z" fill="F" stroke="S"/>${foot}<circle cx="22.5" cy="16.5" r="7" fill="F" stroke="S"/>`),
  r: wrap(`<path d="M15 34l1-14h13l1 14z" fill="F" stroke="S"/>${foot}<path d="M12 9h5.5v4h2.5V9h5v4h2.5V9H33v9.5c0 1.5-1 2.5-2.5 2.5h-16C13 21 12 20 12 18.5z" fill="F" stroke="S"/>`),
  n: wrap(`<path d="M15 34c-.5-7 5-9 5.5-13l-5.8 2.8c-3 1.4-6-1.6-4.2-4.4L16 11l.8-4.5 4.6 3C30 9.5 34 17 31.5 34z" fill="F" stroke="S"/>${foot}<circle cx="18.8" cy="15.2" r="1.5" fill="A"/><path d="M26 13.5c2.6 3.5 3.2 8 2.6 13" fill="none" stroke="A" stroke-width="1.7"/>`),
  b: wrap(`<path d="M17.5 34l1-6c-3-1.3-4.5-3.8-4.5-7 0-4.5 4-9 8.5-12 4.5 3 8.5 7.5 8.5 12 0 3.2-1.5 5.7-4.5 7l1 6z" fill="F" stroke="S"/>${foot}<circle cx="22.5" cy="6.8" r="2.4" fill="F" stroke="S"/><path d="M25.8 14l-4.3 7" fill="none" stroke="A" stroke-width="2.2"/>`),
  q: wrap(`<path d="M15 34l-4.5-19 6.5 6.5L22.5 11 28 21.5l6.5-6.5L30 34z" fill="F" stroke="S"/>${foot}<g fill="F" stroke="S"><circle cx="10.5" cy="13" r="2.5"/><circle cx="22.5" cy="8.5" r="2.8"/><circle cx="34.5" cy="13" r="2.5"/></g><path d="M16.5 29.5h12" stroke="A" stroke-width="2"/>`),
  k: wrap(`<path d="M15 34l-3.5-10c-1.5-5 5-8 11-3.5C28.5 16 35 19 33.5 24L30 34z" fill="F" stroke="S"/>${foot}<path d="M20.7 18.5v-5h-4V10h4V6h3.6v4h4v3.5h-4v5z" fill="F" stroke="S"/><path d="M16.5 29.5h12" stroke="A" stroke-width="2"/>`)
};
const solid = s => `<g fill="F" stroke="S" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${s}</g>`;
const shapes = {
  p: solid('<circle cx="22.5" cy="25" r="9"/>'),
  r: solid('<path d="M10 11h7v5h3.5v-5h4v5H28v-5h7v25H10z"/><path d="M16 29h13" stroke="A" fill="none"/>'),
  n: solid('<path d="M12 36V9l21 15h-9l9 12z"/><circle cx="17.5" cy="20" r="2" fill="A" stroke="none"/>'),
  b: solid('<path d="M22.5 6L36 36H9z"/><path d="M22.5 19v9" stroke="A" fill="none"/>'),
  q: solid('<path d="M22.5 5l5 10.5L39 12l-3.5 11.5L39 35l-11.5-3.5L22.5 40l-5-8.5L6 35l3.5-11.5L6 12l11.5 3.5z"/><circle cx="22.5" cy="23.5" r="4" fill="A" stroke="none"/>'),
  k: solid('<path d="M17 5h11v11h11v12H28v11H17V28H6V16h11z"/><path d="M22.5 17.5v10M17.5 22h10" stroke="A" stroke-width="2.6" fill="none"/>')
};
const fold = (outline, shadow, lines = '') => `<path d="${outline}" fill="F" stroke="S" stroke-width="1.6" stroke-linejoin="round"/><path d="${shadow}" fill="A" opacity=".24"/><path d="${outline}${lines}" fill="none" stroke="S" stroke-width="1.6" stroke-linejoin="round"/>`;
const origami = {
  p: fold('M22.5 11l7 7-4 6 7 14h-20l7-14-4-6z', 'M22.5 11l7 7-4 6 7 14h-10z', 'M15.5 18h14M19.5 24h6'),
  r: fold('M11 9l6 3 5.5-3 5.5 3 6-3-2 11-3 2 4 16H12l4-16-3-2z', 'M22.5 9l5.5 3 6-3-2 11-3 2 4 16H22.5z', 'M13 20h19M16 22l6.5 16L29 22'),
  n: fold('M20 6l3 5 9 7 2 20H14l7-14-6 1-5 3-3-5 9-10z', 'M23 11l9 7 2 20H24l4-16z', 'M16 13l7-2M21 24l7-2'),
  b: fold('M22.5 5l9 15-5 7 6 11h-20l6-11-5-7z', 'M22.5 5l9 15-5 7 6 11h-10z', 'M13.5 20l9 5 9-5M18.5 27h8'),
  q: fold('M6 12l10 9 6.5-15L29 21l10-9-6 26H12z', 'M22.5 6L29 21l10-9-6 26H22.5z', 'M16 21l6.5 17L29 21M12 38l4-17M33 38l-4-17'),
  k: fold('M22.5 4l4 5-4 5 11 1 4 9-6 14h-18l-6-14 4-9 11-1-4-5z', 'M22.5 4l4 5-4 5 11 1 4 9-6 14h-9z', 'M22.5 14v24M7.5 24l15 4 15-4')
};
const catEyes = (y, gap = 4.5) => `<g fill="A" stroke="none"><ellipse cx="${22.5 - gap}" cy="${y}" rx="1.5" ry="2.1"/><ellipse cx="${22.5 + gap}" cy="${y}" rx="1.5" ry="2.1"/><path d="M21 ${y + 3.5}h3l-1.5 2z"/></g>`;
const catHead = (y, k = 1) => `<path d="M${22.5 - 11 * k} ${y + 2}L${22.5 - 10.5 * k} ${y - 11 * k}l${6.5 * k} ${4.5 * k}q${4 * k}-1 ${8 * k} 0l${6.5 * k}-${4.5 * k}L${22.5 + 11 * k} ${y + 2}c0 ${6 * k}-${5 * k} ${9.5 * k}-${11 * k} ${9.5 * k}s-${11 * k}-${3.5 * k}-${11 * k}-${9.5 * k}z"/>`;
const cats = {
  p: solid(catHead(25, 0.92) + catEyes(25, 4)),
  r: solid('<path d="M8 39v-4h29v4zM18 35V21h9v14z"/><path d="M18.5 25l8-2M18.5 29l8-2M18.5 33l8-2" stroke="A" fill="none" stroke-width="1.5"/><path d="M9 21v-4h27v4zM11 17V6h5v4h4V6h5v4h4V6h5v11z"/>'),
  n: solid('<path d="M8 38c0-9 1-13 4-17L10 11l5.5 3h4L25 11l-.5 8c6 0 9.5 4 9.5 9 2-1 2.5-5 1-9-1-3.5 3-5 4-1.5 2 7 .5 13-4 14.5l.5 6h-6l-1-5H19l-1 5z"/><g fill="A" stroke="none"><circle cx="15" cy="19" r="1.4"/><circle cx="20.5" cy="19" r="1.4"/></g>'),
  b: solid(`${catHead(28, 0.95)}<path d="M13.5 20.5C14 13 18 8 22.5 4.5 27 8 31 13 31.5 20.5q-9-3.5-18 0z"/><path d="M22.5 9v6M19.8 12h5.4" stroke="A" fill="none"/>${catEyes(28, 4.2)}`),
  q: solid(`${catHead(28, 1.02)}<path d="M12 19.5L9.5 8l7 5 6-8 6 8 7-5L33 19.5q-10.5-3.5-21 0z"/><g fill="A" stroke="none"><circle cx="22.5" cy="13.5" r="1.8"/><circle cx="16.5" cy="15.5" r="1.2"/><circle cx="28.5" cy="15.5" r="1.2"/></g>${catEyes(28, 4.6)}`),
  k: solid(`${catHead(29, 1.02)}<path d="M12.5 20.5V13q10-4 20 0v7.5q-10-3.5-20 0z"/><path d="M20.8 11V8.5h-3V5.3h3V2.5h3.4v2.8h3v3.2h-3V11z"/><path d="M15.5 16.5q7-2.5 14 0" stroke="A" fill="none"/>${catEyes(29, 4.6)}`)
};
const coin = Object.fromEntries(Object.entries(classic).map(([t, art]) => [t, `<circle cx="22.5" cy="22.5" r="19" fill="F" stroke="S" stroke-width="2"/><circle cx="22.5" cy="22.5" r="16" fill="none" stroke="A" stroke-width="1" opacity=".5"/><g transform="translate(7.6 ${t === 'p' ? 6.4 : 7.2}) scale(.66)">${art.replace(/"[FA]"/g, m => (m === '"F"' ? '"A"' : '"F"')).replace(/"S"/g, '"A"')}</g>`]));
const letters = Object.fromEntries([...'prnbqk'].map(t => [t, `<circle cx="22.5" cy="22.5" r="17" fill="F" stroke="S" stroke-width="2"/><text x="22.5" y="30.5" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="23" fill="A">${t.toUpperCase()}</text>`]));

// # is fill, o is a detail. The outline is worked out from these.
const GRID = {
  p: '....##....|...####...|...####...|....##....|...####...|....##....|...####...|..######..|..######..',
  r: '.##.##.##.|.########.|.########.|..######..|..##oo##..|..##oo##..|..######..|.########.|.########.',
  n: '...##.....|..#####...|.##o####..|.########.|.##..####.|....#####.|...#####..|..#######.|..#######.',
  b: '....##....|...####...|..###o##..|..##o###..|..######..|...####...|....##....|..######..|.########.',
  q: '#...##...#|##..##..##|##.####.##|##########|.########.|.##oooo##.|..######..|.########.|.########.',
  k: '....##....|..######..|....##....|.###..###.|##########|###oooo###|.########.|..######..|.########.'
};
const pixel = Object.fromEntries(Object.entries(GRID).map(([t, g]) => {
  const rows = g.split('|'), u = 3.5, x0 = 5, y0 = 7.5, at = (x, y) => rows[y]?.[x] || '.', full = (x, y) => at(x, y) !== '.';
  const cells = (test, col) => { let d = ''; for (let y = -1; y <= rows.length; y++) for (let x = -1; x <= 10; x++) if (test(x, y)) d += `M${x0 + x * u} ${y0 + y * u}h${u + 0.05}v${u + 0.05}h-${u + 0.05}z`; return `<path d="${d}" fill="${col}"/>`; };
  return [t, `<g shape-rendering="crispEdges">${cells((x, y) => !full(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => full(x + a, y + b)), 'S')}${cells((x, y) => at(x, y) === '#', 'F')}${cells((x, y) => at(x, y) === 'o', 'A')}</g>`];
}));

export const SHAPES = {
  classic: ['Classic', classic], chubby: ['Chubby', chubby], cats: ['Cats', cats], origami: ['Origami', origami],
  shapes: ['Shapes', shapes], pixel: ['Pixel', pixel], coin: ['Coins', coin], letters: ['Letters', letters]
};
// white: fill, outline, detail. Then the same for black. Then an optional finish.
export const PIECE_SETS = {
  classic: ['Ink', ['#ffffff', '#251638', '#251638'], ['#2a1d3d', '#120a1e', '#ffffff']],
  cream: ['Cream and plum', ['#fff3d6', '#5b3b1a', '#5b3b1a'], ['#6b2f5e', '#2d0f27', '#ffd9f2']],
  amber: ['Amber and ink', ['#ffc857', '#4a3000', '#4a3000'], ['#1d2b4a', '#0b1220', '#cfe0ff']],
  mint: ['Mint and rose', ['#c9f7de', '#14503a', '#14503a'], ['#8c2a4b', '#3d0d1e', '#ffd3df']],
  walnut: ['Maple and walnut', ['#f3d9ac', '#6b4522', '#8a5c36'], ['#6e4023', '#2c1608', '#f3d9ac'], 'shiny'],
  gold: ['Gold and silver', ['#f7cf63', '#6b4700', '#6b4700'], ['#7d8699', '#272c38', '#f2f5fb'], 'shiny'],
  ice: ['Ice and fire', ['#dff4ff', '#25668c', '#2f84b5'], ['#c9402b', '#4c0f08', '#ffd9a3'], 'shiny'],
  candy: ['Candy', ['#ffd3e6', '#a12c65', '#c2397c'], ['#5a63d6', '#1f2466', '#e2e5ff'], 'shiny'],
  forest: ['Birch and pine', ['#f0eedb', '#4a5a36', '#5f7346'], ['#2c5a3c', '#0f2618', '#d9f0c4']],
  ocean: ['Sand and sea', ['#fbe7bf', '#80602a', '#9a742f'], ['#1c5775', '#082636', '#bfe8ff']],
  berry: ['Milk and berry', ['#fff8fb', '#7a2f4b', '#a63d64'], ['#7a1f45', '#330a1c', '#ffc2d8']],
  ash: ['Chalk and coal', ['#ecebe7', '#4b4a48', '#6a6966'], ['#3c3b3a', '#121212', '#dedcd6']],
  toxic: ['Lime and grape', ['#d8ff8a', '#375408', '#4c730c'], ['#53248f', '#1e0a3a', '#e3caff']],
  neon: ['Neon', ['#7ff6ff', '#d9fdff', '#06262a'], ['#ff5fc8', '#ff5fc8', '#ffffff'], 'neon'],
  ember: ['Neon ember', ['#ffe06b', '#fff6cf', '#332700'], ['#ff6a4d', '#ff6a4d', '#ffffff'], 'neon'],
  bold: ['High contrast', ['#ffffff', '#000000', '#000000'], ['#000000', '#ffffff', '#ffffff']]
};
export const FINISHES = { flat: 'Flat', shiny: 'Shiny', neon: 'Neon' };

const hex = (v, or) => (HEX.test(v) ? v : or);
const shift = (c, t) => mix(c, t > 0 ? '#ffffff' : '#000000', Math.abs(t));

// A set you made lives in the workshop and is picked as "my:<id>"
const mySet = key => (String(key).startsWith('my:') ? store.get('workshop').pieces.find(p => p.id === key.slice(3)) : null);
function pieceSvg(code, { set = settings().pieces, shape = settings().shape } = {}) {
  const white = code < 'a', t = code.toLowerCase(), own = typeof set === 'object' ? set : mySet(set);
  if (!own && set === 'letters') { shape = 'letters'; set = 'classic'; } // how older saves called it
  const base = PIECE_SETS[own ? 'classic' : set] || PIECE_SETS.classic, side = base[white ? 1 : 2];
  const [fill, line, detail] = own ? (own[white ? 'w' : 'b'] || []).map((v, i) => hex(v, side[i])) : side;
  const finish = own ? own.finish : base[3];
  const art = (SHAPES[own ? own.shapes?.[t] : shape] || SHAPES.classic)[1][t];
  let paint = fill, body = art, defs = '';
  if (finish === 'shiny') {
    defs = `<defs><linearGradient id="g" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${shift(fill, 0.5)}"/><stop offset=".45" stop-color="${fill}"/><stop offset="1" stop-color="${shift(fill, -0.34)}"/></linearGradient></defs>`;
    paint = 'url(#g)';
  }
  const ink = (s, f, o, a) => s.replace(/"([FSA])"/g, (_, k) => `"${k === 'F' ? f : k === 'S' ? o : a}"`);
  if (finish === 'neon') body = `<g opacity=".4" stroke-linejoin="round" transform="translate(22.5 22.5) scale(1.05) translate(-22.5 -22.5)">${ink(art, line, line, line)}</g>${ink(art, shift(fill, white ? -0.16 : -0.82), line, detail)}`;
  else body = ink(art, paint, line, detail);
  const size = own ? Math.max(70, Math.min(115, +own.size || 100)) / 100 : 1;
  if (size !== 1) body = `<g transform="translate(22.5 22.5) scale(${size}) translate(-22.5 -22.5)">${body}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">${defs}${body}</svg>`;
}
// The same thing as a picture address, or your own picture if you gave one
export function pieceSrc(code, opts) {
  const key = opts?.set ?? settings().pieces, own = typeof key === 'object' ? key : mySet(key), pic = own?.pics?.[pieceClass(code)];
  return pic && PICTURE.test(pic) ? pic : `data:image/svg+xml,${encodeURIComponent(pieceSvg(code, opts))}`;
}

// One background image per piece, so the board only has to set a class.
const sheet = document.createElement('style');
document.head.append(sheet);
export const pieceSheet = (scope = '', set) => [...'PNBRQKpnbrqk'].map(p => `${scope}.pc.${pieceClass(p)}{background-image:url("${pieceSrc(p, set && { set })}")}`).join('\n');
export function applyPieces() { sheet.textContent = pieceSheet(); }
export const pieceClass = p => (p < 'a' ? 'w' : 'b') + p.toLowerCase();
export const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
