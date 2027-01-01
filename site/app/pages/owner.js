// The owner's panel. Every button here calls owner_do(), which checks the role
// again on the server, so opening this page without being the owner does nothing.
import { VARIANTS } from '../core/chess.js';
import { ago, ask, chips, dialog, field, fill, h, pick, plural, toast, toggle } from '../lib/dom.js';
import { db, friendly, me, isAdmin, isOwner, must, online, onMe, people, RANKS, refreshMe } from '../lib/net.js';
import { catArt, face, head, subnav } from '../lib/parts.js';
import { badgeIcon, extras, ICON_NAMES, loadExtras, loadNotice, nameTag, ROLES, titleTag } from '../lib/tags.js';
import { NAMED } from '../lib/cats.js';
import { clean } from '../lib/pictures.js';
import { dropPicture } from './player.js';
import { openGifts } from '../lib/gifts.js';
import { ACHIEVEMENTS, level, xpFor } from '../lib/progress.js';
import { NAME_COLORS, TRUST } from '../lib/trust.js';
import { tcName } from './play.js';

const TABS = [['#/owner', 'Players'], ['#/owner/titles', 'Titles'], ['#/owner/badges', 'Badges'], ['#/owner/pictures', 'Pictures'], ['#/owner/games', 'Games'], ['#/owner/clubs', 'Clubs'], ['#/owner/notice', 'Notice'], ['#/reports', 'Reports'], ['#/owner/words', 'Words'], ['#/owner/log', 'Log']];
const POOLS = ['rapid', 'blitz', 'bullet', 'variants'], cap = s => s[0].toUpperCase() + s.slice(1);

async function act(name, target = null, d = {}, done = 'Done') {
  const { error } = await (await db()).rpc('owner_do', { act: name, target, d });
  if (error) { toast(friendly(error)); return false; }
  toast(done);
  if (target === me.user.id) { await refreshMe(); openGifts(); }
  return true;
}

export default function page(root, rest) {
  let shown = '';
  const draw = () => { const k = `${me.ready}${me.profile?.role}`; if (k !== shown) { shown = k; owner(root, rest).catch(e => fill(root, h('p.error', friendly(e)))); } };
  draw();
  return onMe(draw);
}
async function owner(root, [tab = '', arg]) {
  if (!me.ready) { fill(root, h('p.soft', 'One moment...')); return; }
  if (!me.profile) { fill(root, h('div.empty', h('h2', 'Owners only'), h('p', 'Sign in with the owner account first.'), h('a.btn', { href: '#/account' }, 'Sign in'))); return; }
  if (!isAdmin()) { fill(root, h('div.empty', h('h2', 'Owners only'), h('a.btn', { href: '#/play' }, 'Play'))); return; }
  await loadExtras();
  const body = h('div'), pages = { '': players, player, titles, badges, pictures, games, clubs, notice, words, log };
  const note = { '': 'Everybody who has signed up.', player: '', titles: 'Short tags shown before a name. The official ones cannot be deleted.', badges: 'Little medals for people who earned them.', pictures: 'Every picture somebody uploaded. Have a look now and then.', games: 'End a stuck game, or undo what one did to ratings.', clubs: 'Close a club if you have to.', notice: 'One line shown at the top of the site for everyone.', words: 'What nobody can put in a username, a bio or a club.', log: 'Everything done with owner powers.' };
  const mine = TABS.filter(([, name]) => isOwner() || !['Titles', 'Badges', 'Words', 'Log'].includes(name));
  if (!pages[tab] || (!isOwner() && ['titles', 'badges', 'words', 'log'].includes(tab))) tab = '';
  fill(root, head(isOwner() ? 'Owner' : 'Admin', note[tab]), subnav(mine, tab === 'player' ? '#/owner' : `#/owner${tab ? '/' + tab : ''}`), body);
  await pages[tab](body, arg);
}

const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const POINTS = { days: 'days here', opponents: 'opponents', games: 'games', friends: 'friends', linked: 'linked account', reports: 'good reports', bonus: 'from you', trouble: 'trouble' };
const GIFT = { level: v => `level ${v}`, xp: v => `${v > 0 ? '+' : ''}${v} XP`, puzzle: v => `puzzle rating ${v}`, award: v => `achievement ${awardName(v)}`, award_back: v => `losing ${awardName(v)}`, note: () => 'a message' };
const awardName = id => ACHIEVEMENTS.find(a => a[0] === id)?.[1] || id;

