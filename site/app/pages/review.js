import { Game, VARIANTS } from '../core/chess.js';
import { RANK, RANKS, SLIPS } from '../data/ranks.js';
import { Board, thumb } from '../lib/board.js';
import { coach, coachBox, comment, line } from '../lib/coach.js';
import { ago, download, copy, fill, h, lineChart, plural, shuffle, toast } from '../lib/dom.js';
import { KNOWS, pvToSan, showScore, think, winPct } from '../lib/engine.js';
import { whyGood } from '../lib/explain.js';
import { engineLocked } from '../lib/net.js';
import { boardKeys, evalBar, head, makeTrail, moveList, resultIcon, showKeys, stepButtons } from '../lib/parts.js';
import { award, checkAchievements } from '../lib/progress.js';
import { keyMoments, reviewGame } from '../lib/review.js';
import { moveSound, play } from '../lib/sound.js';
import { findGame, saveGame, settings, store } from '../lib/store.js';
import { importDialog } from '../lib/imports.js';

const gameOf = g => Game.fromUcis(g.ucis, g.fen, g.variant);
export const locked = root => engineLocked() && (fill(root, h('div.empty', h('h2', 'You have a live game going'), h('p', 'The engine is switched off until it ends, so nobody gets a free helper.'), h('a.btn.go', { href: '#/play' }, 'Back to Play'))), true);

export default function review(root, [id, mode, extra]) {
  if (!id) return hub(root);
  if (locked(root)) return;
  if (id === 'practice') return practice(root);
  const g = findGame(id);
  if (!g) { fill(root, h('div.empty', h('h2', 'That game is not saved here'), h('p', 'It may have been played on another device.'), h('a.btn', { href: '#/review' }, 'Your games'))); return; }
  return mode === 'full' ? full(root, g, extra) : summary(root, g);
}

// ---- list of games
function hub(root) {
  const games = store.get('library').games, done = games.filter(g => g.review && g.me !== 'both');
  const slips = done.flatMap(g => g.review.moves.filter((m, i) => SLIPS.slice(1).includes(m.rank) && mine(g, i)));
  const list = h('div.list');
  let shown = 20;
  const draw = () => fill(list, games.slice(0, shown).map(row), games.length > shown && h('button.btn', { onclick: () => { shown += 30; draw(); } }, 'Show more'));
  draw();
  fill(root, head('Review', 'Go over your games with your coach and find the moves that decided them.', h('button.btn', { onclick: () => importDialog() }, 'Bring in games')),
    games.length ? h('div.split.wide', h('section', list), h('aside.stack.l',
      h('section.stack.s', h('h2', 'Your accuracy'), done.length ? [h('p', h('span.num', { style: { 'font-size': '2.6rem' } }, `${(done.slice(0, 10).reduce((n, g) => n + g.review[g.me].acc, 0) / Math.min(10, done.length)).toFixed(1)}%`), h('span.soft', ` over your last ${plural(Math.min(10, done.length), 'reviewed game')}`)), done.length > 2 && accChart(done)] : h('p.soft', 'Review a game to start tracking it.')),
      h('section.stack.s', h('h2', 'Fix your mistakes'), h('p.soft', slips.length ? `${plural(slips.length, 'position')} from your own games where you slipped. Find the better move.` : 'Once you have reviewed a few games, the positions you got wrong turn into puzzles here.'), slips.length > 0 && h('a.btn.go', { href: '#/review/practice' }, 'Practise them'))))
      : h('div.empty', h('img.face.huge', { src: coach().art, alt: '' }), h('h2', 'No games yet'), h('p', 'Play one here, or bring some over from Chess.com, Lichess or a PGN file.'), h('div.row', h('a.btn.go', { href: '#/play' }, 'Play'), h('button.btn', { onclick: () => importDialog() }, 'Bring in games'))));
}
const accChart = done => lineChart(done.slice(0, 30).reverse().map(g => g.review[g.me].acc), { label: 'Accuracy over your recent games' });
const mine = (g, i) => gameTurn(g, i) === g.me;
const gameTurn = (g, i) => ((g.fen?.split(' ')[1] || 'w') === 'w') === (i % 2 === 0) ? 'w' : 'b';
export function row(g) {
  const won = g.result === g.me, both = g.me === 'both';
  return h('a.item', { href: `#/review/${g.id}` },
    h('img', { src: resultIcon(both ? !!g.result : won, !g.result, g.reason || ''), width: 34, height: 34, alt: both ? '' : won ? 'Won' : g.result ? 'Lost' : 'Drew' }),
    h('span.grow', h('b', both ? `${g.white} and ${g.black}` : g.me === 'b' ? g.white : g.black), g.foeRating && h('span.soft', ` ${g.foeRating}`), h('div.small.soft', [g.opening || (g.variant === 'standard' ? plural(Math.ceil(g.ucis.length / 2), 'move') : RULES[g.variant] || g.variant), ago(g.at)].join(', '))),
    g.review && !both ? h('b.num', `${g.review[g.me].acc}%`) : h('span.btn.s', 'Review'));
}
const RULES = Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, v.name]));

