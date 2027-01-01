import { VARIANTS } from '../core/chess.js';
import { activity, ratingCard, ratingHistory, resultsBar } from '../lib/charts.js';
import { chips, download, fill, h, pick, plural } from '../lib/dom.js';
import { me, onMe } from '../lib/net.js';
import { catArt, head, subnav } from '../lib/parts.js';
import { ACHIEVEMENTS, level, stats, streak } from '../lib/progress.js';
import { isGuest, store } from '../lib/store.js';
import { nameTag } from '../lib/tags.js';
import { TRUST, trustPaw, trustPill } from '../lib/trust.js';
import { tierBadge, tierOf } from '../lib/tiers.js';
import { importDialog } from '../lib/imports.js';
import { pgnOf, row } from './review.js';

const TABS = [['#/you', 'Profile'], ['#/you/games', 'Games'], ['#/you/insights', 'Insights']];
export default function you(root, [what]) {
  if (what === 'games') return games(root);
  if (what === 'insights') return insights(root);
  let past = null, asked = null, dead = false;
  const draw = () => {
    profile(root, past);
    const id = me.user?.id;
    if (!id || asked === id) return;
    asked = id;
    ratingHistory(id).then(r => { if (!dead) { past = r; draw(); } }).catch(() => {}); // the cards still show the numbers
  };
  draw();
  const off = onMe(draw);
  return () => { dead = true; off(); };
}
const fromList = (list, word) => list.map((v, i) => ({ v, note: i ? `After ${word} ${i}` : 'Where you started' }));
function profile(root, past) {
  const p = me.profile, b = store.get('botrating'), pz = store.get('puzzles'), pr = store.get('progress'), s = stats(), L = level(pr.xp), t = tierOf(pz.r), got = ACHIEVEMENTS.filter(a => pr.got[a[0]]);
  const live = ['rapid', 'blitz', 'bullet'].map(k => [k, me.ratings[k]]), played = live.filter(([, r]) => r?.games), avg = played.length ? Math.round(played.reduce((n, [, r]) => n + r.r, 0) / played.length) : null;
  const none = me.user ? 'Play a rated game to start this line' : 'Needs an account', hist = past || {};
  const cards = h('section.rating-cards',
    ratingCard({ id: 'average', name: 'Average', value: avg, points: hist.average, empty: me.user ? 'Rapid, Blitz and Bullet together' : none }),
    live.map(([k, r]) => ratingCard({ id: k, name: k[0].toUpperCase() + k.slice(1), value: r ? Math.round(r.r) : null, points: hist[k], empty: none })),
    ratingCard({ id: 'puzzles', name: 'Puzzles', href: '#/puzzles', value: Math.round(pz.r), unit: 'puzzle', points: fromList(pz.history, 'puzzle'), empty: 'Solve one to start this line' }),
    ratingCard({ id: 'cats', name: 'Against cats', href: '#/play', value: Math.round(b.r), points: fromList(b.history, 'game'), empty: 'Separate, never in your average' }));
  fill(root,
    h('header.row.hero-name', { style: { gap: '1.4rem', 'margin-bottom': '1.6rem' } }, h('img.face.huge', { src: p ? catArt(p.avatar) : catArt('ghost'), alt: '' }), h('div.stack.s.grow', h('h1', p ? nameTag({ ...p, trust: null }, 'span') : 'You'), p && h('div', trustPill(p.trust)), h('p', p ? p.bio || 'No bio yet.' : isGuest() ? 'You are a guest. None of this is saved.' : 'You are playing without an account. Everything is saved in this browser.'), h('p.soft', `Level ${L.n}${streak() ? `, ${streak()}-day streak` : ''}`)),
      p ? h('div.row', h('a.btn', { href: '#/settings/profile' }, 'Edit profile'), h('a.btn', { href: `#/player/${p.username}` }, 'Public page'), h('a.btn', { href: '#/account/link' }, me.links.length ? 'Linked accounts' : 'Bring your profile over')) : h('a.btn.go.big', { href: '#/account/join' }, 'Create account')),
    subnav(TABS, '#/you'),
    cards,
    h('div.split.wide', h('div.stack.l',
      h('section.stack.s', h('h2', 'Results'), resultsBar(s.wins, s.draws, s.losses), h('p.soft.small', 'Every game you finished here, against people and cats.')),
      h('section.stack.s', h('h2', 'Days you showed up'), activity(pr.days))),
    h('aside.stack.l',
      p && p.role === 'player' && p.trust < 3 && h('a.tile', { href: '#/trust' }, h('div.row.tight', h('div', { style: { width: '5rem' } }, trustPaw(p.trust + 1, '.big')), h('div.grow', h('h2', 'Trust'), h('p', `${p.trust_points} of ${TRUST[p.trust + 1].from} points to ${TRUST[p.trust + 1].name}`)))),
      h('a.tile', { href: '#/puzzles' }, h('div.row.tight', h('div', { style: { width: '5rem' } }, tierBadge(t)), h('div', h('h2', t.name), h('p', `Puzzle rating ${Math.round(pz.r)}, ${pz.solved} solved`)))),
      h('section', h('h2', 'Totals'), h('div.list', [['Games', s.games], ['Best accuracy', s.bestAcc ? `${s.bestAcc}%` : '-'], ['Brilliant moves', s.ranks.brilliant || 0], ['Lessons', s.lessons], ['Cups', s.cups]].map(([k, v]) => h('div.item', h('span.grow', k), h('b.num', v))))),
      h('section.stack.s', h('div.row.apart', h('h2', 'Achievements'), h('a', { href: '#/events/awards' }, `${got.length} of ${ACHIEVEMENTS.length}`)), got.length ? got.slice(-4).reverse().map(a => h('div', h('b', a[1]), h('div.soft.small', a[2]))) : h('p.soft', 'Win a game and the first one is yours.')))));
}
function games(root) {
  const all = store.get('library').games, f = { res: 'all', kind: 'all', variant: 'all', q: '' }, list = h('div.list'), count = h('p.soft');
  let max = 40;
  const match = g => (f.res === 'all' || (g.me !== 'both' && (f.res === 'won' ? g.result === g.me : f.res === 'lost' ? g.result && g.result !== g.me : !g.result))) && (f.kind === 'all' || g.kind === f.kind) && (f.variant === 'all' || g.variant === f.variant) && (!f.q || `${g.white} ${g.black} ${g.opening || ''}`.toLowerCase().includes(f.q));
  const draw = () => { const hit = all.filter(match); count.textContent = plural(hit.length, 'game'); fill(list, hit.slice(0, max).map(row), hit.length > max && h('button.btn', { onclick: () => { max += 60; draw(); } }, 'Show more')); };
  fill(root, head('You', 'Every game you have played or brought in.', h('div.row', h('button.btn', { onclick: () => importDialog() }, 'Bring in games'), all.length > 0 && h('button.btn', { onclick: () => download('trickystray-games.pgn', all.filter(match).map(g => pgnOf(g)).join('\n')) }, 'Download PGN'))), subnav(TABS, '#/you/games'),
    h('div.stack', chips([['all', 'All'], ['won', 'Won'], ['lost', 'Lost'], ['drew', 'Drawn']], 'all', v => { f.res = v; draw(); }), h('div.row', h('div', pick([['all', 'Any opponent'], ['online', 'Online'], ['bot', 'Cats'], ['local', 'Same screen'], ['import', 'Brought in']], 'all', v => { f.kind = v; draw(); })), h('div', pick([['all', 'Any variant'], ...Object.entries(VARIANTS).map(([k, v]) => [k, v.name])], 'all', v => { f.variant = v; draw(); })), h('div.grow', h('input', { type: 'text', placeholder: 'Player or opening', 'aria-label': 'Search games', oninput: e => { f.q = e.target.value.toLowerCase().trim(); draw(); } }))), count, list));
  draw();
}
function insights(root) {
  const g = store.get('library').games.filter(x => x.me !== 'both'), rev = g.filter(x => x.review), pct = (a, n) => (n ? `${Math.round(a / n * 100)}%` : '-');
  if (g.length < 3) { fill(root, head('You', 'Patterns in how you play.'), subnav(TABS, '#/you/insights'), h('div.empty', h('h2', 'Not enough games yet'), h('p', 'Play or bring in at least three and this page fills up.'), h('a.btn.go', { href: '#/play' }, 'Play'))); return; }
  const pts = l => l.reduce((n, x) => n + (x.result === x.me ? 1 : x.result ? 0 : 0.5), 0), table = (title, rows, note) => h('section.stack.s', h('h2', title), h('div.list', rows.filter(r => r[1].length).map(([k, l]) => h('div.item', h('span.grow', k, h('div.bar', { style: { 'margin-top': '.35rem' } }, h('i', { style: { width: pct(pts(l), l.length) } }))), h('span.soft.small', plural(l.length, 'game')), h('b.num', pct(pts(l), l.length))))), note && h('p.soft.small', note));
  const len = (a, b) => g.filter(x => x.ucis.length / 2 >= a && x.ucis.length / 2 < b), hour = (a, b) => g.filter(x => { const k = new Date(x.at).getHours(); return a < b ? k >= a && k < b : k >= a || k < b; });
  const lost = {}; for (const x of g) if (x.result && x.result !== x.me) lost[x.reason] = (lost[x.reason] || 0) + 1;
  const ph = ['open', 'mid', 'end'].map(k => { const v = rev.map(x => x.review.phases[x.me][k]).filter(n => n !== null); return v.length ? Math.round(v.reduce((a, b) => a + b) / v.length) : null; }), names = ['Opening', 'Middlegame', 'Endgame'];
  const known = ph.filter(x => x !== null), weak = known.length > 1 ? ph.indexOf(Math.min(...known)) : -1;
  fill(root, head('You', `Based on ${plural(g.length, 'game')}, ${rev.length} reviewed.`), subnav(TABS, '#/you/insights'), h('div.split',
    table('By colour', [['White', g.filter(x => x.me === 'w')], ['Black', g.filter(x => x.me === 'b')]], 'Score counts a draw as half.'),
    h('section.stack.s', h('h2', 'Accuracy by phase'), rev.length ? names.map((n, i) => h('div', h('div.row.apart', n, h('b.num', ph[i] === null ? '-' : `${ph[i]}%`)), h('div.bar', h('i', { style: { width: `${ph[i] || 0}%` } })))) : h('p.soft', 'Review some games to see this.'), weak >= 0 && h('p', 'Weakest: ', h('b', names[weak].toLowerCase()), '. ', h('a', { href: ['#/openings/trainer', '#/puzzles/climb', '#/learn/drills'][weak] }, 'Work on it'))),
    table('By length', [['Under 20 moves', len(0, 20)], ['20 to 40', len(20, 40)], ['Over 40', len(40, 999)]]),
    table('By time of day', [['Morning', hour(5, 12)], ['Afternoon', hour(12, 18)], ['Evening', hour(18, 23)], ['Night', hour(23, 5)]]),
    h('section.stack.s', h('h2', 'How you lose'), Object.keys(lost).length ? h('div.list', Object.entries(lost).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('div.item', h('span.grow', k[0].toUpperCase() + k.slice(1)), h('b.num', n)))) : h('p.soft', 'You do not. Suspicious.')),
    h('section.stack.s', h('h2', 'Your usual slips'), rev.length ? h('div.list', ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder', 'catastrophe'].map(k => h('div.item', h('img', { src: `assets/moveRanks/${k}.svg`, width: 26, height: 26, alt: '' }), h('span.grow', k[0].toUpperCase() + k.slice(1)), h('b.num', (rev.reduce((n, x) => n + (x.review[x.me].counts[k] || 0), 0) / rev.length).toFixed(1)), h('span.soft.small', 'a game')))) : h('p.soft', 'Review some games to see this.'))));
}
