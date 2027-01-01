// The moderators' desk. Every decision is checked again by report_decide() on the server.
import { ago, ask, chips, dialog, field, fill, h, pick, plural, toast, toggle } from '../lib/dom.js';
import { db, friendly, isAdmin, isOwner, isStaff, me, must, onMe, people } from '../lib/net.js';
import { catArt, face, head, subnav } from '../lib/parts.js';
import { clean } from '../lib/pictures.js';
import { settings, store } from '../lib/store.js';
import { checkGame, checkNext, patrol } from '../lib/straycheck.js';
import { nameTag } from '../lib/tags.js';

const TABS = [['#/reports', 'Reports'], ['#/reports/applications', 'Applications'], ['#/reports/done', 'Handled'], ['#/reports/straycheck', 'StrayCheck']];
const DID = { ban: 'Banned, and points given back', picture: 'Picture removed', uploads: 'Uploads stopped', name: 'Username changed', bio: 'Bio cleared', club: 'Club closed', none: 'Approved, nothing changed' };
const WORDS = [[7, 'Very suspicious'], [5, 'Suspicious'], [0, 'Worth a look']];

export default function page(root, [tab = '']) {
  let shown = '', stop = null;
  const draw = () => {
    const key = `${me.ready}${isStaff()}`;
    if (key === shown) return;
    shown = key;
    if (!me.ready) return fill(root, h('p.soft', 'One moment...'));
    if (!isStaff()) return fill(root, h('div.empty', h('h2', 'Moderators only'), h('a.btn', { href: '#/play' }, 'Play')));
    const body = h('div'), run = { '': list, done: list, straycheck, applications }[tab] || list, done = tab === 'done';
    fill(root, head('Moderation', tab === 'applications' ? 'People who want to help out.' : tab === 'straycheck' ? 'The fair play checker. It points things out, and a person decides.' : done ? 'What was decided, and by whom.' : 'Look at the evidence first. Nothing happens to anyone until you approve.'), subnav(TABS, `#/reports${tab ? '/' + tab : ''}`), body);
    run(body, done).then(f => { stop = f; }).catch(e => fill(body, h('p.error', friendly(e))));
  };
  draw();
  const off = onMe(draw);
  return () => { off(); stop?.(); };
}

const kind = r => (r.source === 'straycheck' ? 'straycheck' : r.game_id ? 'game' : r.club_id || r.details.club ? 'club' : 'profile');
async function list(box, done) {
  const c = await db(), base = c.from('reports').select('*');
  const rows = must(await (done ? base.neq('status', 'open').order('handled_at', { ascending: false, nullsFirst: false }).limit(100) : base.eq('status', 'open').order('created_at', { ascending: false }).limit(200)));
  if (!rows.length) { fill(box, h('div.empty', h('h2', done ? 'Nothing handled yet' : 'All clear'), h('p', done ? 'Decisions show up here.' : 'No reports are waiting.'))); return; }
  const who = await people(rows.flatMap(r => [r.suspect, r.reporter, r.handled_by])), out = h('div.stack');
  const weight = r => r.details.score || (r.reporter && who(r.reporter).trust >= 3 ? 4 : 1); // trusted people get read first
  let only = 'all';
  const draw = () => {
    const hit = rows.filter(r => only === 'all' || kind(r) === only);
    fill(out, hit.length ? hit.sort((a, b) => (done ? 0 : weight(b) - weight(a))).map(r => card(r, who, () => list(box, done))) : h('p.soft', 'None of this kind.'));
  };
  draw();
  fill(box, h('div.stack', chips([['all', 'All'], ['straycheck', 'From StrayCheck'], ['game', 'Cheating'], ['profile', 'Profiles'], ['club', 'Clubs']], 'all', v => { only = v; draw(); }), out));
}

