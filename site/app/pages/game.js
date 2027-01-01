// A live game. The server decides what counts; this page shows it and sends moves.
import { Game, other, VARIANTS } from '../core/chess.js';
import { Board } from '../lib/board.js';
import { ask, copy, dialog, fill, h, toast } from '../lib/dom.js';
import { call, db, me, onMe, people, setLive, watchGame } from '../lib/net.js';
import { nameOf } from '../lib/openings.js';
import { boardKeys, catArt, makeTrail, moveList, playerBar, resultIcon, showKeys, stepButtons, zen } from '../lib/parts.js';
import { award } from '../lib/progress.js';
import { moveSound, play } from '../lib/sound.js';
import { nameTag } from '../lib/tags.js';
import { findGame, saveGame, settings } from '../lib/store.js';
import { blockPlayer } from './player.js';
import { tcName } from './play.js';
import { pgnOf } from './review.js';

const SAY = ['Good luck', 'Have fun', 'Nice move', 'Oops', 'Close one', 'Good game', 'Thanks', 'Meow'];

export default function live(root, [id]) {
  let stop = null, off = null, dead = false;
  fill(root, h('p.soft', 'Opening the game...'));
  const begin = async () => { off?.(); off = null; if (!dead) stop = await table(root, id, () => dead); };
  if (me.ready) begin(); else off = onMe(() => me.ready && begin());
  return () => { dead = true; off?.(); stop?.(); };
}

