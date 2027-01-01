import { startFen, VARIANTS } from '../core/chess.js';
import { CATS, canPlay, findBot } from '../data/bots.js';
import { ENGINES } from '../data/engines.js';
import { chips, field, fill, h, pick, toast, toggle } from '../lib/dom.js';
import { catArt, face } from '../lib/parts.js';
import { call, db, me, must, onMe, people, setLive, touch, watchLobby } from '../lib/net.js';
import { savedGame, startTable } from '../lib/table.js';
import { store } from '../lib/store.js';
import { nameTag } from '../lib/tags.js';

export const TIMES = [['60+0', '1 min', 'Bullet'], ['120+1', '2 | 1', 'Bullet'], ['180+0', '3 min', 'Blitz'], ['180+2', '3 | 2', 'Blitz'], ['300+0', '5 min', 'Blitz'], ['300+3', '5 | 3', 'Blitz'], ['600+0', '10 min', 'Rapid'], ['600+5', '10 | 5', 'Rapid'], ['900+10', '15 | 10', 'Rapid'], ['1800+0', '30 min', 'Rapid']];
export const tcName = tc => TIMES.find(t => t[0] === tc)?.[1] || (tc === '0+0' || tc === '-' ? 'No clock' : tc.split('+').map((n, i) => (i ? n : n / 60)).join(' | '));

function timePicker(value, onpick, none = true) {
  const box = h('div.tc');
  const draw = v => fill(box, [...TIMES, ...(none ? [['0+0', '∞', 'No clock']] : [])].map(([id, t, kind]) => h('button' + (v === id ? '.on' : ''), { type: 'button', 'aria-pressed': String(v === id), onclick: () => { draw(id); onpick(id); } }, h('b', t), h('small', kind))));
  draw(value);
  return box;
}

export default function play(root, [what]) {
  if (what === 'bot') return game(root);
  if (what === 'local') return game(root, true);
  return lobby(root);
}

function game(root, local) {
  const s = store.get('setup'), old = !local && savedGame(), level = s.levels?.[s.bot], chosen = level ? `${s.bot}@${level}` : s.bot;
  const resume = old && sessionStorage.getItem('resume') === old.id;
  sessionStorage.removeItem('resume');
  const fresh = () => {
    const [base, inc] = s.tc.split('+').map(Number);
    return { base, inc, fen: startFen(s.variant) === startFen('standard') ? undefined : startFen(s.variant), variant: s.variant, me: local ? 'both' : s.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : s.color, rated: !local && s.rated && !s.help, help: !local && !!s.help };
  };
  let stop;
  const begin = o => {
    stop?.();
    stop = startTable(root, { kind: local ? 'local' : 'bot', myRating: local ? null : Math.round(store.get('botrating').r), myName: me.profile?.username, myArt: me.profile ? catArt(me.profile.avatar) : undefined, turnBoard: local && s.turnBoard, again: () => begin(fresh()), ...o, bot: local ? null : findBot(o.bot || chosen) });
  };
  if (!local && !resume && !canPlay(findBot(chosen), s.variant)) { location.replace('#/play'); return; }
  begin(resume ? old : fresh());
  return () => stop?.();
}

