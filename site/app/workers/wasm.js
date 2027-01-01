// Runs the engines that were written in C and C++. Ethereal, Weiss and 4ku are ordinary
// command-line programs, so each move starts one, types a few lines and reads the answer.
// HorizonXYZ was made for this and stays open between moves.
class Exit extends Error {}
const files = new Map(), text = new TextEncoder(), decode = new TextDecoder();
const file = name => {
  if (!files.has(name)) files.set(name, fetch(new URL(`../../engines/${name}.wasm`, import.meta.url)).then(async r => { if (!r.ok) throw new Error('The engine could not be downloaded'); return WebAssembly.compile(await r.arrayBuffer()); }));
  files.get(name).catch(() => files.delete(name));
  return files.get(name);
};

// The program gets a clock, a keyboard and a screen, and nothing else
async function run(module, input) {
  const typed = text.encode(input.join('\n') + '\n'), out = [];
  let at = 0, half = '', mem;
  const view = () => new DataView(mem.buffer), bytes = (p, n) => new Uint8Array(mem.buffer, p, n), put = (p, v) => view().setUint32(p, v, true), get = p => view().getUint32(p, true);
  const known = {
    args_sizes_get: (n, size) => { put(n, 1); put(size, 2); return 0; },
    args_get: (list, buf) => { put(list, buf); bytes(buf, 2).set([101, 0]); return 0; },
    environ_sizes_get: (n, size) => { put(n, 0); put(size, 0); return 0; },
    environ_get: () => 0,
    clock_time_get: (id, _, p) => { view().setBigUint64(p, BigInt(Math.round((id ? performance.now() : Date.now()) * 1e6)), true); return 0; },
    clock_res_get: (_, p) => { view().setBigUint64(p, 1000n, true); return 0; },
    random_get: (p, n) => { crypto.getRandomValues(bytes(p, n)); return 0; },
    proc_exit: code => { throw new Exit(String(code)); },
    fd_prestat_get: () => 8, fd_seek: () => 70, fd_close: () => 0, fd_fdstat_set_flags: () => 0, sched_yield: () => 0,
    fd_fdstat_get: (fd, p) => { if (fd > 2) return 8; bytes(p, 24).fill(0); bytes(p, 1)[0] = 2; view().setBigUint64(p + 8, 0xFFFFFFFFFFFFFFFFn, true); return 0; },
    fd_read: (fd, list, n, got) => {
      if (fd) return 8;
      const end = typed.indexOf(10, at) + 1 || typed.length; // one line at a time, the way a person types
      let total = 0;
      for (let i = 0; i < n && at < end; i++) { const k = Math.min(get(list + i * 8 + 4), end - at); bytes(get(list + i * 8), k).set(typed.subarray(at, at + k)); at += k; total += k; }
      put(got, total);
      return 0;
    },
    fd_write: (fd, list, n, got) => {
      let total = 0;
      for (let i = 0; i < n; i++) { const k = get(list + i * 8 + 4); if (fd === 1) half += decode.decode(bytes(get(list + i * 8), k)); total += k; }
      put(got, total);
      const lines = half.split('\n'); half = lines.pop(); out.push(...lines);
      return 0;
    }
  };
  const { exports } = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: new Proxy(known, { get: (t, k) => t[k] || (() => 52) }) });
  mem = exports.memory;
  try { exports._start(); } catch (e) { if (!(e instanceof Exit)) throw e; }
  return out.concat(half);
}

let horizon;
function openHorizon() {
  horizon ||= (async () => {
    let lines = [], mem;
    const { exports } = await WebAssembly.instantiate(await file('horizonxyz'), {
      page: { say: (p, n) => lines.push(decode.decode(new Uint8Array(mem.buffer, p, n))) },
      wasi_snapshot_preview1: { clock_time_get: (_, __, p) => { new DataView(mem.buffer).setBigUint64(p, BigInt(Math.round(performance.now() * 1e6)), true); return 0; }, fd_write: () => 0, fd_close: () => 0, fd_seek: () => 0, fd_read: () => 8, fd_fdstat_get: () => 8, fd_prestat_get: () => 8, fd_prestat_dir_name: () => 8, path_open: () => 8, fd_fdstat_set_flags: () => 0, proc_exit: () => { throw new Exit(); } }
    });
    mem = exports.memory;
    exports._initialize?.();
    exports.start();
    return list => { lines = []; for (const s of list) { new Uint8Array(mem.buffer, exports.buffer(), 16384).set(text.encode(s + '\0')); exports.command(); } return lines; };
  })();
  horizon.catch(() => { horizon = null; });
  return horizon;
}

async function think({ engine, start, moves, fen, time, elo, depth, chess960, fresh }) {
  const far = depth ? `depth ${depth} ` : '';
  const where = `position fen ${start}${moves.length ? ` moves ${moves.join(' ')}` : ''}`;
  if (engine === 'horizonxyz') {
    const tell = await openHorizon();
    return tell([...(fresh ? ['ucinewgame'] : []), `setoption name UCI_Chess960 value ${!!chess960}`, `setoption name UCI_LimitStrength value ${!!elo}`, `setoption name UCI_Elo value ${elo || 2900}`, where, `go movetime ${time}`]);
  }
  // 4ku doesn't take a move list or a fixed time, only a clock and a depth
  if (engine === '4ku') return run(await file('4ku'), ['uci', 'setoption name Hash value 16', 'isready', `position fen ${fen}`, `go ${far}wtime ${time * 3} btime ${time * 3}`, 'quit']);
  return run(await file(engine), ['uci', 'setoption name Hash value 16', `setoption name UCI_Chess960 value ${!!chess960}`, 'isready', where, `go ${far}movetime ${time}`, 'quit']);
}
onmessage = async ({ data }) => {
  try { postMessage({ id: data.id, best: (await think(data)).filter(l => l.startsWith('bestmove')).pop()?.trim().split(/\s+/)[1] }); } catch (e) { postMessage({ id: data.id, error: e.message }); }
};