function card(r, who, again) {
  const p = who(r.suspect), type = kind(r), games = [...new Set([r.game_id, ...(r.details.games || [])].filter(Boolean))], proof = h('div');
  const decide = async (approve, act = 'none') => {
    const { error } = await (await db()).rpc('report_decide', { report: r.id, approve, act });
    if (error) { toast(friendly(error)); return false; }
    if (act === 'picture' || act === 'uploads') await clean(r.suspect).catch(e => toast(friendly(e)));
    toast(approve ? DID[act] : 'Rejected');
    dispatchEvent(new Event('reports'));
    again();
    return true;
  };
  const approve = () => {
    const game = type === 'game' || type === 'straycheck', acts = type === 'club' ? [['club', 'Close the club'], ['ban', 'Ban who runs it'], ['none', 'Agree, do nothing']] : game ? [['ban', 'Ban, points go back'], ['none', 'Agree, do nothing']] : [['picture', 'Remove their picture'], ['uploads', 'Stop their uploads too'], ['name', 'Change their username'], ['bio', 'Clear their bio'], ['ban', 'Ban them'], ['none', 'Agree, do nothing']];
    const said = (/^(Picture|Username|Bio)/.exec(r.note) || [])[1];
    let act = type === 'club' ? 'club' : game ? 'ban' : { Username: 'name', Bio: 'bio' }[said] || 'picture';
    dialog(`Approve the report on ${p.username}?`, h('div.stack', field('What happens', pick(acts, act, v => { act = v; })), h('p.soft.small', game ? 'Opponents get back what these games cost them. An owner or admin can undo a ban.' : type === 'club' ? 'Closing it removes it for every member.' : 'They can pick a new picture or bio afterwards.')), [['Cancel'], ['Approve', () => decide(true, act), 'danger']]);
  };
  return h('article.panel.stack.report',
    h('div.row.apart', h('div.row', h('span.tag' + (type === 'straycheck' ? '.hot' : ''), { straycheck: 'StrayCheck', game: 'Cheating report', profile: 'Profile report', club: 'Club report' }[type]), r.details.score && h('b', WORDS.find(([n]) => r.details.score >= n)[1])), h('span.soft.small', ago(r.created_at))),
    h('div.row', h('a.row.grow', { href: `#/player/${p.username}`, style: { color: 'inherit', 'text-decoration': 'none' } }, face(catArt(p.avatar)), nameTag(p)), h('span.soft.small', r.source === 'straycheck' ? 'Filed automatically' : `From ${who(r.reporter).username}`)),
    r.details.reasons ? h('ul.reasons', r.details.reasons.map(t => h('li', t))) : h('p', r.note || 'They did not leave a note.'),
    type === 'club' && h('blockquote', h('b', r.details.club), r.details.about && h('div', r.details.about)),
    games.length > 0 && h('div.row', games.map((g, i) => h('a.btn.s', { href: `#/game/${g}` }, games.length > 1 ? `Game ${i + 1}` : 'See the game')), h('button.btn.s', { onclick: e => { e.target.remove(); evidence(proof, games[0], r.suspect).catch(x => fill(proof, h('p.error', friendly(x)))); } }, 'Show the numbers')),
    proof,
    r.status === 'open' ? h('div.row', h('button.btn.danger', { onclick: approve }, 'Approve'), h('button.btn', { onclick: async () => { if (await ask('Reject this report?', r.source === 'straycheck' ? 'StrayCheck will need stronger evidence to flag this player again this week.' : 'Nothing happens to the player.', 'Reject', 'go')) decide(false); } }, 'Reject'))
      : h('p.small', h('b' + (r.status === 'upheld' ? '.bad' : '.good'), r.status === 'upheld' ? DID[r.action] || 'Approved' : 'Rejected'), h('span.soft', `${r.handled_by ? ` by ${who(r.handled_by).username}` : ''}${r.handled_at ? `, ${ago(r.handled_at)}` : ''}`)));
}