// Trust rank, level and the rest of what somebody has earned
function standing(p, more, number, again) {
  const boss = isOwner(), L = level(more.xp), got = new Set(more.got), from = Object.entries(more.parts).filter(([, v]) => v).map(([k, v]) => `${POINTS[k] || k} ${v}`).join(', ');
  const gift = async (kind, value, done) => { const ok = await act('gift', p.id, { kind, value: String(value) }, done); if (ok) setTimeout(again, 400); return ok; };
  const note = h('textarea.words', { rows: 2, maxLength: 300, placeholder: 'Shows up in a box next time they are here', 'aria-label': 'Message' });
  return h('section.stack', h('h2', 'Trust and level'),
    p.role === 'player' ? field('Trust rank', pick([['', p.trust_fixed === null ? `Earned: ${TRUST[p.trust].name}` : 'Let them earn it'], ...TRUST.map((t, i) => [i, t.name])], p.trust_fixed ?? '', async v => { await act('trust', p.id, { value: v }, v === '' ? 'Back to earned' : `${p.username} is now a ${TRUST[v].name}`); again(); }), `${p.trust_points} points${from ? `: ${from}` : ''}.`) : h('p.soft', 'Staff always count as Trusted Users.'),
    boss && [
      h('div.list',
        number({ label: 'Extra trust points', value: more.bonus, lo: -1000, hi: 1000, steps: [10], put: async v => { const ok = await act('trust_bonus', p.id, { value: String(v) }, `${v} extra points`); if (ok) again(); return ok; } }),
        number({ label: 'Level', note: `${more.xp.toLocaleString()} XP, ${L.need - L.left} to go`, value: L.n, lo: 1, hi: 200, steps: [1], put: v => gift('level', v, `Level ${v} is on its way`) }),
        number({ label: 'XP', value: more.xp, lo: 0, hi: xpFor(200), steps: [100], put: async v => (v === more.xp ? true : Math.abs(v - more.xp) > 100000 ? (toast('That is a lot. Set their level instead.'), false) : gift('xp', v - more.xp, `${v} XP is on its way`)) }),
        number({ label: 'Puzzle rating', note: `${more.solved} solved`, value: more.puzzle, lo: 100, hi: 3500, steps: [50], put: v => gift('puzzle', v, `Puzzle rating ${v} is on its way`) })),
      more.waiting.length > 0 && h('p.soft', `Waiting for them to come online: ${more.waiting.map(g => GIFT[g.kind]?.(g.detail.value) || g.kind).join(', ')}.`),
      h('p.soft.small', 'Level, XP, puzzles and achievements are kept on their device, so those change within a minute of them being on the site. Setting a level can also unlock the achievements for it.'),
      field('Give an achievement', pick([['', `Has ${got.size} of ${ACHIEVEMENTS.length}`], ...ACHIEVEMENTS.filter(a => !got.has(a[0])).map(a => [a[0], a[1]])], '', async v => { if (v) await gift('award', v, `${awardName(v)} is on its way`); })),
      got.size > 0 && field('Take one back', pick([['', 'Pick one'], ...ACHIEVEMENTS.filter(a => got.has(a[0])).map(a => [a[0], a[1]])], '', async v => { if (v) await gift('award_back', v, `Taking back ${awardName(v)}`); }), 'If they really did earn it, it comes back.'),
      field('Name colour', pick([['', 'None'], ...NAME_COLORS.map(([c]) => [c, cap(c)])], p.color || '', async v => { await act('color', p.id, { value: v }, v ? `Their name is ${v} now` : 'Colour removed'); again(); }), 'Any colour, whatever their rank.'),
      h('label.stack.s', h('b', 'Send a message'), note), h('div', h('button.btn', { onclick: async () => { const text = note.value.trim(); if (!text) { toast('Write something first.'); return; } await gift('note', text, 'Message sent'); } }, 'Send'))
    ]);
}
function timeout(p, more, again) {
  let hours = '24';
  dialog(`Time out ${p.username}`, h('div.stack', h('p', 'They can look around and play bots, but not play online. It ends by itself, and they are told how long it lasts.'), field('For', pick([['1', 'An hour'], ['24', 'A day'], ['72', 'Three days'], ['168', 'A week'], ['720', 'A month']], hours, v => { hours = v; }), 'Counted from now.')),
    [['Cancel'], [more.until ? 'Change it' : 'Time out', async () => { if (!await act('timeout', p.id, { value: hours }, 'Time-out started')) return false; again(); }, 'danger']]);
}

