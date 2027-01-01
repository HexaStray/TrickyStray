// Runs the engines that were written in JavaScript and never agreed on how to talk.
// One worker per engine, named in the address: oldies.js#p4wn
const which = location.hash.slice(1), files = `../../engines/${which}.js`, quiet = () => {};
let ask;

const from = { // each one gets a position and some time, and gives back a move, such as e2e4
  garbochess() {
    importScripts(files);
    return (fen, time) => {
      ResetGame(); InitializeFromFen(fen);
      g_timeout = time;
      let best = '';
      Search(m => { best = m ? FormatMove(m) : ''; }, 99, null);
      return best;
    };
  },
  betafish() {
    self.module = { exports: {} };
    importScripts(files);
    return (fen, time) => {
      module.exports.setFEN(fen);
      module.exports.setThinkingTime(time / 1000);
      SearchController.depth = MAXDEPTH;
      SearchPosition();
      return PrMove(SearchController.best);
    };
  },
  p4wn() {
    importScripts(files);
    p4_log = quiet;
    return (fen, time) => { // no clock of its own, so look deeper while there is time left
      const began = performance.now();
      let best = '';
      for (let depth = 1; depth < 9; depth++) {
        const state = p4_fen2state(fen), [a, b] = p4_findmove(state, depth);
        if (a) best = p4_stringify_point(a) + p4_stringify_point(b) + ((state.board[a] & 14) === P4_PAWN && (b > 90 || b < 30) ? 'q' : '');
        if ((performance.now() - began) * 5 > time) break;
      }
      return best;
    };
  },
  'js-chess-engine'() {
    self.module = { exports: {} }; self.exports = module.exports;
    importScripts(files);
    return fen => { const [[a, b]] = Object.entries(module.exports.aiMove(fen, 2)); return (a + b).toLowerCase(); };
  },
  shallowpink() {
    importScripts(files);
    return (fen, time) => { // answers in chess notation, such as Nf3
      const began = performance.now();
      let best = '';
      for (let depth = 1; depth < 6; depth++) {
        best = new ShallowPink(fen).suggestMove(depth);
        if ((performance.now() - began) * 12 > time) break;
      }
      return best;
    };
  }
};
function answer({ data }) {
  try {
    if (!ask) { ask = from[which](); onmessage = answer; } // some of them take over onmessage
    postMessage({ id: data.id, best: ask(data.fen, data.time) });
  } catch (e) { postMessage({ id: data.id, error: e.message || String(e) }); }
}
onmessage = answer;