// Both players side by side, so there is something to compare with
async function evidence(box, id, suspect) {
  fill(box, h('p.soft', 'Loading...'));
  const c = await db(), g = must(await c.from('games').select('*').eq('id', id).maybeSingle()), k = must(await c.from('game_checks').select('*').eq('game', id).maybeSingle());
  if (!g) { fill(box, h('p.soft', 'That game is gone.')); return; }
  const who = await people([g.white, g.black]), first = g.start_fen.split(' ')[1];
  const draw = engine => {
    const side = s => {
      const mine = i => i >= 10 && (i % 2 === 0) === (s === first), t = (k?.times || []).filter((x, i) => mine(i) && x !== null), e = engine?.[s], mean = t.reduce((a, b) => a + b, 0) / t.length, dev = Math.sqrt(t.reduce((a, b) => a + (b - mean) ** 2, 0) / t.length);
      return { name: who(s === 'w' ? g.white : g.black).username, odd: (s === 'w' ? g.white : g.black) === suspect, rating: s === 'w' ? g.white_r : g.black_r, first: e?.n ? `${Math.round(e.first / e.n * 100)}% of ${e.n}` : '-', top3: e?.n ? `${Math.round(e.top3 / e.n * 100)}%` : '-', loss: e?.n ? e.loss : '-', hard: e?.n ? `${e.found} of ${e.hard}` : '-', time: t.length ? `${(mean / 1000).toFixed(1)}s, ± ${(dev / 1000).toFixed(1)}s` : '-', away: t.length ? `${(k.away || []).filter((x, i) => mine(i) && x).length} of ${t.length}` : '-' };
    };
    const a = side('w'), b = side('b'), row = (label, key) => h('tr', h('td', label), h('td.r', a[key]), h('td.r', b[key])), note = h('span.soft.small');
    fill(box, h('div.stack.s', h('div.table-wrap', h('table', h('thead', h('tr', h('th', ''), [a, b].map(x => h('th.r' + (x.odd ? '.bad' : ''), x.name)))), h('tbody', row('Rating', 'rating'), row('Stockfish\'s first choice', 'first'), row('In its top three', 'top3'), row('Average loss, in hundredths of a pawn', 'loss'), row('Only-move positions found', 'hard'), row('Time per move', 'time'), row('Left the tab while thinking', 'away')))),
      !engine && h('div.row', h('button.btn.s', { onclick: async e => { e.target.disabled = true; try { const r = await checkGame({ fen: g.start_fen, variant: g.variant, moves: g.moves }, { onProgress: (i, n) => { note.textContent = `Move ${i} of ${n}`; } }); if (r) draw(r); } catch (x) { note.textContent = friendly(x); } } }, 'Compare with Stockfish'), note)));
  };
  draw(k?.engine);
}