function lobby(root) {
  const s = store.get('setup'), save = patch => store.set('setup', patch);
  const left = h('div.stack.l'), right = h('div.panel.stack.l');
  const old = savedGame();
  const offs = [];
  let stopMode = null, pickVariant = null;

  const variants = value => field('Variant', pick(Object.entries(VARIANTS).filter(([id]) => s.mode !== 'online' || id !== 'fog').map(([id, v]) => [id, v.name]), value, v => { save({ variant: v }); note.textContent = VARIANTS[v].blurb; pickVariant?.(); }));
  const note = h('p.soft.small', VARIANTS[s.variant].blurb);
  const color = h('div.stack.s', h('h3', 'Your colour'), chips([['w', 'White'], ['random', 'Random'], ['b', 'Black']], s.color, v => save({ color: v })));

  const modes = {
    bot() {
      const about = h('p.soft'), cats = h('div.bot-row'), engines = h('div.bot-row.engines'), level = h('div'), beaten = store.get('botrating').beaten;
      const tile = x => {
        const on = x.id === s.bot, set = s.levels?.[x.id];
        return h('button.bot' + (on ? '.on' : ''), { 'aria-pressed': String(on), disabled: !canPlay(x, s.variant), onclick: () => { save({ bot: x.id }); if (x.levels?.first && set === undefined) save({ levels: { ...s.levels, [x.id]: x.levels.first } }); draw(); } },
          h('img', { src: x.art, alt: '' }), x.name, h('small', set || x.r, beaten.some(b => b.split('@')[0] === x.id) && ' ✓'));
      };
      const draw = () => {
        const b = findBot(s.bot), able = canPlay(b, s.variant);
        about.textContent = able ? b.about : `${b.name} doesn't know ${VARIANTS[s.variant].name}. Pick someone else, or another variant.`;
        fill(cats, CATS.map(tile)); fill(engines, ENGINES.map(tile));
        fill(level, b.levels && strength(b));
        start.textContent = `Play ${b.name}`; start.disabled = !able;
      };
      const strength = b => { // the last stop on the slider is full strength
        const { from, to, step } = b.levels, top = to + step, now = s.levels?.[b.id] || top, out = h('b.num');
        const show = v => { out.textContent = v > to ? 'Full strength' : v; slider.setAttribute('aria-valuetext', out.textContent); };
        const slider = h('input', { type: 'range', min: from, max: top, step, value: String(now), 'aria-label': `${b.name} strength`, oninput: e => show(+e.target.value), onchange: e => { const v = +e.target.value; save({ levels: { ...s.levels, [b.id]: v > to ? 0 : v } }); fill(engines, ENGINES.map(tile)); } });
        show(now);
        return h('div.stack.s', h('div.row.apart', h('span', 'Strength'), out), slider);
      };
      pickVariant = draw;
      const start = h('button.btn.go.big.wide', { onclick: () => { location.hash = '#/play/bot'; } });
      draw();
      return [h('div.stack', h('h3', 'Cats'), cats, h('h3', 'Engines'), engines, about, level), timePicker(s.tc, tc => save({ tc })), color, h('div', variants(s.variant), note,
        field('Coach helps during the game', toggle(s.help, v => save({ help: v })), 'Comments on your moves as you play. The game will not count for your rating.')), start];
    },
    local: () => [h('p.soft', 'Two players, one screen. Pass the phone or sit side by side.'), timePicker(s.tc, tc => save({ tc })), h('div', variants(s.variant), note, field('Turn the board after each move', toggle(s.turnBoard, v => save({ turnBoard: v })))), h('button.btn.go.big.wide', { onclick: () => { location.hash = '#/play/local'; } }, 'Start')],
    online() {
      if (!me.user) return [h('div.empty', face(catArt('pip'), '.big'), h('h2', 'Play real people'), h('p', 'Live games need an account so your rating has somewhere to live.'), h('div.row', h('a.btn.go', { href: '#/account/join' }, 'Create account'), h('a.btn', { href: '#/account' }, 'Sign in')))];
      if (s.tc === '0+0') save({ tc: '600+0' });
      if (s.variant === 'fog') save({ variant: 'standard' });
      const status = h('div.stack'), open = h('div.list'), inbox = h('div.stack');
      let waiting = null, alive = null, off = null, gone = false;
      const body = () => { const [base, inc] = s.tc.split('+').map(Number); return { variant: s.variant, base, inc, rated: s.rated, color: s.color }; };
      const enter = id => { if (!gone) { setLive(id); location.hash = `#/game/${id}`; } };
      const idle = () => fill(status, h('button.btn.go.big.wide', { onclick: find }, 'Find a game'));
      async function find() {
        fill(status, h('p', 'Looking...'));
        try {
          const r = await call('play', { do: 'seek', ...body() });
          if (r.game) return enter(r.game);
          waiting = r.seek;
          const began = Date.now(), t = h('b.num', '0:00');
          fill(status, h('div.ask', h('div.row.apart', h('span', 'Waiting for someone to take it'), t), h('button.btn', { onclick: cancel }, 'Cancel')));
          clearInterval(alive);
          alive = setInterval(() => { const n = Math.floor((Date.now() - began) / 1000); t.textContent = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; if (n % 10 === 0) { touch(); refresh(); } }, 1000);
        } catch (e) { toast(e.message); idle(); }
      }
      async function cancel() { clearInterval(alive); waiting = null; idle(); await call('play', { do: 'cancel' }).catch(() => {}); }
      const take = async id => { try { enter((await call('play', { do: 'accept', seek: id })).game); } catch (e) { toast(e.message); refresh(); } };
      async function refresh() {
        try {
          const c = await db(), rows = must(await c.from('seeks').select('*').order('created_at'));
          if (waiting && !rows.some(x => x.id === waiting)) { const { game: g } = await call('play', { do: 'current' }); if (g) return enter(g); }
          const who = await people(rows.map(x => x.user_id)), fresh = rows.filter(x => !x.to_user && x.user_id !== me.user.id && !me.blocked.has(x.user_id) && Date.now() - Date.parse(x.alive_at) < 25_000);
          const line = x => `${tcName(`${x.base}+${x.inc}`)}, ${VARIANTS[x.variant].name}${x.rated ? '' : ', casual'}`;
          fill(open, fresh.length ? fresh.map(x => h('button.item', { onclick: () => take(x.id) }, face(catArt(who(x.user_id).avatar)), h('span.grow', nameTag(who(x.user_id)), h('span.soft', ` ${x.r}`), h('div.small.soft', line(x))), h('span.btn.s', 'Join'))) : h('p.soft.small', 'Nobody is waiting right now. Start one and it shows up here for everyone else.'));
          fill(inbox, rows.filter(x => x.to_user === me.user.id && Date.now() - Date.parse(x.created_at) < 9e5).map(x => h('div.ask', h('div.row', face(catArt(who(x.user_id).avatar)), h('span.grow', h('b', who(x.user_id).username), ' challenged you', h('div.small.soft', line(x)))), h('div.row', h('button.btn.go', { onclick: () => take(x.id) }, 'Accept'), h('button.btn', { onclick: async () => { await call('play', { do: 'cancel', seek: x.id }).catch(() => {}); refresh(); } }, 'No thanks')))));
        } catch (e) { fill(open, h('p.soft.small', e.message)); }
      }
      idle(); refresh();
      const slow = setInterval(refresh, 12_000);
      watchLobby(async ({ table, new: row }) => { if (table === 'games' && row?.id) enter(row.id); else refresh(); }).then(fn => { if (gone) fn(); else off = fn; });
      stopMode = () => { gone = true; clearInterval(alive); clearInterval(slow); off?.(); if (waiting) call('play', { do: 'cancel' }).catch(() => {}); };
      return [inbox, timePicker(s.tc, tc => save({ tc }), false), color, h('div', variants(s.variant), note, field('Rated', toggle(s.rated, v => save({ rated: v })), 'Counts for your Bullet, Blitz or Rapid rating.')), status, h('div.stack.s', h('h3', 'Open games'), open)];
    }
  };
  const draw = () => {
    stopMode?.(); stopMode = null; pickVariant = null;
    fill(right, chips([['bot', 'Against a bot'], ['online', 'Online'], ['local', 'Same screen']], s.mode, m => { save({ mode: m }); draw(); }), modes[s.mode]());
  };

  const games = store.get('library').games.slice(0, 4), pz = store.get('puzzles');
  import('./home.js').then(m => offs.push(m.default(left, { old, games, pz }) || (() => {})));
  draw();
  offs.push(onMe(() => { if (s.mode === 'online') draw(); }));
  fill(root, h('div.lobby', left, right));
  return () => { stopMode?.(); offs.forEach(f => f()); };
}