async function players(box) {
  const rows = must(await (await db()).from('profiles').select('*, ratings(pool,r,games)').order('created_at', { ascending: false }).limit(500)), list = h('div.list'), count = h('span.soft');
  let q = '', only = 'all';
  const draw = () => {
    const hit = rows.filter(p => p.username.toLowerCase().includes(q) && (only === 'all' || (only === 'staff' ? p.role !== 'player' : only === 'banned' ? p.banned : online(p))));
    count.textContent = plural(hit.length, 'player');
    fill(list, hit.slice(0, 100).map(p => h('a.item', { href: `#/owner/player/${p.username}` }, face(catArt(p.avatar)), h('span.grow', nameTag(p), h('div.small.soft', POOLS.slice(0, 3).map(k => `${cap(k)} ${Math.round(p.ratings.find(r => r.pool === k)?.r || 1200)}`).join(', '))), p.banned && h('span.tag', 'Banned'), h('span.small' + (online(p) ? '.good' : '.soft'), online(p) ? 'Online' : ago(p.last_seen)))));
  };
  fill(box, h('div.stack', h('div.row.find', h('div.grow', h('input', { type: 'text', placeholder: 'Find a player', 'aria-label': 'Find a player', oninput: e => { q = e.target.value.trim().toLowerCase(); draw(); } })), chips([['all', 'Everyone'], ['online', 'Online'], ['staff', 'Staff'], ['banned', 'Banned']], 'all', v => { only = v; draw(); })), count, list));
  draw();
}

