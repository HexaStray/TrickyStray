// Left half of the Play page: say hello, pick up where you left off.
import { ago, fill, h } from '../lib/dom.js';
import { coach, line } from '../lib/coach.js';
import { findBot } from '../data/bots.js';
import { thumb } from '../lib/board.js';
import { quests, streak } from '../lib/progress.js';
import { resultIcon } from '../lib/parts.js';
import { Game } from '../core/chess.js';
import { tierOf, tierBadge } from '../lib/tiers.js';
import { store } from '../lib/store.js';
import { me, onMe } from '../lib/net.js';
import { latest } from '../lib/news.js';

export default function home(root, { old, games, pz }) {
  const c = coach(), title = h('h1'), days = streak();
  const greet = () => { const hr = new Date().getHours(), n = me.profile?.username; title.textContent = (hr < 5 ? 'Up late' : hr < 12 ? 'Morning' : hr < 18 ? 'Afternoon' : 'Evening') + (n ? `, ${n}` : ''); };
  greet();
  const tier = tierOf(pz.r), news = h('a.news-line', { hidden: true });
  latest().then(n => { if (n && Date.now() - Date.parse(n.published_at) < 14 * 864e5) { news.href = `#/news/${n.id}`; fill(news, h('span.tag.hot', 'News'), h('b', n.title)); news.hidden = false; } });
  fill(root,
    h('div.row.tight', { style: { gap: '1.2rem' } }, h('a', { href: '#/settings/coach', title: 'Change coach' }, h('img.face.big', { src: c.art, alt: c.name, width: 80, height: 80 })), h('div', title, h('p.soft', line('hello')))),
    news,
    old && h('section.stack.s', h('h2', 'Unfinished game'), h('div.row.tight', { style: { gap: '1.1rem' } }, h('div', { style: { width: '9rem', flex: 'none' } }, thumb(Game.fromUcis(old.moves, old.fen, old.variant).pos.fen(), { flipped: old.me === 'b', variant: old.variant })), h('div.stack.s', h('p', `Against ${findBot(old.bot).name}, ${Math.ceil(old.moves.length / 2)} moves in.`), h('p.soft.small', ago(old.at)), h('button.btn.go', { onclick: () => { sessionStorage.setItem('resume', old.id); location.hash = '#/play/bot'; } }, 'Carry on')))),
    h('section.stack.s', h('div.row.apart', h('h2', 'Today'), h('a', { href: '#/events' }, days ? `${days}-day streak` : 'Start a streak')),
      h('div.list', quests().map(q => h('div.item', h('span.grow', q.text, h('div.bar', { style: { 'margin-top': '.35rem' } }, h('i', { style: { width: `${q.have / q.goal * 100}%` } }))), h('b.num', `${q.have}/${q.goal}`))))),
    h('a.tile', { href: '#/puzzles/climb' }, h('div.row.tight', h('div', { style: { width: '4rem' } }, tierBadge(tier)), h('div.grow', h('h3', `Puzzles, ${tier.name}`), h('p', `Your puzzle rating is ${Math.round(pz.r)}. ${tier.next ? `${Math.ceil(tier.next.from - pz.r)} to go until ${tier.next.name}.` : 'There is nowhere higher to go.'}`)))),
    h('section.stack.s', h('div.row.apart', h('h2', 'Recent games'), games.length > 0 && h('a', { href: '#/you/games' }, 'All games')),
      games.length ? h('div.list', games.map(g => h('a.item', { href: `#/review/${g.id}` }, h('img', { src: resultIcon(g.result === g.me, !g.result, g.reason), width: 30, height: 30, alt: g.me === 'both' ? '' : g.result === g.me ? 'Won' : g.result ? 'Lost' : 'Drew' }), h('span.grow', h('b', g.me === 'b' ? g.white : g.black), h('div.small.soft', g.opening || `${Math.ceil(g.ucis.length / 2)} moves, ${g.reason}`)), h('span.small.soft', ago(g.at)))))
        : h('p.soft', 'Nothing yet. Your first game will show up here, ready to review.')));
  return store && onMe(greet);
}
