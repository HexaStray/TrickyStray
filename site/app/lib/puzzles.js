// Loading, picking and scoring puzzles. Data: Lichess puzzle database (CC0).
import { rate } from '../core/glicko.js';
import { Position } from '../core/chess.js';
import { loadJson, sample, seeded, today } from './dom.js';
import { store } from './store.js';
import { TIERS, tierOf } from './tiers.js';

let themeNames;
export async function tier(id) {
  themeNames ??= await loadJson('app/data/puzzles/themes.json');
  const rows = await loadJson(`app/data/puzzles/${id}.json`);
  return rows.map(([pid, fen, moves, r, t]) => ({ id: pid, fen, moves: moves.split(' '), r, themes: t.map(i => themeNames[i]) }));
}
// The first move is the opponent's; you answer it.
export function setup(p) {
  const before = new Position(p.fen), first = before.fromUci(p.moves[0]);
  return { before, first, pos: before.play(first), line: p.moves.slice(1) };
}
const SEEN = 3000;
export async function pickNear(r, { skip = [], spread = 90 } = {}) {
  const seen = new Set([...store.get('puzzles').seen, ...skip]), t = tierOf(r);
  const files = [t, TIERS[t.n + (r - t.from < 90 ? -1 : 1)]].filter(Boolean);
  const all = (await Promise.all(files.map(f => tier(f.id)))).flat();
  for (const s of [spread, spread * 2, 400, 5000]) {
    const near = all.filter(p => Math.abs(p.r - r) <= s && !seen.has(p.id));
    if (near.length) return sample(near);
  }
  return sample(all); // you have genuinely seen them all
}
export async function pickTheme(theme, r) {
  const seen = new Set(store.get('puzzles').seen), order = TIERS.slice().sort((a, b) => Math.abs(a.from - r) - Math.abs(b.from - r));
  let spare = null;
  for (const t of order) {
    const hits = (await tier(t.id)).filter(p => p.themes.includes(theme));
    const fresh = hits.filter(p => !seen.has(p.id));
    if (fresh.length) return sample(fresh);
    if (hits.length) spare ??= sample(hits);
  }
  return spare;
}
export async function daily(date = today()) { // same one for everybody
  const rnd = seeded('puzzle' + date), t = ['bronze', 'iron', 'silver', 'silver', 'gold'][Math.floor(rnd() * 5)];
  const rows = await tier(t);
  return rows[Math.floor(rnd() * rows.length)];
}
export async function byId(id) {
  for (const t of TIERS) { const p = (await tier(t.id)).find(x => x.id === id); if (p) return p; }
  return null;
}
// First answer counts. Returns the rating change, or null for unrated.
export function record(p, ok, { rated = true, clean = true } = {}) {
  const s = store.get('puzzles'), themes = { ...s.themes };
  for (const t of p.themes) { const [a, b] = themes[t] || [0, 0]; themes[t] = [a + (ok ? 1 : 0), b + 1]; }
  const patch = {
    themes, seen: [...s.seen.filter(x => x !== p.id), p.id].slice(-SEEN), solved: s.solved + (ok ? 1 : 0), failed: s.failed + (ok ? 0 : 1),
    streak: ok ? s.streak + 1 : 0, best: Math.max(s.best, ok ? s.streak + 1 : 0),
    misses: ok ? s.misses.filter(x => x !== p.id) : [...s.misses.filter(x => x !== p.id), p.id].slice(-200)
  };
  let diff = null;
  if (rated && (clean || !ok)) {
    const n = rate(s, { r: p.r, rd: 70 }, ok ? 1 : 0);
    n.r = Math.max(400, n.r);
    diff = Math.round(n.r) - Math.round(s.r);
    Object.assign(patch, n, { history: [...s.history, Math.round(n.r)].slice(-200) });
  }
  store.set('puzzles', patch);
  return diff;
}