async function player(box, name) {
  const p = must(await (await db()).from('profiles').select('*, ratings(*), player_badges(badge)').eq('username', name || '').maybeSingle());
  if (!p) { fill(box, h('div.empty', h('h2', 'No player with that name'), h('a.btn', { href: '#/owner' }, 'All players'))); return; }
  const self = p.id === me.user.id, untouchable = !self && RANKS[p.role] >= RANKS[me.profile.role], boss = isOwner(), again = () => player(box, p.username);
  const more = must(await (await db()).rpc('owner_peek', { target: p.id }));
  const has = new Set(p.player_badges.map(b => b.badge)), medals = h('div.medal-grid');
  const drawMedals = () => fill(medals, extras.badges.map(b => h('button.medal-pick' + (has.has(b.id) ? '.on' : ''), { 'aria-pressed': String(has.has(b.id)), onclick: async () => { const give = !has.has(b.id); if (await act('badge', p.id, { value: b.id, give }, give ? `${b.name} given` : `${b.name} taken back`)) { if (give) has.add(b.id); else has.delete(b.id); drawMedals(); } } }, badgeIcon(b, '.big'), b.name)));
  drawMedals();
  // one row with a number in it, and buttons to nudge it
  const number = ({ label, note, value, lo, hi, steps = [], put }) => {
    const input = h('input', { type: 'number', min: lo, max: hi, value: String(Math.round(value)), 'aria-label': label, style: { width: '6.5rem' } });
    const send = async v => { if (input.value.trim() === '' || !Number.isFinite(v)) { toast('Type a number.'); return; } v = Math.max(lo, Math.min(hi, Math.round(v))); if (await put(v)) input.value = v; };
    const nudge = n => h('button.btn.s', { onclick: () => send(+input.value + n) }, n > 0 ? `+${n}` : n);
    return h('div.item.elo', h('b.grow', label, note && h('span.soft.small', ` ${note}`)), steps.map(n => nudge(-n)), input, steps.toReversed().map(nudge), h('button.btn.go.s', { onclick: () => send(+input.value) }, 'Set'));
  };
  const elo = pool => { const r = p.ratings.find(x => x.pool === pool); return number({ label: cap(pool), note: plural(r.games, 'game'), value: r.r, lo: 100, hi: 3500, steps: [100, 25], put: v => act('rating', p.id, { pool, r: v }, `${cap(pool)} is now ${v}`) }); };
  const fresh = async pool => { if (!pool) return; if (await ask(`Start ${p.username} over in ${pool}?`, 'The rating goes back to 1200 and the wins, losses and draws to zero. Old games stay in their history.', 'Start over')) await act('rating_reset', p.id, { pool }, `${cap(pool)} starts over`); again(); };
  const user = h('input', { type: 'text', value: p.username, maxLength: 20 }), bio = h('textarea.words', { rows: 3, maxLength: 160 }, p.bio);
  fill(box, h('div.stack.l',
    h('div.row.who', { style: { gap: '1.1rem' } }, h('img.face.big', { src: catArt(p.avatar), alt: '' }), h('div.grow', h('h2', nameTag(p, 'span')), h('p.soft', `${p.banned ? (more.until ? `On a time-out until ${when(more.until)}. ` : 'Banned. ') : ''}Joined ${new Date(p.created_at).toLocaleDateString()}, ${online(p) ? 'online now' : `last seen ${ago(p.last_seen)}`}`)), h('a.btn', { href: `#/player/${p.username}` }, 'Public page')),
    h('div.split', h('div.stack.l',
      boss && h('section', h('h2', 'Ratings'), h('div.list', POOLS.map(elo)), field('Start over', pick([['', 'Pick one'], ...POOLS.map(k => [k, cap(k)])], '', fresh), 'Back to 1200 with no games played.')),
      h('section.stack', h('h2', 'Role and title'),
        field('Role', !boss || untouchable ? h('b', cap(p.role)) : pick([['player', 'Player'], ['mod', 'Mod'], ['admin', 'Admin'], ['owner', 'Owner']], p.role, async v => { if (v === 'owner' && !await ask(`Make ${p.username} an owner?`, 'They will be able to do everything you can, and only they can step down.', 'Make owner')) return again(); await act('role', p.id, { value: v }, `${p.username} is now ${v === 'player' ? 'a player' : v === 'mod' ? 'a mod' : `an ${v}`}`); again(); }), 'Mods handle reports. Admins also hand out titles and badges, ban people and manage games.'),
        field('Can write news', toggle(p.writer, v => act('writer', p.id, { give: v }, v ? `${p.username} can post news` : 'They can no longer post news')), 'Staff can always post.'),
        field('Title', pick([['', 'None'], ...extras.titles.map(t => [t.code, `${t.code}, ${t.name}`])], p.title || '', async v => { await act('title', p.id, { value: v }, v ? `${p.username} is now ${v}` : 'Title removed'); again(); }))),
      boss && h('section.stack', h('h2', 'Profile'), h('label.stack.s', h('b', 'Username'), user), h('label.stack.s', h('b', 'Bio'), bio), field('Picture', pick([...(NAMED.includes(p.avatar) ? [] : [[p.avatar, p.avatar[0] === 'u' ? 'Uploaded' : 'Their own']]), ...NAMED.map(a => [a, cap(a)])], p.avatar, v => { p.avatar = v; })), !self && !untouchable && field('Can upload pictures', toggle(p.uploads, async v => { if (v) { const { error } = await (await db()).rpc('picture_mod', { target: p.id, act: 'allow' }); toast(error ? friendly(error) : 'They can upload again'); } else await dropPicture(p, true); again(); })),
        h('button.btn', { onclick: async () => { const n = user.value.trim(); if (await act('edit', p.id, { username: n, bio: bio.value.trim(), avatar: p.avatar }, 'Saved')) location.hash = `#/owner/player/${n}`; if (n === p.username) again(); } }, 'Save profile'))),
      h('div.stack.l', standing(p, more, number, again),
      h('section.stack', h('div.row.apart', h('h2', 'Badges'), boss && h('a', { href: '#/owner/badges' }, 'Make a new one')), h('p.soft.small', 'Press one to give it or take it back.'), medals))),
    !self && !untouchable && h('section.ask', h('h2', 'Serious stuff'), h('div.row',
      h('button.btn', { onclick: () => timeout(p, more, again) }, more.until ? 'Change time-out' : 'Time out'),
      h('button.btn' + (p.banned ? '' : '.danger'), { onclick: async () => { if (!p.banned && !await ask(`Ban ${p.username}?`, 'They can still look around, but not play online. It lasts until you undo it.', 'Ban')) return; if (await act(p.banned ? 'unban' : 'ban', p.id, {}, p.banned ? 'Unbanned' : 'Banned')) again(); } }, p.banned ? 'Unban' : 'Ban'),
      boss && h('button.btn.danger', { onclick: () => {
        const box_ = h('input', { type: 'text', autocomplete: 'off' }), err = h('p.error');
        dialog(`Delete ${p.username}?`, h('div.stack.s', h('p', 'The account, its ratings and its saved progress go for good. There is no undo.'), h('p', `Type ${p.username} to confirm.`), box_, err), [['Keep it'], ['Delete for good', async () => { if (box_.value.trim().toLowerCase() !== p.username.toLowerCase()) { err.textContent = 'That does not match.'; return false; } await clean(p.id).catch(() => {}); if (!await act('remove', p.id, {}, 'Account deleted')) return false; location.hash = '#/owner'; }, 'danger']]);
      } }, 'Delete account')))));
}