// ---- summary
function verdict(g, r, game) {
  const me = g.me === 'b' ? 'b' : 'w', acc = r[me].acc, c = r[me].counts, won = g.result === g.me;
  const slips = r.moves.map((m, i) => ({ ...m, i })).filter(m => gameTurn(g, m.i) === me && SLIPS.includes(m.rank)).sort((a, b) => b.loss - a.loss);
  const out = [g.me === 'both' ? 'Good game, both of you.' : line(won ? 'win' : g.result ? 'lose' : 'draw')];
  if (acc !== null) out.push(acc >= 90 ? 'You barely put a paw wrong.' : acc >= 78 ? 'Mostly good moves, with a few loose ones.' : acc >= 62 ? 'Some good ideas, but they gave you chances and you gave some back.' : 'A wild one. Plenty to learn from.');
  if (slips[0]) out.push(`The one to look at is ${Math.floor(slips[0].i / 2) + 1}${gameTurn(g, slips[0].i) === 'w' ? '.' : '...'} ${game.sans[slips[0].i]}.`);
  const shiny = (c.brilliant || 0) + (c.miracle || 0);
  if (shiny) out.push(`And ${plural(shiny, 'move')} I want framed.`);
  return out.join(' ');
}
function summary(root, g) {
  const game = gameOf(g), stop = new AbortController(), talk = coachBox('Reading your game...');
  const trail = makeTrail(i => { location.hash = `#/review/${g.id}/full/${i + 1}`; }), body = h('div.stack.l'), bar = h('i', { style: { width: '0%' } });
  const level = g.me === 'both' ? 'quick' : settings().depth;
  const title = `${g.white} against ${g.black}`;
  fill(root, head(title, [g.opening, g.result ? `${g.result === 'w' ? g.white : g.black} won by ${g.reason}` : `Draw by ${g.reason}`, `Played ${ago(g.at)}`].filter(Boolean).join('. ') + '.',
    h('div.row', h('button.btn', { onclick: () => copy(pgnOf(g, game)) }, 'Copy PGN'), h('button.btn', { onclick: () => download('trickystray-game.pgn', pgnOf(g, game), 'application/x-chess-pgn') }, 'Download'))),
  h('div.stack.l', talk.el, trail.el, body));

  const finished = r => {
    const jump = rank => { location.hash = `#/review/${g.id}/full/${rank}`; };
    const face = c => h('div', h('b', c === 'w' ? g.white : g.black), h('div.num', r[c].acc === null ? '-' : `${r[c].acc}%`), h('div.soft.small', 'accuracy'));
    const phases = [['open', 'Opening'], ['mid', 'Middlegame'], ['end', 'Endgame']], who = g.me === 'b' ? 'b' : 'w';
    trail.draw(game, r.moves, -1);
    fill(body, h('div.split.wide',
      h('div.stack.l',
        h('section.panel', h('div.score', face('w'), h('a.btn.go.big', { href: `#/review/${g.id}/full` }, 'Full review'), face('b'))),
        h('section', h('h2', 'Moments that mattered'), keyMoments(r).length ? keyMoments(r).map(m => {
          const pos = game.positions[m.i];
          return h('a.moment', { href: `#/review/${g.id}/full/${m.i + 1}`, style: { color: 'inherit', 'text-decoration': 'none' } }, thumb(game.positions[m.i + 1].fen(), { flipped: g.me === 'b', last: pos.uci(game.moves[m.i]), variant: g.variant }),
            h('div.stack.s', h('h3', h('img', { src: RANK[m.rank].art, alt: '' }), `${pos.full}${pos.turn === 'w' ? '.' : '...'} ${game.sans[m.i]}`, h('span.soft', RANK[m.rank].name)), h('p.soft', m.why)));
        }) : h('p.soft', 'A quiet game. Nothing swung it much.'))),
      h('aside.stack.l',
        h('section', h('h2', 'Every move'), h('p.soft.small', 'Press a row to go through those moves one by one.'),
          h('div.ranks-table', RANKS.map(x => h('button', { disabled: !(r.w.counts[x.id] || r.b.counts[x.id]), onclick: () => jump(x.id) }, h('b.num', r.w.counts[x.id] || 0), h('span.what', h('img', { src: x.art, alt: '' }), x.name), h('b.num', r.b.counts[x.id] || 0), h('span.soft', '›'))))),
        h('section.stack.s', h('h2', who === 'w' ? 'White by phase' : 'Black by phase'), phases.map(([k, n]) => h('div', h('div.row.apart', h('span', n), h('b.num', r.phases[who][k] === null ? 'not reached' : `${r.phases[who][k]}%`)), h('div.bar', h('i', { style: { width: `${r.phases[who][k] || 0}%` } }))))),
        slipCount(g, r) > 0 && h('a.btn.wide', { href: '#/review/practice' }, 'Practise my mistakes'))));
    talk.say(verdict(g, r, game));
  };
  if (g.review) finished(g.review);
  else {
    trail.draw(game, null, -1);
    fill(body, h('div.stack.s', h('div.bar', bar), h('p.soft.small', KNOWS.includes(g.variant) ? 'Stockfish is checking every move.' : 'The built-in engine is checking every move.')));
    reviewGame(game, { signal: stop.signal, level, onProgress: (i, n, moves) => { bar.style.width = `${i / Math.max(1, n) * 100}%`; if (i % 2 === 0) trail.draw(game, [...moves], -1); } })
      .then(r => { if (!r) return; for (const m of r.moves) m.line = m.line.slice(0, 6); saveGame({ id: g.id, review: r, at: g.at }); award({ type: 'review' }); checkAchievements(); finished(r); })
      .catch(e => fill(body, h('div.ask', h('p', `The review stopped. ${e.message}.`), h('button.btn', { onclick: () => summary(root, g) }, 'Try again'))));
  }
  const resize = () => trail.draw(game, g.review?.moves || findGame(g.id)?.review?.moves, -1);
  addEventListener('resize', resize);
  return () => { stop.abort(); talk.off(); removeEventListener('resize', resize); };
}
const slipCount = (g, r) => r.moves.filter((m, i) => mine(g, i) && SLIPS.slice(1).includes(m.rank)).length;
export const pgnOf = (g, game = gameOf(g)) => game.pgn({ White: g.white, Black: g.black, Date: new Date(g.at).toISOString().slice(0, 10).replace(/-/g, '.'), Result: g.result === 'w' ? '1-0' : g.result === 'b' ? '0-1' : '1/2-1/2', Termination: g.reason || '' });