async function table(root, id, isDead) {
  const c = await db(), { data: first } = await c.from('games').select('*').eq('id', id).maybeSingle();
  if (isDead()) return;
  if (!first) { fill(root, h('div.empty', h('h2', 'No such game'), h('a.btn', { href: '#/play' }, 'Play'))); return; }
  let g = first, game = Game.fromUcis(g.moves, g.start_fen, g.variant), view = null, skew = 0, sending = false, over = g.status === 'done', wasLive = !over, flagged = 0, feed = null, confirm = null;
  const who = await people([g.white, g.black]), uid = me.user?.id, side = uid === g.white ? 'w' : uid === g.black ? 'b' : null;
  const P = { w: who(g.white), b: who(g.black) }, bars = {}, low = side || 'w';
  for (const k of 'wb') bars[k] = playerBar({ name: P[k].username, art: catArt(P[k].avatar), tag: nameTag(P[k]), rating: k === 'w' ? g.white_r : g.black_r }, { mine: k === low });
  const board = new Board({ flipped: side === 'b', onMove: m => mine(m) }), trail = makeTrail(i => look(i)), list = moveList(i => look(i));
  const top = h('div'), bottom = h('div'), notice = h('div'), actions = h('div.actions'), says = h('div.chips'), said = h('p.soft', { 'aria-live': 'polite' }), opening = h('p.soft.small');
  fill(root, h('div.table', h('section.board-col', top, h('div.board-box', board.el), bottom, trail.el), h('aside.side', h('div.row.apart', h('b', `${tcName(`${g.base}+${g.inc}`)} ${VARIANTS[g.variant].name}`), h('span.tag', g.rated ? 'Rated' : 'Casual')), notice, opening, list.el, stepButtons(d => look(Math.max(0, Math.min(game.ply, (view ?? game.ply) + d)) - 1)), actions, side && says, said)));
  const seat = () => { const b = board.flipped ? 'b' : 'w'; fill(top, bars[other(b)].el); fill(bottom, bars[b].el); };
  seat();
  if (side) fill(says, SAY.map((t, i) => h('button.chip', { onclick: () => { feed?.say({ side, i }); said.textContent = `You: ${t}`; } }, t)));

  function draw() {
    const at = view ?? game.ply, liveNow = at === game.ply && !over;
    board.set(game.positions[at], { last: game.moves[at - 1] || null, side: liveNow ? side : null });
    trail.draw(game, null, at - 1); list.draw(game, null, at - 1);
    for (const k of 'wb') bars[k].taken(game.positions[at], k, game.positions[0]);
    tick(); buttons();
  }
  function look(i) { view = i + 1 >= game.ply ? null : i + 1; board.clearPremoves(); draw(); }
  function left() {
    let w = g.white_ms, b = g.black_ms;
    if (!over && g.ply >= 2) { const used = Math.max(0, Date.now() + skew - Date.parse(g.moved_at)); if (turn() === 'w') w -= used; else b -= used; }
    return { w, b };
  }
  const turn = () => { const f = g.start_fen.split(' ')[1]; return g.ply % 2 === 0 ? f : other(f); };
  function tick() {
    const t = left();
    for (const k of 'wb') if (bars[k].time(t[k], !over && game.pos.turn === k) && k === side) play('tick');
    if (!over && side && g.ply >= 2 && t[turn()] < -250 && Date.now() - flagged > 2500) { flagged = Date.now(); send({ do: 'flag' }); }
  }
  async function send(body) {
    const t0 = Date.now();
    try {
      const r = await call('play', { ...body, game: id });
      if (r.now) skew = r.now - (t0 + Date.now()) / 2;
      if (!isDead() && r.game) feed ? feed.give(r.game) : update(r.game);
      return true;
    } catch (e) { if (!isDead()) toast(e.message); return false; }
  }
  // Only counts leaving in the middle of your own turn, not waiting somewhere else for theirs
  let away = false;
  const wander = () => { if (!over && side && game.pos.turn === side && !sending && (document.hidden || !document.hasFocus())) away = true; };
  document.addEventListener('visibilitychange', wander); addEventListener('blur', wander);
  async function mine(m) {
    if (over || sending || game.pos.turn !== side) return;
    if (settings().confirm && confirm !== m) { confirm = m; fill(notice, h('div.ask', h('b', `Play ${game.pos.san(m)}?`), h('div.row', h('button.btn.go', { onclick: () => { fill(notice); mine(m); } }, 'Play it'), h('button.btn', { onclick: () => { confirm = null; fill(notice); } }, 'Cancel')))); return; }
    const ply = game.ply, uci = game.pos.uci(m);
    game.push(m); view = null; sending = true;
    moveSound(m, game.pos.inCheck()); draw();
    const ok = await send({ do: 'move', ply, uci, away });
    sending = false; away = false;
    if (!ok && !isDead()) { // put the board back to what the server has
      const { data } = await c.from('games').select('*').eq('id', id).maybeSingle();
      if (data) { game = Game.fromUcis(data.moves, data.start_fen, data.variant); g = data; board.clearPremoves(); draw(); if (data.status === 'done') update(data); }
    } else pre();
  }
  function pre() {
    if (over || sending || game.pos.turn !== side) return;
    const m = board.nextPremove();
    if (m) setTimeout(() => { if (!isDead()) { confirm = m; mine(m); } }, 30);
  }
  function update(n) {
    if (isDead() || n.ply < g.ply) return;
    const offer = n.draw_offer !== g.draw_offer;
    g = n;
    const same = game.ucis().slice(0, n.moves.length).join() === n.moves.slice(0, game.ply).join();
    if (!same) { game = Game.fromUcis(n.moves, n.start_fen, n.variant); board.clearPremoves(); }
    else while (game.ply < n.moves.length) { const m = game.pos.fromUci(n.moves[game.ply]); game.push(m); view = null; moveSound(m, game.pos.inCheck()); }
    if (n.status === 'done' && !over) { over = true; board.clearPremoves(); draw(); finish(); return; }
    draw();
    if (offer) offers();
    pre();
    if (g.variant === 'standard') nameOf(game.ucis()).then(x => { if (x) opening.textContent = `${x.name} (${x.eco})`; }).catch(() => {});
  }
  function offers() {
    if (g.draw_offer && g.draw_offer !== side && side) fill(notice, h('div.ask', h('b', `${P[g.draw_offer].username} offers a draw`), h('div.row', h('button.btn.go', { onclick: () => { fill(notice); send({ do: 'draw' }); } }, 'Accept'), h('button.btn', { onclick: () => { fill(notice); send({ do: 'nodraw' }); } }, 'Decline'))));
    else fill(notice, g.draw_offer === side && side && h('p.soft', 'Draw offered.'));
  }
  function buttons() {
    const b = (t, run, offIt) => h('button.btn', { onclick: run, disabled: !!offIt }, t);
    const key = `${over}|${game.ply < 2}|${g.draw_offer}`;
    if (buttons.key === key) return;
    buttons.key = key;
    fill(actions, b('Flip', () => { board.flip(); seat(); }), b('Zen', () => zen()), side && !over && [
      b('Draw', async () => { if (await ask('Offer a draw?', 'They can accept or play on.', 'Offer', 'go')) send({ do: 'draw' }); }, game.ply < 2 || g.draw_offer === side),
      b(game.ply < 2 ? 'Abort' : 'Resign', async () => { if (game.ply < 2 || await ask('Resign?', 'This counts as a loss.', 'Resign')) send({ do: 'resign' }); }),
      game.ply < 2 && b('They left', () => send({ do: 'leave' }))]);
  }
  function finish() {
    clearInterval(timer);
    if (me.liveGame === id) setLive(null);
    const won = g.winner === side, drew = !g.winner, aborted = g.reason === 'aborted', diff = side && Math.round(side === 'w' ? g.white_diff : g.black_diff);
    if (wasLive) play(aborted || !side ? 'start' : won ? 'win' : drew ? 'start' : 'lose');
    if (side && !aborted && g.ply > 1 && !findGame(id)) {
      nameOf(game.ucis()).catch(() => null).then(n => {
        saveGame({ id, at: Date.parse(g.ended_at) || Date.now(), kind: 'online', me: side, white: P.w.username, black: P.b.username, foe: P[other(side)].username, foeRating: side === 'w' ? g.black_r : g.white_r, variant: g.variant, fen: g.start_fen, ucis: game.ucis(), result: g.winner, reason: g.reason, tc: `${g.base}+${g.inc}`, diff, opening: g.variant === 'standard' ? n?.name || null : null });
        if (wasLive) award({ type: 'game', won, drew, variant: g.variant, color: side, reason: g.reason });
      });
    }
    const foe = side && P[other(side)], winner = g.winner && P[g.winner].username;
    fill(notice, h('div.result',
      h('div.result-head', !aborted && h('img', { src: resultIcon(side ? won : !drew, drew, g.reason), alt: '' }), h('div', h('h2', aborted ? 'Game aborted' : side ? (won ? 'You won' : drew ? 'Draw' : `${winner} won`) : winner ? `${winner} won` : 'Draw'), !aborted && h('p.soft', `by ${g.reason}`))),
      side && g.rated && !aborted && h('p', `Rating ${diff >= 0 ? 'up' : 'down'} `, h('b' + (diff >= 0 ? '.good' : '.bad'), Math.abs(diff))),
      side && !aborted && h('a.btn.go.big', { href: `#/review/${id}` }, 'Review this game'),
      side && h('div.row', h('button.btn', { onclick: rematch }, 'Rematch'), h('a.btn', { href: '#/play' }, 'New game'), h('button.btn', { onclick: async () => { const { data, error } = await c.rpc('friend_add', { name: foe.username }); toast(error ? error.message : data === 'friends' ? 'You are friends' : 'Request sent'); } }, 'Add friend'), h('button.btn.plain', { onclick: async e => { const b = e.target; if (await blockPlayer(foe, aborted ? null : id)) b.remove(); } }, 'Block'), !aborted && h('button.btn.plain', { onclick: report }, 'Report')),
      !aborted && h('div.row', h('button.btn.s', { onclick: () => copy(`${location.origin}${location.pathname}#/game/${id}`) }, 'Copy link'), h('button.btn.s', { onclick: () => copy(pgnOf({ white: P.w.username, black: P.b.username, at: Date.parse(g.ended_at), result: g.winner, reason: g.reason }, game)) }, 'Copy PGN'))));
    draw();
  }
  async function rematch() {
    try { await call('play', { do: 'challenge', to: P[other(side)].username, variant: g.variant, base: g.base, inc: g.inc, rated: g.rated, color: other(side) }); toast('Rematch offered'); } catch (e) { toast(e.message); }
  }
  function report() {
    const why = h('textarea', { rows: 3, maxLength: 400, placeholder: 'What looked wrong?' });
    dialog(`Report ${P[other(side)].username}`, h('div.stack.s', h('p', 'A moderator will look at this game. If they agree, you get your rating points back.'), why), [['Cancel'], ['Send report', async () => { const { error } = await c.rpc('report_game', { game: id, reason: why.value }); toast(error ? error.message : 'Report sent'); }, 'danger']]);
  }

  const timer = over ? 0 : setInterval(tick, 100);
  draw();
  if (over) finish();
  else {
    if (side) { setLive(id); send({ do: 'flag' }); }
    feed = await watchGame(id, n => update(n), p => { if (side && p.side === other(side) && SAY[p.i] && settings().quickChat && !me.blocked.has(side === 'w' ? g.black : g.white)) said.textContent = `${P[p.side].username}: ${SAY[p.i]}`; });
    if (isDead()) { feed.stop(); feed = null; }
    if (side) play('start');
  }
  const keys = boardKeys({ ArrowLeft: () => look((view ?? game.ply) - 2 < -1 ? -1 : (view ?? game.ply) - 2), ArrowRight: () => look(view ?? game.ply), f: () => { board.flip(); seat(); }, x: () => { board.clearPremoves(); board.clearMarks(); }, z: () => zen(), '?': showKeys });
  return () => { document.removeEventListener('visibilitychange', wander); removeEventListener('blur', wander); clearInterval(timer); feed?.stop(); keys(); board.destroy(); };
}