const colour = value => h('input', { type: 'color', value, 'aria-label': 'Colour', style: { width: '4rem', padding: '.15rem', height: '2.6rem' } });
async function titles(box) {
  const edit = t => {
    const code = h('input', { type: 'text', maxLength: 10, value: t?.code || '', disabled: !!t, placeholder: 'NAP' }), name = h('input', { type: 'text', maxLength: 40, value: t?.name || '', placeholder: 'Nap Master' }), c = colour(t?.color || '#7a4bd0');
    dialog(t ? `Edit ${t.code}` : 'New title', h('div', field('Letters', code, 'Up to 10 letters or numbers.'), field('Full name', name), field('Colour', c)), [['Cancel'], ['Save', async () => { if (!/^[A-Za-z0-9+]{1,10}$/.test(code.value) || !name.value.trim()) { toast('Give it a short code and a name.'); return false; } if (!await act('title_save', null, { code: code.value, name: name.value.trim(), color: c.value }, 'Saved')) return false; await loadExtras(true); titles(box); }, 'go']]);
  };
  const group = (t, off) => h('section', h('h2', t), h('div.list', extras.titles.filter(x => x.official === off).map(x => h('div.item', h('span', { style: { width: '4rem' } }, titleTag(x.code)), h('span.grow', x.name), h('button.btn.s', { onclick: () => edit(x) }, 'Edit'), !off && h('button.btn.plain.s', { onclick: async () => { if (await ask(`Delete ${x.code}?`, 'Everyone who has it loses it.', 'Delete') && await act('title_drop', null, { value: x.code }, 'Deleted')) { await loadExtras(true); titles(box); } } }, 'Delete')))));
  fill(box, h('div.stack.l', h('div', h('button.btn.go', { onclick: () => edit() }, 'New title')), h('div.split', group('TrickyStray titles', false), group('Official titles', true)), h('section', h('h2', 'Role tags'), h('p.soft', 'These follow the role and are not handed out as titles.'), h('div.row', { style: { 'margin-top': '.6rem' } }, Object.keys(ROLES).map(r => nameTag({ role: r, username: '' }))))));
}
async function badges(box) {
  const held = must(await (await db()).from('player_badges').select('badge')), count = id => held.filter(x => x.badge === id).length;
  const edit = b => {
    let icon = b?.icon || 'paw';
    const name = h('input', { type: 'text', maxLength: 32, value: b?.name || '', placeholder: 'Night Owl' }), about = h('input', { type: 'text', maxLength: 120, value: b?.about || '', placeholder: 'What is it for?' }), c = colour(b?.color || '#a684f5'), grid = h('div.medal-grid'), all = { on: false };
    const draw = () => fill(grid, ICON_NAMES.map(i => h('button.medal-pick' + (i === icon ? '.on' : ''), { type: 'button', 'aria-label': i, onclick: () => { icon = i; draw(); } }, badgeIcon({ name: i, icon: i, color: c.value }, '.big'))));
    c.oninput = draw; draw();
    dialog(b ? `Edit ${b.name}` : 'New badge', h('div', field('Name', name), field('About', about), field('Colour', c), grid, !b && field('Give it to everyone now', toggle(false, v => { all.on = v; }))), [['Cancel'], ['Save', async () => {
      const n = name.value.trim(), id = b?.id || n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
      if (!n || !id) { toast('Give it a name.'); return false; }
      if (!b && extras.badges.some(x => x.id === id)) { toast('There is already a badge with that name.'); return false; }
      if (!await act('badge_save', null, { id, name: n, about: about.value.trim(), icon, color: c.value }, 'Saved')) return false;
      if (all.on) await act('badge_everyone', null, { value: id }, 'Given to everyone');
      await loadExtras(true); badges(box);
    }, 'go']]);
  };
  fill(box, h('div.stack.l', h('div', h('button.btn.go', { onclick: () => edit() }, 'New badge')), h('div.list', extras.badges.map(b => h('div.item.badge-row', badgeIcon(b, '.big'), h('span.grow', h('h3', b.name), h('span.soft', b.about)), h('span.soft.small', plural(count(b.id), 'owner')), h('button.btn.s', { onclick: async () => { if (await ask(`Give ${b.name} to everyone?`, 'Every player who is not banned gets it.', 'Give to all', 'go') && await act('badge_everyone', null, { value: b.id }, 'Given to everyone')) badges(box); } }, 'Give to all'), h('button.btn.s', { onclick: () => edit(b) }, 'Edit'), h('button.btn.plain.s', { onclick: async () => { if (await ask(`Delete ${b.name}?`, 'Everyone who has it loses it.', 'Delete') && await act('badge_drop', null, { value: b.id }, 'Deleted')) { await loadExtras(true); badges(box); } } }, 'Delete'))))));
}
async function pictures(box) {
  const rows = must(await (await db()).from('profiles').select('id,username,avatar,uploads,last_seen').like('avatar', 'u.%').order('last_seen', { ascending: false }).limit(300));
  fill(box, rows.length ? h('div.shelf.s', rows.map(p => h('div.tile', h('img.face.huge', { src: catArt(p.avatar), alt: '', loading: 'lazy' }), h('a', { href: `#/owner/player/${p.username}` }, p.username), h('div.row', h('button.btn.danger.s', { onclick: async () => { if (await dropPicture(p)) pictures(box); } }, 'Remove'), h('button.btn.s', { onclick: async () => { if (await dropPicture(p, true)) pictures(box); } }, 'Stop uploads'))))) : h('p.soft', 'Nobody has uploaded one yet.'));
}
async function words(box) {
  const rows = must(await (await db()).from('blocked_words').select('word,spot').order('word')), SPOT = { any: 'anywhere', start: 'at the start', word: 'whole word' };
  const w = h('input', { type: 'text', maxLength: 30, placeholder: 'word', 'aria-label': 'Word' }), again = () => words(box);
  let spot = 'word', open = false;
  const list = h('div.chips'), draw = () => fill(list, open ? rows.map(x => h('button.chip', { title: 'Remove', onclick: async () => { if (await ask(`Allow "${x.word}"?`, 'People will be able to use it in names and bios.', 'Allow it') && await act('word_drop', null, { value: x.word }, 'Removed')) again(); } }, `${x.word}, ${SPOT[x.spot]} ×`)) : h('button.btn', { onclick: () => { open = true; draw(); } }, `Show the ${rows.length} blocked words`));
  draw();
  fill(box, h('div.stack', h('p', 'The list is hidden because it is full of slurs. Spelling tricks like numbers for letters, spaces and stretched letters are caught too.'),
    h('form.row', { onsubmit: async e => { e.preventDefault(); const v = w.value.trim().toLowerCase(); if (!/^[a-z]{2,30}$/.test(v)) { toast('Letters only, no spaces.'); return; } if (await act('word_add', null, { value: v, spot }, 'Blocked')) again(); } }, h('div', w), pick([['word', 'As a whole word'], ['start', 'At the start of a word'], ['any', 'Anywhere in a word']], spot, v => { spot = v; }), h('button.btn.go', 'Block it')), list));
}
async function games(box) {
  const rows = must(await (await db()).from('games').select('*').order('created_at', { ascending: false }).limit(80)), who = await people(rows.flatMap(g => [g.white, g.black])), again = () => games(box);
  fill(box, rows.length ? h('div.list', rows.map(g => h('div.item', { style: { 'flex-wrap': 'wrap' } }, h('span.grow', h('a', { href: `#/game/${g.id}` }, `${who(g.white).username} against ${who(g.black).username}`), h('div.small.soft', [tcName(`${g.base}+${g.inc}`), VARIANTS[g.variant].name, g.status === 'live' ? 'playing now' : `${g.winner ? `${who(g.winner === 'w' ? g.white : g.black).username} won` : 'no winner'}, ${g.reason}`, ago(g.created_at)].join(', '))),
    g.status === 'live' ? h('button.btn.danger.s', { onclick: async () => { if (await ask('End this game?', 'It stops now with no winner and no rating change.', 'End it') && await act('game_end', null, { game: g.id }, 'Game ended')) again(); } }, 'End game') : g.rated && g.white_diff !== null ? h('button.btn.s', { onclick: async () => { if (await ask('Undo the rating change?', 'Both players get back what this game cost or gave them, and it no longer counts.', 'Undo it', 'go') && await act('game_void', null, { game: g.id }, 'Ratings put back')) again(); } }, 'Undo ratings') : h('span.soft.small', 'No rating change')))) : h('p.soft', 'No online games yet.'));
}
async function clubs(box) {
  const rows = must(await (await db()).from('clubs').select('*, club_members(count)').order('created_at', { ascending: false }));
  fill(box, rows.length ? h('div.list', rows.map(c => h('div.item', h('a.grow', { href: `#/people/club/${c.id}` }, h('b', c.name)), h('span.soft', plural(c.club_members[0].count, 'member')), h('button.btn.danger.s', { onclick: async () => { if (await ask(`Close ${c.name}?`, 'The club disappears for all its members.', 'Close it') && await act('club_drop', null, { club: c.id }, 'Club closed')) clubs(box); } }, 'Close')))) : h('p.soft', 'No clubs yet.'));
}
async function notice(box) {
  const now = await loadNotice(), t = h('textarea.words', { rows: 3, maxLength: 240, placeholder: 'Club tournament this Friday at 4!' }, now?.body || '');
  fill(box, h('div.stack', { style: { 'max-width': '36rem' } }, t, h('div.row', h('button.btn.go', { onclick: async () => { if (await act('notice', null, { value: t.value }, 'Posted')) dispatchEvent(new Event('notice')); } }, 'Post'), h('button.btn', { onclick: async () => { t.value = ''; if (await act('notice', null, { value: '' }, 'Taken down')) dispatchEvent(new Event('notice')); } }, 'Take down'))));
}
const SAID = { trust_bonus: d => `set extra trust points to ${d.value}`, gift: d => `sent ${GIFT[d.kind]?.(d.value) || d.kind}`, timeout: d => `gave a time-out of ${d.value >= 24 ? plural(d.value / 24, 'day') : plural(+d.value, 'hour')}`, color: d => (d.value ? `made the name ${d.value}` : 'removed the name colour'), rating_reset: d => `started ${d.pool} over`, role: d => `changed role to ${d.value}`, title: d => (d.value ? `gave the title ${d.value}` : 'removed the title'), badge: d => `${d.give ? 'gave' : 'took back'} the badge ${d.value}`, badge_everyone: d => `gave everyone the badge ${d.value}`, rating: d => `set ${d.pool} to ${d.r}`, edit: () => 'edited the profile', ban: () => 'banned', unban: () => 'unbanned', remove: () => 'deleted the account', game_end: () => 'ended a game', game_void: () => 'undid a game\'s ratings', title_save: d => `saved the title ${d.code}`, title_drop: d => `deleted the title ${d.value}`, badge_save: d => `saved the badge ${d.name}`, badge_drop: d => `deleted the badge ${d.value}`, club_drop: () => 'closed a club', picture: d => ({ remove: 'removed the picture', block: 'removed the picture and stopped uploads', allow: 'allowed uploads again' })[d.value], writer: d => (d.give ? 'made them a news writer' : 'stopped them writing news'), trust: d => (d.value === '' ? 'let them earn their trust rank' : `set trust to ${TRUST[d.value]?.name}`), word_add: () => 'blocked a word', word_drop: () => 'allowed a word', apply: d => `${d.give ? 'accepted' : 'turned down'} a ${d.value} application`, report: d => (d.value === 'rejected' ? 'rejected a report' : `approved a report (${d.value})`), notice: d => (d.value ? `posted "${d.value}"` : 'took the notice down') };
async function log(box) {
  const rows = must(await (await db()).from('owner_log').select('*').order('id', { ascending: false }).limit(200)), who = await people(rows.map(r => r.actor));
  fill(box, rows.length ? h('div.list', rows.map(r => h('div.item', h('span.grow', h('b', who(r.actor).username), ` ${SAID[r.act]?.(r.detail) || r.act}`, r.target_name && h('span.soft', ` (${r.target_name})`)), h('span.soft.small', ago(r.at))))) : h('p.soft', 'Nothing yet.'));
}
