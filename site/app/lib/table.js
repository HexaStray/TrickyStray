// A game being played, against a bot, a friend on this screen, or someone online.
import { Game, other } from '../core/chess.js';
import { rate } from '../core/glicko.js';
import { Board, sight } from './board.js';
import { botMove } from './bot.js';
import { coach, coachBox, comment, line } from './coach.js';
import { ask, fill, h, sample, toast } from './dom.js';
import { KNOWS, pvToSan, think } from './engine.js';
import { nameOf } from './openings.js';
import { boardKeys, evalBar, makeTrail, moveList, playerBar, resultIcon, showKeys, stepButtons, zen } from './parts.js';
import { award } from './progress.js';
import { judge } from './review.js';
import { moveSound, play } from './sound.js';
import { isGuest, saveGame, settings, store } from './store.js';

const RESUME = 'trickystray-current';
export const savedGame = () => { if (isGuest()) return null; try { return JSON.parse(localStorage.getItem(RESUME)); } catch { return null; } };
const forget = () => { if (!isGuest()) localStorage.removeItem(RESUME); };

// opts: kind 'bot' | 'local', me 'w' | 'b' | 'both', bot, fen, variant, base, inc (seconds, base 0 = no clock),
//       rated, help (coach talks during the game), title, goal, onEnd, again, moves, ms
export function startTable(root, opts) {
  const o = { base: 0, inc: 0, variant: 'standard', rated: false, ...opts };
  const stop = new AbortController();
  const game = o.moves ? Game.fromUcis(o.moves, o.fen, o.variant) : new Game(o.fen, o.variant);
  const id = o.id || crypto.randomUUID(), mine = o.me === 'both' ? 'w' : o.me, local = o.kind === 'local', bot = o.bot;
  const ms = o.ms || { w: o.base * 1000, b: o.base * 1000 };
  let over = null, view = null, tick = performance.now(), thinking = false, helped = false, pending = null, turnStart = performance.now();
  const judged = [];

  const you = { name: o.myName || 'You', art: o.myArt || coach().art, rating: o.myRating };
  const them = local ? { name: 'Black', art: 'assets/cats/soot.svg' } : { name: bot.name, art: bot.art, rating: bot.r };
  if (local) { you.name = 'White'; you.art = 'assets/cats/pip.svg'; }
  const bars = { [mine]: playerBar(you, { timed: !!o.base, mine: true }), [other(mine)]: playerBar(them, { timed: !!o.base }) };

  const board = new Board({
    flipped: mine === 'b', onMove: m => tryMove(m),
    hidden: o.variant === 'fog' ? p => (over || local ? null : sight(p, mine)) : null
  });
  const trail = makeTrail(i => look(i)), list = moveList(i => look(i)), talk = coachBox(o.goal || line('hello')), meter = evalBar();
  const opening = h('p.soft.small'), actions = h('div.actions'), notice = h('div');
  const showEval = settings().evalBar && o.help && KNOWS.includes(o.variant);
  const row = h('div.board-row' + (showEval ? '.with-eval' : ''), showEval && meter.el, h('div.board-box', board.el));
  const side = h('aside.side', talk.el, notice, opening, list.el, stepButtons(d => step(d)), actions);
  const top = h('div'), bottom = h('div');
  fill(root, h('div.table', h('section.board-col', top, row, bottom, trail.el), side));
  const seat = () => { const low = board.flipped ? 'b' : 'w'; fill(top, bars[other(low)].el); fill(bottom, bars[low].el); };
  seat();

  // In Fog of War their moves stay secret until the game is over
  const known = () => (o.variant !== 'fog' || local || over ? game : Object.assign(Object.create(game), { sans: game.sans.map((t, i) => (game.positions[i].turn === o.me ? t : '?')) }));
  function draw() {
    const at = view ?? game.ply, pos = game.positions[at], live = at === game.ply && !over;
    board.set(pos, { last: game.moves[at - 1] || null, side: live ? (local ? 'both' : o.me) : null });
    const j = judged[at - 1];
    board.setBadge(j ? game.moves[at - 1].to : null, j?.rank);
    if (live && local && o.turnBoard) { board.flip(pos.turn === 'b'); seat(); }
    trail.draw(known(), null, at - 1);
    list.draw(known(), null, at - 1);
    for (const c of 'wb') bars[c].taken(pos, c, game.positions[0]);
    clocks();
    buttons();
  }
  function look(i) { view = i + 1 >= game.ply ? null : i + 1; board.premoves.length && board.clearPremoves(); draw(); }
  function step(d) { const at = (view ?? game.ply) + d; look(Math.max(0, Math.min(game.ply, at)) - 1); }

  function clocks() {
    if (!o.base) return;
    const now = performance.now();
    if (!over && game.ply >= 1) ms[game.pos.turn] -= now - tick;
    tick = now;
    for (const c of 'wb') if (bars[c].time(ms[c], !over && game.pos.turn === c) && (local || c === o.me)) play('tick');
    if (!over) for (const c of 'wb') if (ms[c] <= 0) { ms[c] = 0; return finish(game.pos.canWin(other(c)) ? { winner: other(c), reason: 'time' } : { winner: null, reason: 'time, but no way to win' }); }
  }
  const timer = o.base ? setInterval(clocks, 100) : 0;

  async function tryMove(m) {
    if (settings().confirm && !local) {
      pending = m;
      fill(notice, h('div.ask', h('b', `Play ${game.pos.san(m)}?`), h('div.row', h('button.btn.go', { onclick: () => { fill(notice); push(m); } }, 'Play it'), h('button.btn', { onclick: () => { pending = null; fill(notice); } }, 'Cancel'))));
      return;
    }
    push(m);
  }
  function push(m) {
    if (over) return;
    pending = null;
    clocks();
    if (over) return;
    const turn = game.pos.turn, before = game.pos;
    game.push(m);
    if (o.base && game.ply > 1) ms[turn] += o.inc * 1000;
    view = null;
    board.setArrows([]); board.setGlow([]);
    moveSound(m, game.pos.inCheck());
    turnStart = performance.now();
    save();
    draw();
    nameOpening();
    const end = game.outcome() || (o.hold && game.ply >= o.hold ? { winner: null, reason: 'holding on' } : null);
    if (end) return finish(end);
    if (!local && game.pos.turn === o.me) premove();
    if (o.help && (local || turn === o.me)) judgeMove(before, m, game.ply - 1);
    go();
  }
  function premove() {
    const m = board.nextPremove();
    if (m) setTimeout(() => { if (!over && game.pos.turn === o.me) push(m); }, 60);
  }
  async function go() {
    if (local || over || game.pos.turn === o.me || thinking) return;
    thinking = true;
    const ply = game.ply, c = new AbortController();
    go.cancel = () => c.abort();
    stop.signal.addEventListener('abort', () => c.abort());
    try {
      const m = await botMove(bot, game, { signal: c.signal, left: o.base ? ms[game.pos.turn] : Infinity });
      thinking = false;
      if (m && !over && game.ply === ply && !stop.signal.aborted) {
        push(m);
        if (!o.help && Math.random() < 0.07 && bot.says) toast(`${bot.name}: ${sample(bot.says)}`);
      } else if (!over && !stop.signal.aborted) go();
    } catch (e) {
      thinking = false;
      console.warn(e);
      if (!stop.signal.aborted) fill(notice, h('div.ask', h('p', `${bot.name} could not load. ${e.message}.`), h('button.btn', { onclick: () => { fill(notice); go(); } }, 'Try again')));
    }
  }

  let named = '';
  async function nameOpening() {
    if (o.variant !== 'standard' || game.ply > 24 || o.fen) return;
    const n = await nameOf(game.ucis()).catch(() => null);
    if (n && n.name !== named) { named = n.name; opening.textContent = `${n.name} (${n.eco})`; }
  }

  // Coach mode: a quick look at each of your moves
  async function judgeMove(pos, m, i) {
    const opt = { depth: 13, time: 350, multi: 2, signal: stop.signal };
    const next = game.positions[i + 1];
    try {
      const a = await think(pos, opt), b = next.outcome() ? { lines: [] } : await think(next, opt);
      if (!a || !b || stop.signal.aborted || game.moves[i] !== m) return;
      judged[i] = judge({ pos, move: m, before: a, after: b, book: !!named && i < 12, ply: i });
      if (showEval && b.lines[0]) meter.set(b.lines[0].cp, board.flipped);
      const chatty = settings().talk === 'chatty' || !['best', 'good', 'excellent', 'forced', 'book'].includes(judged[i].rank) || Math.random() < 0.35;
      if (chatty) talk.say(comment(judged[i].rank, judged[i].why));
      if ((view ?? game.ply) === i + 1) draw();
    } catch { /* no engine, no comments */ }
  }
  let hintLevel = 0, hintPly = -1;
  async function hint() {
    if (over || thinking || (!local && game.pos.turn !== o.me)) return;
    if (o.rated && !helped && !await ask('Use a hint?', 'Hints and take-backs mean this game will not count for your bot rating.', 'Show me', 'go')) return;
    helped = true;
    hintLevel = hintPly === game.ply ? hintLevel + 1 : 1; hintPly = game.ply;
    const ply = game.ply, r = await think(game.pos, { depth: 16, time: 900, signal: stop.signal }).catch(() => null);
    const m = r && game.ply === ply && game.pos.fromUci(r.lines[0]?.pv[0]);
    if (!m) return;
    if (hintLevel === 1) { board.setGlow([m.from]); talk.say(`${line('hint')} This piece has a good move.`); }
    else { board.setGlow([]); board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]); talk.say(`${game.pos.san(m)} is the one. The idea goes ${pvToSan(game.pos.fen(), r.lines[0].pv, o.variant, 4)}.`); }
  }
  async function undo() {
    if (over || !game.ply) return;
    if (o.rated && !helped && !await ask('Take it back?', 'Hints and take-backs mean this game will not count for your bot rating.', 'Take back', 'go')) return;
    helped = true;
    go.cancel?.(); thinking = false;
    do { game.pop(); judged.length = Math.min(judged.length, game.ply); } while (!local && game.ply && game.pos.turn !== o.me);
    board.clearPremoves(); board.setArrows([]); board.setGlow([]);
    view = null; tick = performance.now();
    save(); draw(); go();
  }
  async function resign() {
    if (over) return;
    if (game.ply < 2) { finish({ winner: null, reason: 'aborted' }); return; }
    const loser = local ? game.pos.turn : o.me;
    if (await ask('Resign?', local ? `${loser === 'w' ? 'White' : 'Black'} gives up.` : 'This counts as a loss.', 'Resign') && !over) finish({ winner: other(loser), reason: 'resignation' });
  }
  async function offerDraw() {
    if (over) return;
    if (local) return (await ask('Agree to a draw?', 'Both of you have to be happy with that.', 'Draw', 'go')) && finish({ winner: null, reason: 'agreement' });
    if (game.ply < 20) return toast(`${bot.name} wants to keep playing.`);
    const r = await think(game.pos, { depth: 12, time: 400 }).catch(() => null), cp = (r?.lines[0]?.cp ?? 999) * (o.me === 'w' ? -1 : 1);
    if (!over && cp < 40) finish({ winner: null, reason: 'agreement' }); else toast(`${bot.name} says no.`);
  }
  function buttons() {
    if (over) return;
    const b = (text, run, off) => h('button.btn', { onclick: run, disabled: !!off }, text);
    fill(actions,
      !local && (o.help || o.hints !== false) && b('Hint', hint, game.pos.turn !== o.me),
      (local || (settings().takebacks && o.hints !== false)) && b('Take back', undo, !game.ply),
      b('Flip', flip), b('Zen', () => zen()), !o.goal && b('Draw', offerDraw), b(game.ply < 2 ? 'Abort' : 'Resign', resign));
  }
  const flip = () => { board.flip(); seat(); };

  function save() {
    if (isGuest() || o.kind !== 'bot' || o.goal || o.onEnd || !game.ply) return;
    localStorage.setItem(RESUME, JSON.stringify({ id, kind: 'bot', bot: bot.ref || bot.id, me: o.me, fen: game.startFen, variant: o.variant, base: o.base, inc: o.inc, rated: o.rated && !helped, help: o.help, moves: game.ucis(), ms, at: Date.now() }));
  }

  function finish(end) {
    if (over) return;
    over = end;
    clearInterval(timer); go.cancel?.();
    board.clearPremoves(); fill(notice);
    if (!o.goal && !o.onEnd) forget();
    draw();
    const won = end.winner === o.me, drew = !end.winner, aborted = end.reason === 'aborted';
    let diff = null;
    if (o.kind === 'bot' && o.rated && !helped && !aborted) {
      const r = store.get('botrating'), n = rate(r, { r: bot.r, rd: 60 }, won ? 1 : drew ? 0.5 : 0);
      diff = Math.round(n.r) - Math.round(r.r);
      store.set('botrating', { ...n, games: r.games + 1, history: [...r.history, Math.round(n.r)].slice(-120) });
    }
    if (o.kind === 'bot' && won && !o.goal) { const r = store.get('botrating'); const ref = bot.ref || bot.id; if (!r.beaten.includes(ref) && !helped) store.set('botrating', { beaten: [...r.beaten, ref] }); }
    const saved = !aborted && !o.goal && game.ply > 1;
    if (saved) {
      saveGame({
        id, at: Date.now(), kind: o.kind, me: o.me, white: o.me === 'b' ? bot.name : you.name, black: o.me === 'b' ? you.name : them.name, foe: local ? null : bot.ref || bot.id, foeRating: bot?.r,
        variant: o.variant, fen: game.startFen, ucis: game.ucis(), result: end.winner, reason: end.reason, tc: o.base ? `${o.base}+${o.inc}` : '-', diff, opening: named || null, helped
      });
      if (!local) award({ type: 'game', won, drew, variant: o.variant, color: o.me, reason: end.reason, bot: bot.ref || bot.id });
    }
    if (!aborted) play(local ? 'start' : won ? 'win' : drew ? 'start' : 'lose');
    talk.say(aborted ? 'We can pretend that never happened.' : local ? 'Good game, both of you.' : line(won ? 'win' : drew ? 'draw' : 'lose'));
    const title = aborted ? 'Game aborted' : local ? (drew ? 'Draw' : `${end.winner === 'w' ? 'White' : 'Black'} wins`) : won ? 'You won' : drew ? 'Draw' : `${bot.name} won`;
    fill(actions);
    if (o.onEnd) return o.onEnd({ end, won, drew, game, helped, show: node => fill(notice, node), title });
    fill(notice, h('div.result',
      h('div.result-head', !aborted && h('img', { src: resultIcon(local ? !drew : won, drew, end.reason), alt: '' }), h('div', h('h2', title), h('p.soft', `by ${end.reason}`.replace('by aborted', 'Nobody moved.')))),
      diff !== null && h('p', 'Bot rating ', h('b', Math.round(store.get('botrating').r)), ' ', h('span' + (diff >= 0 ? '.good' : '.bad'), `${diff >= 0 ? '+' : ''}${diff}`)),
      saved && h('a.btn.go.big', { href: `#/review/${id}` }, 'Review this game'),
      h('div.row', o.again && h('button.btn', { onclick: o.again }, 'Rematch'), h('a.btn', { href: '#/play' }, 'New game'))));
    if (saved && settings().autoReview && !local) location.hash = `#/review/${id}`;
  }

  const offKeys = boardKeys({
    ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: () => step(-999), ArrowDown: () => step(999),
    f: flip, h: () => !local && o.hints !== false && hint(), u: () => settings().takebacks && o.hints !== false && undo(), x: () => { board.clearPremoves(); board.clearMarks(); }, z: () => zen(), '?': showKeys
  });
  const redraw = () => trail.draw(known(), null, (view ?? game.ply) - 1);
  addEventListener('resize', redraw);
  draw();
  if (!o.moves) play('start');
  nameOpening();
  go();
  return () => {
    stop.abort(); clearInterval(timer); offKeys(); removeEventListener('resize', redraw); board.destroy(); talk.off();
    if (!over) save();
  };
}

