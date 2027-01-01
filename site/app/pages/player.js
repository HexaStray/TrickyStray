import { ago, ask, dialog, field, fill, h, pick, toast, toggle } from '../lib/dom.js';
import { block, db, friendly, isAdmin, isStaff, me, must, online, people } from '../lib/net.js';
import { catArt, resultIcon } from '../lib/parts.js';
import { ratingCard, ratingHistory } from '../lib/charts.js';
import { badgeIcon, findBadge, loadExtras, nameTag } from '../lib/tags.js';
import { clean } from '../lib/pictures.js';
import { trustPill } from '../lib/trust.js';
import { challenge } from './people.js';
import { tcName } from './play.js';

const SITES = { lichess: ['Lichess', u => `https://lichess.org/@/${u}`], chesscom: ['Chess.com', u => `https://www.chess.com/member/${u}`] };
function report(p) {
  const why = { v: 'Picture' }, note = h('textarea', { rows: 3, maxLength: 300, placeholder: 'Anything else we should know?' });
  dialog(`Report ${p.username}`, h('div.stack.s', h('b', 'What is wrong?'), pick(['Picture', 'Username', 'Bio', 'Something else'].map(x => [x, x]), why.v, v => { why.v = v; }), note, h('p.soft.small', 'For cheating, open the game and report it from there.')), [['Cancel'], ['Send', async () => {
    const { error } = await (await db()).rpc('report_player', { target: p.id, reason: `${why.v}. ${note.value.trim()}` });
    toast(error ? friendly(error) : 'Thanks. A moderator will look at it.');
    if (error) return false;
  }, 'go']]);
}
// Asks first, then blocks, and reports too if you want. True if the block went through
export function blockPlayer(p, game) {
  return new Promise(done => {
    const reasons = [game && 'Cheating', 'Picture', 'Username', 'Bio', 'Something else'].filter(Boolean), note = h('textarea', { rows: 3, maxLength: 300, placeholder: 'Anything else we should know?' });
    let too = false, why = reasons[0];
    const more = h('div.stack.s', { hidden: true }, h('b', 'What is wrong?'), pick(reasons.map(x => [x, x]), why, v => { why = v; }), note);
    dialog(`Block ${p.username}?`, h('div.stack',
      h('p', "Do you really want to block them? You won't be matched with each other, and they can't challenge you, add you or reach you in quick chat. If you're friends, that ends. They won't be told."),
      field('Report them too?', toggle(false, v => { too = v; more.hidden = !v; }), 'Only click if you suspect they broke the guidelines!'), more),
    [['Cancel', () => done(false)], ['Block', async () => {
      try { await block(p.id, true); } catch (e) { toast(friendly(e)); return false; }
      done(true);
      if (!too) { toast(`${p.username} is blocked`); return; }
      const reason = `${why}. ${note.value.trim()}`, c = await db(); // cheating goes with the game, the rest with the player
      const { error } = why === 'Cheating' ? await c.rpc('report_game', { game, reason }) : await c.rpc('report_player', { target: p.id, reason });
      toast(error ? `Blocked, but the report didn't go through. ${friendly(error)}` : `${p.username} is blocked and reported`);
    }, 'danger']]);
  });
}
// For mods: back to a plain cat, and maybe no more uploads
export async function dropPicture(p, block) {
  if (!await ask(block ? `Stop ${p.username} uploading?` : `Remove ${p.username}'s picture?`, block ? 'Their picture goes, and they can only pick or build one from now on.' : 'They get a plain cat, and can choose a new picture.', block ? 'Stop uploads' : 'Remove')) return false;
  const { error } = await (await db()).rpc('picture_mod', { target: p.id, act: block ? 'block' : 'remove' });
  if (error) { toast(friendly(error)); return false; }
  await clean(p.id).catch(e => toast(friendly(e)));
  toast('Picture removed');
  return true;
}
export default async function player(root, [name = '']) {
  await loadExtras();
  const c = await db(), p = must(await c.from('profiles').select('*, ratings(*), linked_accounts(*), player_badges(badge)').eq('username', name).maybeSingle());
  if (!p) { fill(root, h('div.empty', h('h2', `Nobody is called ${name}`), h('a.btn', { href: '#/people' }, 'People'))); return; }
  const games = must(await c.from('games').select('*').or(`white.eq.${p.id},black.eq.${p.id}`).order('created_at', { ascending: false }).limit(25)).filter(g => g.reason !== 'aborted');
  const score = { won: 0, drew: 0, lost: 0 }; // you against them
  if (me.user && p.id !== me.user.id) for (const g of must(await c.from('games').select('white,winner,reason').eq('status', 'done').gte('ply', 2).or(`and(white.eq.${me.user.id},black.eq.${p.id}),and(white.eq.${p.id},black.eq.${me.user.id})`).limit(1000))) score[!g.winner ? 'drew' : (g.winner === 'w') === (g.white === me.user.id) ? 'won' : 'lost']++;
  const met = score.won + score.drew + score.lost;
  const who = await people(games.flatMap(g => [g.white, g.black])), mine = p.id === me.user?.id;
  const past = await ratingHistory(p.id).catch(() => ({})), pools = ['rapid', 'blitz', 'bullet', 'variants'].map(k => p.ratings.find(r => r.pool === k)).filter(Boolean);
  fill(root, h('div.stack.l',
    h('header.row.hero-name', { style: { gap: '1.4rem' } }, h('img.face.huge', { src: catArt(p.avatar), alt: '' }), h('div.stack.s.grow', h('h1', nameTag({ ...p, trust: null }, 'span')), !p.banned && h('div', trustPill(p.trust)), p.bio && h('p', p.bio), h('p.soft', p.banned ? 'This account is closed for breaking the rules.' : online(p) ? 'Online now' : `Last seen ${ago(p.last_seen)}`), p.linked_accounts.length > 0 && h('p.small', 'Verified: ', p.linked_accounts.map((l, i) => [i ? ', ' : '', h('a', { href: SITES[l.site][1](l.username), target: '_blank', rel: 'noopener' }, `${l.username} on ${SITES[l.site][0]}`)]))),
      isStaff() && !mine && p.avatar[1] === '.' && h('button.btn', { onclick: async () => { if (await dropPicture(p)) player(root, [name]); } }, 'Remove picture'),
      isAdmin() && h('a.btn', { href: `#/owner/player/${p.username}` }, 'Manage'),
      mine ? h('a.btn', { href: '#/settings/profile' }, 'Edit profile') : me.user && !p.banned && (me.blocked.has(p.id)
        ? h('div.row', h('span.soft', 'You blocked them'), h('button.btn', { onclick: async () => { try { await block(p.id, false); toast(`${p.username} is unblocked`); player(root, [name]); } catch (e) { toast(friendly(e)); } } }, 'Unblock'), h('button.btn.plain', { onclick: () => report(p) }, 'Report'))
        : h('div.row', h('button.btn.go', { onclick: () => challenge(p.username) }, 'Challenge'), h('button.btn', { onclick: async () => { const { data, error } = await c.rpc('friend_add', { name: p.username }); toast(error ? error.message : data === 'friends' ? 'You are friends' : 'Request sent'); } }, 'Add friend'), h('button.btn.plain', { onclick: async () => { if (await blockPlayer(p)) player(root, [name]); } }, 'Block'), h('button.btn.plain', { onclick: () => report(p) }, 'Report')))),
    p.player_badges.length > 0 && h('section.row', { style: { gap: '1.1rem' } }, p.player_badges.map(x => findBadge(x.badge)).filter(Boolean).map(b => h('span.row.tight', badgeIcon(b, '.big'), h('b', b.name)))),
    met > 0 && h('p.versus', `You against ${p.username}: `, h('b.good', `${score.won} won`), ', ', h('b', `${score.drew} drawn`), ', ', h('b.bad', `${score.lost} lost`)),
    h('section.rating-cards', pools.slice(0, 3).map(r => ratingCard({ id: r.pool, name: r.pool[0].toUpperCase() + r.pool.slice(1), value: Math.round(r.r), points: past[r.pool], empty: 'No rated games yet' }))),
    h('div.split', h('section', h('h2', 'Ratings'), h('div.table-wrap', h('table', h('thead', h('tr', h('th', ''), h('th.r', 'Rating'), h('th.r', 'Peak'), h('th.r', 'Won'), h('th.r', 'Lost'), h('th.r', 'Drawn'))), h('tbody', pools.map(r => h('tr', h('td', h('b', r.pool[0].toUpperCase() + r.pool.slice(1))), h('td.r', h('b', Math.round(r.r), r.rd > 110 && '?')), h('td.r', r.games ? Math.round(r.peak) : '-'), h('td.r', r.wins), h('td.r', r.losses), h('td.r', r.draws))))))),
      h('section', h('h2', 'Recent online games'), games.length ? h('div.list', games.map(g => { const w = g.white === p.id, won = g.winner === (w ? 'w' : 'b'); return h('a.item', { href: `#/game/${g.id}` }, g.status === 'live' ? h('span.tag.hot', 'Live') : h('img', { src: resultIcon(won, !g.winner, g.reason), width: 28, height: 28, alt: won ? 'Won' : g.winner ? 'Lost' : 'Drew' }), h('span.grow', who(w ? g.black : g.white).username, h('span.soft', ` ${tcName(`${g.base}+${g.inc}`)}`)), h('span.small.soft', ago(g.created_at))); })) : h('p.soft', 'None yet.')))));
}
