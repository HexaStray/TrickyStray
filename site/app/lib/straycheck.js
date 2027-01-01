// The Stockfish half of StrayCheck. It runs in a mod's browser while they are on
// the site, because a player's own browser can't be trusted to judge them. The
// server adds move times and tab switches, and decides what becomes a report.
import { Game } from '../core/chess.js';
import { sleep } from './dom.js';
import { Engine, isMate } from './engine.js';
import { db, engineLocked, isStaff, me, must, onMe } from './net.js';
import { settings } from './store.js';

const engine = new Engine();
export const patrol = { busy: false, done: 0, listeners: new Set() };
const tell = () => patrol.listeners.forEach(f => f());
const cap = cp => Math.max(-1000, Math.min(1000, cp));

// Counts, for each side, how close the moves were to Stockfish's. Openings, forced
// moves and games that are already decided say nothing about cheating, so they are skipped.
export async function checkGame({ fen, variant, moves }, { signal, onProgress } = {}) {
  const game = Game.fromUcis(moves, fen, variant), out = {};
  for (const c of 'wb') out[c] = { n: 0, first: 0, top3: 0, loss: 0, hard: 0, found: 0 };
  const look = i => engine.search(game.positions[i].fen(), { depth: 13, time: 300, multi: 3, variant, signal });
  let here = null;
  for (let i = 12; i < game.ply; i++) {
    const pos = game.positions[i], s = out[pos.turn], sign = pos.turn === 'w' ? 1 : -1;
    here ??= await look(i);
    const over = game.positions[i + 1].outcome(), next = over ? null : await look(i + 1);
    if (signal?.aborted || !here || (!over && !next)) return null;
    onProgress?.(i, game.ply);
    const lines = here.lines, top = (lines[0]?.cp ?? 0) * sign;
    if (lines.length > 1 && !isMate(top) && Math.abs(top) < 400 && pos.moves().length > 1) {
      const at = lines.findIndex(l => l.pv[0] === moves[i]), now = over ? top : (next.lines[0]?.cp ?? 0) * sign;
      s.n++;
      if (at === 0) s.first++;
      if (at >= 0) s.top3++;
      s.loss += at === 0 ? 0 : Math.max(0, cap(top) - cap(now));
      const recapture = lines[0].pv[0].slice(2, 4) === moves[i - 1].slice(2, 4);
      if (!recapture && top - lines[1].cp * sign >= 120) { s.hard++; if (at === 0) s.found++; }
    }
    here = next;
  }
  for (const c of 'wb') out[c].loss = out[c].n ? Math.round(out[c].loss / out[c].n * 10) / 10 : 0;
  return out;
}

// Checks one waiting game. Returns false when there was nothing to do.
export async function checkNext() {
  if (patrol.busy || !isStaff() || engineLocked()) return false;
  patrol.busy = true; tell();
  const stop = new AbortController(), off = onMe(() => { if (engineLocked() || !isStaff()) stop.abort(); });
  try {
    const c = await db(), g = must(await c.rpc('straycheck_next'));
    if (!g) return false;
    const result = await checkGame(g, { signal: stop.signal });
    if (!result) return false;
    must(await c.rpc('straycheck_save', { game_id: g.id, result }));
    patrol.done++;
    return true;
  } finally { off(); patrol.busy = false; tell(); }
}
export function startPatrol() {
  const small = matchMedia('(pointer: coarse)'); // leave phone batteries alone
  (async () => {
    for (;;) {
      await sleep(20_000);
      if (small.matches || !isStaff() || !settings().patrol || document.hidden || me.liveGame || /^#\/(play\/|events\/|gym|analysis|review\/)/.test(location.hash)) continue;
      try { while (await checkNext() && !document.hidden) await sleep(1500); } catch (e) { console.warn(e); await sleep(120_000); }
      if (!patrol.busy) engine.quit();
    }
  })();
}
