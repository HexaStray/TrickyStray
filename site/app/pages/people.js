import { Game, VARIANTS } from '../core/chess.js';
import { thumb } from '../lib/board.js';
import { ago, ask, chips, dialog, field, fill, h, pick, plural, toast, toggle } from '../lib/dom.js';
import { call, db, friendly, me, must, online, people } from '../lib/net.js';
import { catArt, face, head, subnav } from '../lib/parts.js';
import { store } from '../lib/store.js';
import { loadExtras, nameTag } from '../lib/tags.js';
import { tcName, TIMES } from './play.js';

const POOLS = [['rapid', 'Rapid'], ['blitz', 'Blitz'], ['bullet', 'Bullet'], ['variants', 'Variants']];
const tabs = () => [['#/people', 'Friends'], ['#/people/live', 'Watch'], ['#/people/top', 'Leaderboards'], ['#/people/clubs', 'Clubs']];

export default async function page(root, [what, arg]) {
  await loadExtras();
  if (what === 'top') return top(root);
  if (what === 'live') return watch(root);
  if (what === 'clubs') return clubs(root);
  if (what === 'club') return club(root, arg);
  if (what === 'reports') { location.replace('#/reports'); return; }
  return friends(root);
}
export const signIn = text => h('div.empty', face(catArt('mochi'), '.huge'), h('h2', 'You need an account for this'), h('p', text), h('div.row', h('a.btn.go', { href: '#/account/join' }, 'Create account'), h('a.btn', { href: '#/account' }, 'Sign in')));
export const link = p => h('a.row', { href: `#/player/${p.username}`, style: { color: 'inherit', 'text-decoration': 'none' } }, face(catArt(p.avatar)), nameTag(p));
const rpc = async (fn, args) => { try { const d = must(await (await db()).rpc(fn, args)); return d ?? true; } catch (e) { toast(friendly(e)); return null; } };