// ---- move by move
function full(root, g, extra) {
  if (!g.review) { location.replace(`#/review/${g.id}`); return; }
  const game = gameOf(g), r = g.review, board = new Board({ flipped: g.me === 'b', onMove: m => trying(m) });
  const trail = makeTrail(i => go(i + 1)), list = moveList(i => go(i + 1)), meter = evalBar(), talk = coachBox('');
  const card = h('div.stack.s'), tools = h('div.actions'), stop = new AbortController();
  let filter = RANK[extra] ? extra : null, at = filter ? r.moves.findIndex(m => m.rank === filter) + 1 : Number(extra) || 0, retry = null, side = null;
  const back = h('a', { href: `#/review/${g.id}` }, 'Summary');
  const filters = h('div.chips');
  fill(root, h('div.table.tall', h('section.board-col', h('div.row.apart', back, h('span.soft', `${g.white} against ${g.black}`)), h('div.board-row.with-eval', meter.el, h('div.board-box', board.el)), trail.el), h('aside.side', talk.el, card, tools, list.el, stepButtons(step), filters)));

  const matching = () => r.moves.map((m, i) => i + 1).filter(i => r.moves[i - 1].rank === filter);
  function step(d) {
    if (filter && Math.abs(d) === 1) { const l = matching(), next = d > 0 ? l.find(i => i > at) : l.findLast(i => i < at); if (next) return go(next); toast(`No more ${RANK[filter].name.toLowerCase()} moves that way`); return; }
    go(Math.max(0, Math.min(game.ply, at + d)));
  }
  function go(i, quiet) {
    retry = null; side = null;
    const forward = i === at + 1;
    at = i;
    const m = game.moves[i - 1], j = r.moves[i - 1], pos = game.positions[i];
    board.set(pos, { last: m || null, side: null });
    if (m && forward && !quiet) moveSound(m, pos.inCheck());
    board.setBadge(m ? m.to : null, j?.rank);
    meter.set(j ? j.cp : r.start, board.flipped);
    const before = game.positions[i - 1], best = j?.best && before.fromUci(j.best);
    const off = best && !(best.from === m.from && best.to === m.to);
    board.setArrows(off && settings().bestArrow ? [{ from: best.from, to: best.to, kind: 'best' }] : []);
    trail.draw(game, r.moves, i - 1); list.draw(game, r.moves, i - 1);
    if (!m) { talk.say('This is where it started. Step forward and we will go through it.'); fill(card); fill(tools); return; }
    const num = `${before.full}${before.turn === 'w' ? '.' : '...'} ${game.sans[i - 1]}`;
    talk.say(comment(j.rank, j.why), { aloud: !quiet });
    fill(card, h('div.row.apart', h('h3.row', h('img', { src: RANK[j.rank].art, width: 26, height: 26, alt: '' }), `${num}, ${RANK[j.rank].name.toLowerCase()}`), h('b.num', showScore(j.cp))),
      j.line.length > 1 && h('p.small.soft', off ? 'Better was ' : 'The engine expected ', h('b', pvToSan(before.fen(), j.line, g.variant, 6))));
    const slip = SLIPS.includes(j.rank) || j.rank === 'okay';
    fill(tools, slip && h('button.btn.go', { onclick: () => startRetry(i) }, 'Try it again'), off && h('button.btn', { onclick: () => showLine(i) }, 'Show the line'),
      h('button.btn', { onclick: () => why(i) }, 'What now?'), h('a.btn', { href: `#/analysis/fen/${encodeURIComponent(pos.fen())}/${g.variant}` }, 'Analyse'));
  }
  async function showLine(i) {
    let pos = game.positions[i - 1];
    const token = side = {};
    board.setBadge(null); board.setArrows([]);
    board.set(pos, { last: null });
    for (const u of r.moves[i - 1].line) {
      await new Promise(f => setTimeout(f, 750));
      if (side !== token || stop.signal.aborted) return;
      const m = pos.fromUci(u);
      if (!m) break;
      pos = pos.play(m);
      board.set(pos, { last: m }); moveSound(m, pos.inCheck());
    }
  }
  async function why(i) { // what the side to move should do here
    const pos = game.positions[i];
    if (pos.outcome()) return talk.say('The game is over here. Nothing left to find.');
    talk.say('Let me look.', { aloud: false });
    const a = await think(pos, { depth: 15, time: 800, signal: stop.signal }).catch(() => null), m = a && pos.fromUci(a.lines[0]?.pv[0]);
    if (!m || at !== i || stop.signal.aborted) return;
    board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]);
    talk.say(`${pos.turn === 'w' ? 'White' : 'Black'} should play ${pos.san(m)}. ${whyGood(pos, m)}`);
  }
  function startRetry(i) {
    retry = i; side = null;
    board.setBadge(null); board.setArrows([]);
    board.set(game.positions[i - 1], { last: game.moves[i - 2] || null, side: game.positions[i - 1].turn });
    talk.say(`${line('hint')} ${game.sans[i - 1]} was not it. What would you play instead?`);
    fill(card); fill(tools, h('button.btn', { onclick: () => { const b = game.positions[i - 1].fromUci(r.moves[i - 1].best); board.setGlow([b.from]); } }, 'Hint'), h('button.btn', { onclick: () => { board.setGlow([]); go(i, true); } }, 'Give up'));
  }
  async function trying(m) {
    const i = retry, pos = game.positions[i - 1];
    board.setGlow([]);
    const v = await grade(pos, m, r.moves[i - 1], stop.signal, g.variant);
    if (retry !== i || !v) return;
    if (v.ok) {
      board.set(pos.play(m), { last: m, side: null }); board.setBadge(m.to, 'best'); play('right');
      talk.say(`${line('right')} ${whyGood(pos, m)}`); award({ type: 'retry' });
      fill(tools, h('button.btn.go', { onclick: () => go(i, true) }, 'Carry on'));
    } else { play('wrong'); board.set(pos, { side: pos.turn, last: game.moves[i - 2] || null }); talk.say(line('wrong')); }
  }
  const drawFilters = () => {
    const have = RANKS.filter(x => r.moves.some(m => m.rank === x.id));
    fill(filters, h('button.chip' + (filter ? '' : '.on'), { onclick: () => { filter = null; drawFilters(); } }, 'All moves'), have.map(x => h('button.chip' + (filter === x.id ? '.on' : ''), { onclick: () => { filter = x.id; drawFilters(); go(matching()[0]); } }, x.name)));
  };
  drawFilters();
  go(Math.min(at, game.ply), true);
  const keys = boardKeys({ ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: () => go(0), ArrowDown: () => go(game.ply), f: () => { board.flip(); go(at, true); }, x: () => board.clearMarks(), '?': showKeys });
  return () => { stop.abort(); keys(); board.destroy(); talk.off(); };
}
// Was this as good as the engine's move?
async function grade(pos, m, j, signal, variant = 'standard') {
  if (pos.uci(m) === j.best) return { ok: true };
  const a = await think(pos, { depth: 13, time: 400, signal, variant }), next = pos.play(m), end = next.outcome();
  if (end) return { ok: end.winner === pos.turn };
  const b = await think(next, { depth: 13, time: 400, signal, variant });
  if (!a || !b) return null;
  const s = pos.turn === 'w' ? 1 : -1;
  return { ok: winPct(a.lines[0].cp * s) - winPct(b.lines[0].cp * s) < 3 };
}

