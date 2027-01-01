// Talks to the engines on the Play page that aren't Stockfish 19. Only one is open at a time.
import { Engine } from './engine.js';

let open = null, jobs = 0;

class Simple { // answers one question at a time with one move
  constructor(url, opts) {
    this.waiting = new Map();
    this.worker = new Worker(url, opts);
    this.worker.onmessage = ({ data }) => { const w = this.waiting.get(data.id); this.waiting.delete(data.id); if (data.error) w?.fail(new Error(data.error)); else w?.done(data.best); };
    this.worker.onerror = () => { for (const w of this.waiting.values()) w.fail(new Error('It did not start')); this.waiting.clear(); };
  }
  ask(question) { return new Promise((done, fail) => { const id = ++jobs; this.waiting.set(id, { done, fail }); this.worker.postMessage({ id, ...question }); }); }
  quit() { this.worker.terminate(); }
}
function start(bot) {
  if (bot.run === 'uci') return new Engine(bot.file, bot.name, bot.variants);
  if (bot.run === 'wasm') return new Simple(new URL('../workers/wasm.js', import.meta.url), { type: 'module' });
  return new Simple(new URL(`../workers/oldies.js#${bot.id}`, import.meta.url));
}

// The engine's move as e2e4, or null if it had nothing legal to say
export async function askEngine(bot, game, { time, depth = 0, signal }) {
  if (open?.id !== bot.id) { open?.engine.quit(); open = { id: bot.id, engine: start(bot), game: null }; }
  const { engine } = open, pos = game.pos, moves = game.ucis(), fresh = open.game !== game;
  open.game = game;
  const close = () => { if (open?.engine === engine) { engine.quit(); open = null; } };
  const legal = t => { const m = t && (pos.fromUci(t) || pos.fromUci(t + 'q') || (bot.id === 'shallowpink' && pos.fromSan(t))); return m ? pos.uci(m) : null; };
  if (bot.run === 'uci') return legal((await engine.search(game.startFen, { moves, time, depth, variant: pos.variant, signal }))?.best);
  let late;
  const gaveUp = new Promise((done, fail) => { // these can't be interrupted, so stopping means closing them
    signal?.addEventListener('abort', () => { close(); done(null); }, { once: true });
    late = setTimeout(() => { close(); fail(new Error('It took too long')); }, 60_000);
  });
  try { return legal(await Promise.race([gaveUp, engine.ask({ engine: bot.id, start: game.startFen, moves, fen: pos.fen(), time: Math.round(time), elo: bot.elo || 0, depth, chess960: pos.variant === 'chess960', fresh })])); }
  catch (e) { close(); throw e; }
  finally { clearTimeout(late); }
}
