// Everything the site remembers. Saved in this browser, and copied to your
// account when you are signed in (see net.js).
const KEY = 'trickystray-2';

const defaults = {
  settings: {
    theme: 'night', text: 100, motion: true, board: 'plum', pieces: 'classic', shape: 'classic', coords: 'inside', anim: 180,
    legal: true, last: true, input: 'both', premove: 'many', autoQueen: false, confirm: false, evalBar: false,
    lowTime: 10, sound: true, volume: 70, soundMoves: true, soundClock: true, soundEnd: true, haptics: true,
    coach: 'biscuit', talk: 'normal', voice: false, takebacks: true, depth: 'normal', autoReview: false, bestArrow: true,
    menu: null, bar: 'top', patrol: true, keyboard: false, announce: false, bigTargets: false, labels: false, quickChat: true
  },
  setup: { mode: 'bot', bot: 'marbles', variant: 'standard', tc: '600+0', color: 'random', rated: true },
  botrating: { r: 1000, rd: 110, vol: 0.06, games: 0, history: [1000], beaten: [] },
  puzzles: { r: 800, rd: 120, vol: 0.06, solved: 0, failed: 0, streak: 0, best: 0, history: [800], seen: [], misses: [], themes: {}, daily: {}, rush: 0, survival: 0 },
  library: { games: [] },
  progress: { xp: 0, days: {}, quests: {}, got: {}, lessons: {}, drills: {}, gym: {}, gauntlet: 0, cups: 0, weeklies: {} },
  repertoire: { lines: [] },
  studies: { list: [] },
  workshop: { themes: [], boards: [], pieces: [] },
  cup: {},
  meta: { welcomed: false, at: {} }
};

// Guests get a clean slate that is never written down. It lasts as long as the tab.
const GUEST = 'trickystray-guest';
let guest = false;
try { guest = sessionStorage.getItem(GUEST) === '1'; } catch { /* storage blocked */ }
export const isGuest = () => guest;

const state = Object.fromEntries(Object.keys(defaults).map(k => [k, {}]));
function load() {
  let data = {};
  if (!guest) try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode or corrupt save: start fresh */ }
  for (const k of Object.keys(defaults)) {
    for (const x of Object.keys(state[k])) delete state[k][x];
    Object.assign(state[k], structuredClone(defaults[k]), data[k]);
  }
  for (const k of ['botrating', 'puzzles']) for (const x of ['r', 'rd', 'vol']) if (!Number.isFinite(state[k][x])) state[k][x] = defaults[k][x];
}
load();

// Carry over what people had in the old version of the site.
if (!guest) {
  try {
    const old = !localStorage.getItem(KEY) && JSON.parse(localStorage.getItem('trickystray-save-v1'));
    if (Number.isFinite(old?.botElo)) Object.assign(state.botrating, { r: old.botElo, history: [old.botElo] });
  } catch { /* nothing worth keeping */ }
}

const listeners = new Map();
let timer = null;
function write() {
  clearTimeout(timer);
  timer = null;
  if (guest) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { // storage full: drop the oldest reviews first, games stay
    for (const g of state.library.games.slice(40)) delete g.review;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* give up quietly */ }
  }
}
addEventListener('pagehide', () => { if (timer) write(); });

export const SYNCED = ['settings', 'botrating', 'puzzles', 'library', 'progress', 'repertoire', 'studies', 'workshop'];
export const store = {
  get: key => state[key],
  set(key, patch, { quiet = false } = {}) {
    Object.assign(state[key], patch);
    if (!quiet) state.meta.at[key] = Date.now();
    timer ??= setTimeout(write, 250);
    for (const fn of listeners.get(key) || []) fn(state[key]);
    if (!quiet) for (const fn of listeners.get('*') || []) fn(key);
  },
  on(key, fn) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return () => listeners.get(key).delete(fn);
  },
  changedAt: key => state.meta.at[key] || 0,
  export: () => JSON.stringify(state, null, 1),
  import(text) {
    const d = JSON.parse(text);
    if (!d || typeof d !== 'object' || !d.settings || !d.library) throw new Error('That is not a TrickyStray backup.');
    for (const k of Object.keys(defaults)) if (d[k]) this.set(k, d[k]);
  },
  reset() {
    for (const k of Object.keys(defaults)) { for (const x of Object.keys(state[k])) delete state[k][x]; Object.assign(state[k], structuredClone(defaults[k])); }
    write();
    this.tellAll();
  },
  tellAll() { for (const k of Object.keys(defaults)) for (const fn of listeners.get(k) || []) fn(state[k]); },
  setGuest(on) {
    if (on === guest) return;
    if (on) write();
    guest = on;
    try { if (on) sessionStorage.setItem(GUEST, '1'); else sessionStorage.removeItem(GUEST); } catch { /* lasts until the page reloads */ }
    clearTimeout(timer);
    timer = null;
    load();
    this.tellAll();
  },
  // Two people can share a browser, so what is saved here belongs to one account at a
  // time. isFor() says whether it was this one's already, and claim() makes it so.
  isFor(id) {
    const was = state.meta.owner;
    if (was && was !== id) this.clear();
    return was === id;
  },
  claim(id) { state.meta.owner = id; write(); },
  clear() { // everything but how the site looks and plays
    const keep = structuredClone({ settings: state.settings, setup: state.setup });
    try { localStorage.removeItem('trickystray-current'); } catch { /* fine */ }
    this.reset();
    Object.assign(state.settings, keep.settings);
    Object.assign(state.setup, keep.setup);
    write();
    this.tellAll();
  }
};
export const settings = () => state.settings;

export function saveGame(g) {
  const games = state.library.games;
  const i = games.findIndex(x => x.id === g.id);
  if (i >= 0) games[i] = { ...games[i], ...g };
  else games.unshift(g);
  games.sort((a, b) => b.at - a.at);
  store.set('library', { games: games.slice(0, 400) });
}
export const findGame = id => state.library.games.find(g => g.id === id);