// ---- your own mistakes as puzzles
function practice(root) {
  const all = shuffle(store.get('library').games.filter(g => g.review && g.me !== 'both').flatMap(g => g.review.moves.map((m, i) => ({ g, m, i })).filter(x => mine(x.g, x.i) && x.m.best && SLIPS.slice(1).includes(x.m.rank))));
  if (!all.length) { fill(root, h('div.empty', h('h2', 'Nothing to fix yet'), h('p', 'Review a few games first. Your slips will collect here.'), h('a.btn.go', { href: '#/review' }, 'Your games'))); return; }
  const board = new Board({ onMove: tryIt }), talk = coachBox(), info = h('div.stack.s'), tools = h('div.actions'), stop = new AbortController();
  let n = 0, cur, pos, fixed = 0;
  fill(root, h('div.table', h('section.board-col', h('div.board-box', board.el)), h('aside.side', talk.el, info, tools)));
  function next() {
    if (n >= all.length) { talk.say('That is all of them. I am impressed.'); fill(info, h('h2', `Fixed ${fixed} of ${all.length}`)); fill(tools, h('a.btn.go', { href: '#/review' }, 'Done')); return; }
    cur = all[n++];
    const game = gameOf(cur.g);
    pos = game.positions[cur.i];
    board.flipped = pos.turn === 'b'; board.draw(); board.setArrows([]); board.setBadge(null);
    board.set(pos, { last: game.moves[cur.i - 1] || null, side: pos.turn, animate: false });
    fill(info, h('h2', `${pos.turn === 'w' ? 'White' : 'Black'} to move`), h('p.soft', `From your game against ${cur.g.me === 'b' ? cur.g.white : cur.g.black}. You played ${game.sans[cur.i]}.`), h('p.soft.small', `${n} of ${all.length}`));
    talk.say(line('hint'));
    fill(tools, h('button.btn', { onclick: () => board.setGlow([pos.fromUci(cur.m.best).from]) }, 'Hint'), h('button.btn', { onclick: () => answer(false) }, 'Show me'));
  }
  function answer(ok, m) {
    const best = m || pos.fromUci(cur.m.best);
    board.setGlow([]);
    board.set(pos.play(best), { last: best, side: null }); board.setBadge(best.to, 'best');
    talk.say(`${ok ? line('right') : ''} ${pos.san(best)}. ${whyGood(pos, best)}`.trim());
    if (ok) { fixed++; award({ type: 'retry' }); }
    fill(tools, h('button.btn.go', { onclick: next }, 'Next'));
  }
  async function tryIt(m) {
    const was = cur, v = await grade(pos, m, cur.m, stop.signal, cur.g.variant);
    if (!v || was !== cur) return;
    if (v.ok) { play('right'); answer(true, m); } else { play('wrong'); talk.say(line('wrong')); board.set(pos, { side: pos.turn, animate: false }); }
  }
  next();
  return () => { stop.abort(); board.destroy(); talk.off(); };
}