async function applications(box) {
  const c = await db(), rows = must(await c.from('applications').select('*').neq('status', 'withdrawn').order('created_at', { ascending: false }).limit(100)), open = rows.filter(a => a.status === 'open').reverse(), past = rows.filter(a => a.status !== 'open');
  const who = await people(rows.flatMap(a => [a.user_id, a.decided_by])), ids = [...new Set(open.map(a => a.user_id))], more = ids.length ? must(await c.from('profiles').select('id,created_at,trust_points,ratings(pool,r,games)').in('id', ids)) : [];
  const decide = (a, accept) => {
    const p = who(a.user_id), reply = h('textarea', { rows: 3, maxLength: 400, placeholder: accept ? 'Welcome aboard!' : 'Say why, kindly. They will read this.' });
    dialog(accept ? `Make ${p.username} a ${a.kind === 'mod' ? 'mod' : 'news writer'}?` : `Turn ${p.username} down?`, h('div.stack.s', h('p', accept ? (a.kind === 'mod' ? 'They can see every report and ban players straight away.' : 'They can post news straight away.') : 'They can apply again in a week.'), h('label.stack.s', h('b', 'Message, if you like'), reply)), [['Cancel'], [accept ? 'Accept' : 'Turn down', async () => {
      const { error } = await c.rpc('apply_decide', { app: a.id, accept, answer: reply.value });
      if (error) { toast(friendly(error)); return false; }
      toast(accept ? 'Accepted' : 'Turned down'); dispatchEvent(new Event('reports')); applications(box);
    }, accept ? 'go' : 'danger']]);
  };
  const job = a => (a.kind === 'mod' ? 'Wants to be a mod' : 'Wants to write news');
  fill(box, h('div.stack.l', open.length ? h('div.stack', open.map(a => {
    const p = who(a.user_id), m = more.find(x => x.id === a.user_id), may = a.kind === 'mod' ? isOwner() : isAdmin(), played = m?.ratings.reduce((n, r) => n + r.games, 0) || 0;
    return h('article.panel.stack.report', h('div.row.apart', h('span.tag.hot', job(a)), h('span.soft.small', ago(a.created_at))), h('div.row', h('a.row.grow', { href: `#/player/${p.username}`, style: { color: 'inherit', 'text-decoration': 'none' } }, face(catArt(p.avatar)), nameTag(p)), m && h('span.soft.small', `Joined ${ago(m.created_at)}, ${plural(played, 'rated game')}, ${m.trust_points} trust points`)),
      a.answers.map(x => h('div', h('b', x.q), h('p.wrap', x.a))), may ? h('div.row', h('button.btn.go', { onclick: () => decide(a, true) }, 'Accept'), h('button.btn', { onclick: () => decide(a, false) }, 'Turn down')) : h('p.soft.small', a.kind === 'mod' ? 'The owner decides on mods.' : 'Admins and the owner decide on writers.'));
  })) : h('div.empty', h('h2', 'No applications waiting'), h('p', 'Trusted Users can apply from their Trust page.')),
  past.length > 0 && h('section', h('h2', 'Answered'), h('div.list', past.map(a => h('div.item', h('span.grow', h('b', who(a.user_id).username), h('div.small.soft', job(a)), a.reply && h('p.small', a.reply)), h('span.small' + (a.status === 'accepted' ? '.good' : '.bad'), a.status === 'accepted' ? 'Accepted' : 'Turned down'), h('span.small.soft', `${who(a.decided_by).username}, ${ago(a.decided_at)}`)))))));
}
async function straycheck(box) {
  const c = await db(), status = h('p', { 'aria-live': 'polite' }), recent = h('div');
  const load = async () => {
    const [w, rows] = await Promise.all([c.from('game_checks').select('game, games!inner(status,rated,ply)', { count: 'exact', head: true }).is('checked_at', null).eq('games.status', 'done').eq('games.rated', true).gte('games.ply', 30), c.from('game_checks').select('game,score,checked_at,games(white,black,white_r,black_r)').not('checked_at', 'is', null).order('checked_at', { ascending: false }).limit(30)]);
    const list = must(rows), who = await people(list.flatMap(x => [x.games.white, x.games.black]));
    status.textContent = patrol.busy ? `Checking a game now. ${plural(w.count || 0, 'game')} waiting.` : w.count ? `${plural(w.count, 'game')} waiting to be compared with Stockfish.` : 'Every game has been checked.';
    fill(recent, list.length ? h('div.list', list.map(x => h('a.item', { href: `#/game/${x.game}` }, h('span.grow', `${who(x.games.white).username} against ${who(x.games.black).username}`), h('span.small' + (x.score >= 4 ? '.bad' : x.score ? '' : '.good'), x.score >= 4 ? 'Flagged' : x.score ? 'A little odd' : 'Looks fine'), h('span.small.soft', ago(x.checked_at))))) : h('p.soft', 'Nothing yet. Checked games show up here.'));
  };
  fill(box, h('div.split', h('section.stack', h('h2', 'Checking games'), status,
    h('div', h('button.btn.go', { onclick: async e => { e.target.disabled = true; try { if (!await checkNext()) toast(me.liveGame ? 'Finish your game first. Engines are off while you play.' : 'Nothing to check'); } catch (x) { toast(friendly(x)); } e.target.disabled = false; load(); } }, 'Check the next one')),
    field('Check games while I am on the site', toggle(settings().patrol, v => store.set('settings', { patrol: v })), 'Runs quietly in the background on a computer, never on a phone or while you play.'),
    h('h3', 'What it looks at'), h('ul.reasons', h('li', 'How often someone picks Stockfish\'s exact move, next to what is normal for their rating.'), h('li', 'How little each move gives away.'), h('li', 'Taking the same time over easy and hard moves.'), h('li', 'Leaving the tab in the middle of thinking.'), h('li', 'Winning far more than their rating says they should.')),
    h('p.soft.small', 'It takes one very strong sign or a few smaller ones. Strong players and lucky games get flagged too, so look before you approve.')),
  h('section.stack.s', h('h2', 'Recently checked'), recent)));
  await load();
  patrol.listeners.add(load);
  return () => patrol.listeners.delete(load);
}