export function challenge(name) {
  const s = { tc: '600+0', variant: 'standard', color: 'random', rated: true };
  dialog(`Challenge ${name}`, h('div', field('Time', pick(TIMES.map(([id, t, k]) => [id, `${t}, ${k.toLowerCase()}`]), s.tc, v => { s.tc = v; })), field('Variant', pick(Object.entries(VARIANTS).filter(([k]) => k !== 'fog').map(([k, v]) => [k, v.name]), s.variant, v => { s.variant = v; })), field('Your colour', pick([['random', 'Random'], ['w', 'White'], ['b', 'Black']], s.color, v => { s.color = v; })), field('Rated', toggle(s.rated, v => { s.rated = v; }))),
    [['Cancel'], ['Send', async () => { const [base, inc] = s.tc.split('+').map(Number); try { await call('play', { do: 'challenge', to: name, base, inc, variant: s.variant, color: s.color, rated: s.rated }); toast('Sent. The game opens when they accept.'); } catch (e) { toast(e.message); return false; } }, 'go']]);
}
async function friends(root) {
  const title = head('People', 'Friends, clubs and everyone else.');
  if (!me.user) { fill(root, title, subnav(tabs(), '#/people'), signIn('Friends, clubs and challenges are tied to your name.')); return; }
  const body = h('div.stack.l'), name = h('input', { type: 'text', placeholder: 'Username', 'aria-label': 'Username' });
  fill(root, title, subnav(tabs(), '#/people'), h('div.split.wide', body, h('aside.stack', h('h2', 'Find someone'), h('form.row.tight', { onsubmit: async e => { e.preventDefault(); const n = name.value.trim(); if (!n) return; const r = await rpc('friend_add', { name: n }); if (r) { toast(r === 'friends' ? `You and ${n} are friends` : 'Request sent'); name.value = ''; load(); } } }, name, h('button.btn.go', 'Add')), h('button.btn', { onclick: () => name.value.trim() && (location.hash = `#/player/${name.value.trim()}`) }, 'See their profile'))));
  async function load() {
    const rows = must(await (await db()).from('friends').select('*')), id = f => (f.a === me.user.id ? f.b : f.a), who = await people(rows.map(id));
    const yes = rows.filter(f => f.accepted).sort((a, b) => online(who(id(b))) - online(who(id(a)))), asks = rows.filter(f => !f.accepted && f.asked_by !== me.user.id), sent = rows.filter(f => !f.accepted && f.asked_by === me.user.id);
    const drop = async f => { await rpc('friend_remove', { other: id(f) }); load(); };
    fill(body,
      asks.length > 0 && h('section', h('h2', 'Wants to be friends'), h('div.list', asks.map(f => h('div.item', h('span.grow', link(who(id(f)))), h('button.btn.go.s', { onclick: async () => { await rpc('friend_add', { name: who(id(f)).username }); load(); } }, 'Accept'), h('button.btn.s', { onclick: () => drop(f) }, 'Ignore'))))),
      h('section', h('h2', yes.length ? plural(yes.length, 'friend') : 'Friends'), yes.length ? h('div.list', yes.map(f => { const p = who(id(f)); return h('div.item', h('span.grow', link(p)), h('span.small' + (online(p) ? '.good' : '.soft'), online(p) ? 'Online' : ago(p.last_seen)), h('button.btn.s', { onclick: () => challenge(p.username) }, 'Challenge'), h('button.btn.plain.s', { onclick: async () => await ask('Remove friend?', p.username, 'Remove') && drop(f) }, 'Remove')); })) : h('p.soft', 'Add someone by username. Once they accept, you can challenge each other from here.')),
      sent.length > 0 && h('section', h('h3', 'Waiting for an answer'), h('div.list', sent.map(f => h('div.item', h('span.grow', link(who(id(f)))), h('button.btn.plain.s', { onclick: () => drop(f) }, 'Cancel'))))));
  }
  await load();
}
const board = (rows, cols) => h('div.table-wrap', h('table', h('thead', h('tr', h('th', '#'), h('th', 'Player'), cols.map(([t]) => h('th.r', t)))), h('tbody', rows.map((r, i) => h('tr', h('td', i + 1), h('td', link(r.p)), cols.map(([, f]) => h('td.r', f(r))))))));
async function watch(root) { // games going on right now
  const body = h('div', h('p.soft', 'Loading...'));
  let gone = false;
  fill(root, head('People', 'Games going on right now. Pull up a chair.'), subnav(tabs(), '#/people/live'), body);
  const load = async () => {
    const since = new Date(Date.now() - 3 * 36e5).toISOString(), rows = must(await (await db()).from('games').select('*').eq('status', 'live').gte('ply', 2).gt('moved_at', since).order('created_at', { ascending: false }).limit(24)), who = await people(rows.flatMap(g => [g.white, g.black]));
    if (gone) return;
    fill(body, rows.length ? h('div.shelf', rows.map(g => h('a.tile', { href: `#/game/${g.id}` }, h('div.small', nameTag(who(g.black)), h('span.soft', ` ${g.black_r}`)), thumb(Game.fromUcis(g.moves, g.start_fen, g.variant).pos.fen(), { variant: g.variant, last: g.moves[g.moves.length - 1] }), h('div.small', nameTag(who(g.white)), h('span.soft', ` ${g.white_r}`)), h('p', `${tcName(`${g.base}+${g.inc}`)}, ${VARIANTS[g.variant].name}, move ${Math.ceil(g.ply / 2)}`)))) : h('div.empty', h('h2', 'Quiet right now'), h('p', 'Nobody is playing. Start a game and somebody might watch you.'), h('a.btn.go', { href: '#/play', onclick: () => store.set('setup', { mode: 'online' }) }, 'Play online')));
  };
  await load();
  const timer = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 8000);
  return () => { gone = true; clearInterval(timer); };
}
async function top(root) {
  const body = h('div');
  const draw = async pool => {
    fill(body, h('p.soft', 'Loading...'));
    const rows = must(await (await db()).from('ratings').select('r,rd,games,wins,profiles!inner(username,avatar,title,role,badge,trust,color,banned)').eq('pool', pool).gt('games', 0).eq('profiles.banned', false).order('r', { ascending: false }).limit(100));
    fill(body, rows.length ? board(rows.map(r => ({ ...r, p: r.profiles })), [['Rating', r => h('b', Math.round(r.r), r.rd > 110 && '?')], ['Games', r => r.games], ['Won', r => `${Math.round(r.wins / r.games * 100)}%`]]) : h('div.empty', h('h2', 'Wide open'), h('p', 'Nobody has a rating here yet. First game takes the top spot.'), h('a.btn.go', { href: '#/play', onclick: () => store.set('setup', { mode: 'online' }) }, 'Play online')));
  };
  fill(root, head('People', 'The best in every pool. A question mark means too few games to be sure.'), subnav(tabs(), '#/people/top'), h('div.stack', chips(POOLS, 'rapid', draw), body));
  await draw('rapid');
}
async function clubs(root) {
  const list = must(await (await db()).from('clubs').select('*, club_members(count)').order('created_at').limit(200)).sort((a, b) => b.club_members[0].count - a.club_members[0].count);
  const make = () => {
    if (!me.user) { location.hash = '#/account/join'; return; }
    if (me.profile.trust < 2) { dialog('Not yet', h('p', 'You need to be a Known User to start a club. Play a few people online and you will get there quickly.'), [['Close'], ['See your rank', () => { location.hash = '#/trust'; }, 'go']]); return; }
    const n = h('input', { type: 'text', maxLength: 32, placeholder: 'Name' }), a = h('textarea', { rows: 3, maxLength: 280, placeholder: 'What is it about?' });
    dialog('Start a club', h('div.stack.s', n, a), [['Cancel'], ['Create', async () => { const id = await rpc('club_create', { club_name: n.value, club_about: a.value }); if (!id) return false; location.hash = `#/people/club/${id}`; }, 'go']]);
  };
  fill(root, head('People', 'A table of your own for school, friends or family.', h('button.btn.go', { onclick: make }, 'Start a club')), subnav(tabs(), '#/people/clubs'), list.length ? h('div.list', list.map(c => h('a.item', { href: `#/people/club/${c.id}` }, h('span.grow', h('h3', c.name), h('span.soft', c.about)), h('span.soft', plural(c.club_members[0].count, 'member'))))) : h('div.empty', h('h2', 'No clubs yet'), h('p', 'Start the first one.')));
}
function reportClub(c) {
  const why = { v: 'Name' }, note = h('textarea', { rows: 3, maxLength: 300, placeholder: 'Anything else we should know?' });
  dialog(`Report ${c.name}`, h('div.stack.s', h('b', 'What is wrong?'), pick(['Name', 'Description', 'Something else'].map(x => [x, x]), why.v, v => { why.v = v; }), note), [['Cancel'], ['Send', async () => {
    if (!await rpc('report_club', { club: c.id, reason: `${why.v}. ${note.value.trim()}` })) return false;
    toast('Thanks. A moderator will look at it.');
  }, 'go']]);
}
async function club(root, id) {
  const c = await db(), info = must(await c.from('clubs').select('*').eq('id', id).maybeSingle());
  if (!info) { fill(root, h('div.empty', h('h2', 'That club is gone'), h('a.btn', { href: '#/people/clubs' }, 'All clubs'))); return; }
  const m = must(await c.from('club_members').select('user_id, profiles(username,avatar,title,role,badge,trust,color,last_seen,ratings(pool,r,games))').eq('club_id', id)), inIt = m.some(x => x.user_id === me.user?.id);
  const r = (x, pool) => x.profiles.ratings.find(y => y.pool === pool), body = h('div');
  const draw = pool => fill(body, board(m.slice().sort((a, b) => (r(b, pool)?.r || 0) - (r(a, pool)?.r || 0)).map(x => ({ ...x, p: x.profiles })), [['Rating', x => h('b', Math.round(r(x, pool)?.r || 1200))], ['Games', x => r(x, pool)?.games || 0], ['Seen', x => (online(x.profiles) ? h('span.good', 'Online') : ago(x.profiles.last_seen))]]));
  fill(root, head(info.name, info.about || plural(m.length, 'member'), me.user ? h('button.btn' + (inIt ? '' : '.go'), { onclick: async () => { if (inIt && !await ask(`Leave ${info.name}?`, m.length === 1 ? 'You are the last member, so the club will close.' : 'You can come back any time.', 'Leave')) return; if (await rpc(inIt ? 'club_leave' : 'club_join', { club: id })) { if (inIt && m.length === 1) location.hash = '#/people/clubs'; else club(root, id); } } }, inIt ? 'Leave' : 'Join') : h('a.btn.go', { href: '#/account/join' }, 'Join')), subnav(tabs(), '#/people/clubs'), h('div.stack', chips(POOLS, 'rapid', draw), body, me.user && info.owner !== me.user.id && h('div', h('button.btn.plain.s', { onclick: () => reportClub(info) }, 'Report this club'))));
  draw('rapid');
}
