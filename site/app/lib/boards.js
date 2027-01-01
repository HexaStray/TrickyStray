// Board looks: two square colours, maybe a texture, maybe a picture underneath.
import { HEX, mix, PICTURE, readable } from './colors.js';
import { settings, store } from './store.js';

const noise = (freq, color, strength) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 ${color} 0 0 0 0 ${color} 0 0 0 0 ${color} ${strength} 0 0 0 ${-strength * 0.42}"/></filter><rect width="600" height="600" filter="url(#n)"/></svg>`)}")`;
export const TEXTURES = {
  none: ['Flat', 'none'],
  grain: ['Wood grain', `${noise('.004 .13', 0, 0.7)} center / 100% 100%`],
  marble: ['Marble', `${noise('.008 .014', 1, 0.75)} center / 100% 100%`],
  paper: ['Paper', `${noise('.5', 0, 0.55)} center / 100% 100%`],
  stripes: ['Stripes', 'repeating-linear-gradient(45deg, rgb(0 0 0 / .09) 0 .35cqi, transparent .35cqi 1.25cqi)'],
  dots: ['Dots', 'radial-gradient(rgb(0 0 0 / .15) 22%, transparent 26%) 0 0 / 3.125cqi 3.125cqi'],
  weave: ['Weave', 'repeating-linear-gradient(0deg, rgb(0 0 0 / .08) 0 .4cqi, transparent .4cqi .8cqi), repeating-linear-gradient(90deg, rgb(255 255 255 / .1) 0 .4cqi, transparent .4cqi .8cqi)'],
  shade: ['Soft shadow', 'radial-gradient(transparent 45%, rgb(0 0 0 / .28))'],
  glow: ['Spotlight', 'radial-gradient(circle at 50% 50%, rgb(255 255 255 / .3), transparent 60%)']
};
export const BOARDS = {
  plum: ['Plum', '#ece4f8', '#8765b4'], wood: ['Wood', '#f1d9b3', '#b5835a'], moss: ['Moss', '#eef0d8', '#6f9a6a'],
  sea: ['Sea', '#dcebf3', '#5d93b0'], clay: ['Clay', '#f7e2d6', '#c1705a'], slate: ['Slate', '#d5d8e0', '#6d7488'],
  walnut: ['Walnut', '#dcb483', '#8a5330', 'grain'], maple: ['Maple', '#f6e3bf', '#d09b5c', 'grain'], marble: ['Marble', '#ecedf0', '#7d8794', 'marble'],
  jade: ['Jade', '#d8efe0', '#2f8a68', 'marble'], rose: ['Rose', '#fbe6ec', '#d07a95'], lavender: ['Lavender', '#f3eefc', '#a993d6'],
  mint: ['Mint', '#e6f8ef', '#63b392'], ice: ['Ice', '#eef8ff', '#8fc0de', 'glow'], lemon: ['Lemon', '#fff6cf', '#d8ab3a'],
  coffee: ['Coffee', '#e8d8c6', '#7c5a46', 'paper'], candy: ['Candy', '#ffe3f1', '#7d8ce8', 'dots'], news: ['Newspaper', '#f2f0ea', '#a9a69d', 'stripes'],
  club: ['Club mat', '#f0ecd2', '#4f8a57', 'weave'], sunset: ['Sunset', '#ffe0b8', '#d2624a', 'shade'], dusk: ['Dusk', '#9aa5d1', '#4a4f8c', 'shade'],
  midnight: ['Midnight', '#7184a8', '#2f3d5e'], coal: ['Coal', '#8d8d93', '#48484f', 'paper'], arcade: ['Arcade', '#3a2a66', '#1d1238', 'glow']
};

const myBoard = key => (String(key).startsWith('my:') ? store.get('workshop').boards.find(b => b.id === key.slice(3)) : null);
// Everything the stylesheet needs to draw one board
export function boardVars(key = settings().board) {
  const own = typeof key === 'object' ? key : myBoard(key), b = BOARDS[key] || BOARDS.plum;
  const light = own && HEX.test(own.light) ? own.light : b[1], dark = own && HEX.test(own.dark) ? own.dark : b[2];
  const pic = own?.pic && PICTURE.test(own.pic) ? own.pic : null, last = own && HEX.test(own.last) ? own.last : '#ffc850';
  const see = pic ? Math.round(Math.max(10, Math.min(95, +own.tint || 55)) * 2.55).toString(16).padStart(2, '0') : '';
  return {
    '--light': light + see, '--dark': dark + see, '--coord-l': readable(dark, [light], 3.6), '--coord-d': readable(light, [dark], 3.6), '--plain': mix(light, dark, 0.35),
    '--tex': (TEXTURES[own ? own.tex : b[3]] || TEXTURES.none)[1], '--pic': pic ? `url("${pic}")` : 'none', '--last': last + 'ad'
  };
}
export function applyBoard() { for (const [k, v] of Object.entries(boardVars())) document.documentElement.style.setProperty(k, v); }
