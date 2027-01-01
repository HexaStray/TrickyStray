import { Position } from '../core/chess.js';

const MATE = 100000;
export const isMate = cp => Math.abs(cp) > 90000;
export const mateIn = cp => Math.sign(cp) * (MATE - Math.abs(cp));
// Chance of winning from a score, the formula Lichess publishes
export const winPct = cp => (isMate(cp) ? (cp > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1));
export const showScore = (cp, short) => {
  if (isMate(cp)) return (cp > 0 ? '' : '-') + 'M' + Math.abs(mateIn(cp));
  const p = cp / 100;
  return (p > 0 ? '+' : '') + (Math.abs(p) >= 10 && short ? Math.round(p) : p.toFixed(short ? 1 : 2));
};
export const KNOWS = ['standard', 'chess960', 'nocastle', 'gambit', 'fog']; // variants Stockfish can play

// One engine in a worker, Stockfish 19 unless told otherwise. Searches run one after
// another; scores are always from White's side, in centipawns.
export class Engine {
  constructor(file = 'stockfish-19-lite-single.js', name = 'Stockfish', variants = false) { Object.assign(this, { file, name, variants, queue: Promise.resolve(), opts: {} }); }
  async start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((done, fail) => {
      const w = this.worker = new Worker(new URL(`../../engines/${this.file}`, import.meta.url));
      const timer = setTimeout(() => fail(new Error(`${this.name} did not start`)), 25000);
      w.onerror = () => { clearTimeout(timer); fail(new Error(`${this.name} could not load`)); };
      w.onmessage = e => {
        const t = String(e.data).trim();
        if (t.endsWith('uciok')) { w.postMessage('ucinewgame'); w.postMessage('isready'); }
        else if (t.endsWith('readyok')) { clearTimeout(timer); done(w); }
      };
      w.postMessage('uci');
    });
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  }
  option(name, value) {
    if (this.opts[name] === String(value)) return;
    this.opts[name] = String(value);
    this.worker.postMessage(`setoption name ${name} value ${value}`);
  }
  // Returns { lines: [{ cp, pv }], best }. Pass an AbortSignal to stop early.
  search(fen, { depth, time, multi = 1, variant = 'standard', elo = 0, moves, onInfo, signal } = {}) {
    const run = this.queue.then(async () => {
      if (signal?.aborted) return null;
      const w = await this.start();
      if (signal?.aborted) return null;
      const sign = (fen.split(' ')[1] === 'w') === !((moves?.length || 0) % 2) ? 1 : -1;
      this.option('UCI_Chess960', variant === 'chess960');
      if (this.variants) this.option('UCI_Variant', { koth: 'kingofthehill', threecheck: '3check', horde: 'horde' }[variant] || 'chess');
      this.option('MultiPV', multi);
      this.option('UCI_LimitStrength', elo > 0);
      if (elo) this.option('UCI_Elo', elo);
      return new Promise(done => {
        let lines = [], at = 0;
        const stop = () => w.postMessage('stop');
        signal?.addEventListener('abort', stop, { once: true });
        w.onmessage = e => {
          const t = String(e.data);
          if (t.startsWith('info') && t.includes(' pv ') && !t.includes('bound')) {
            const n = Number(/ multipv (\d+)/.exec(t)?.[1] || 1) - 1, s = / score (cp|mate) (-?\d+)/.exec(t);
            if (!s) return;
            const v = Number(s[2]);
            const cp = s[1] === 'cp' ? v : (v > 0 ? MATE - v : -MATE - v);
            at = Number(/ depth (\d+)/.exec(t)?.[1] || at);
            lines[n] = { cp: cp * sign, pv: t.split(' pv ')[1].trim().split(' ').filter(x => /^[a-h][1-8]/.test(x)) };
            if (n === multi - 1 || n === lines.length - 1) onInfo?.({ lines: lines.filter(Boolean), depth: at });
          } else if (t.startsWith('bestmove')) {
            signal?.removeEventListener('abort', stop);
            done({ lines: lines.filter(Boolean), best: t.split(' ')[1], depth: at });
          }
        };
        w.postMessage(`position fen ${fen}${moves?.length ? ` moves ${moves.join(' ')}` : ''}`);
        w.postMessage('go' + (depth ? ` depth ${depth}` : '') + (time ? ` movetime ${time}` : ''));
      });
    });
    this.queue = run.catch(() => {});
    return run;
  }
  quit() { this.worker?.terminate(); this.ready = null; this.opts = {}; }
}
export const analyst = new Engine();   // reviews, hints, analysis board
export const player = new Engine();    // bots

// The small built-in engine, for variants Stockfish doesn't know
let mini, jobs = new Map(), next = 0;
export function miniSearch(pos, { depth = 3, time = 700 } = {}) {
  if (!mini) {
    mini = new Worker(new URL('../workers/mini.js', import.meta.url), { type: 'module' });
    mini.onmessage = e => { jobs.get(e.data.id)?.(e.data); jobs.delete(e.data.id); };
  }
  return new Promise(done => {
    const id = ++next;
    jobs.set(id, done);
    mini.postMessage({ id, fen: pos.fen(), variant: pos.variant, depth, time });
  });
}
export async function think(pos, opts = {}) { // best line for any variant
  if (KNOWS.includes(pos.variant)) return analyst.search(pos.fen(), { ...opts, variant: pos.variant });
  const r = await miniSearch(pos, { depth: 4, time: opts.time || 900 });
  return { lines: r.lines, best: r.lines[0]?.pv[0], depth: r.depth };
}
export const pvToSan = (fen, pv, variant = 'standard', max = 8) => {
  let pos = new Position(fen, variant);
  const out = [];
  for (const u of pv.slice(0, max)) {
    const m = pos.fromUci(u);
    if (!m) break;
    out.push((pos.turn === 'w' ? `${pos.full}. ` : out.length ? '' : `${pos.full}... `) + pos.san(m));
    pos = pos.play(m);
  }
  return out.join(' ');
};
