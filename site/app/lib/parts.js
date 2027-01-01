// Pieces of interface used on several pages.
import { h, fill, clock, dialog } from './dom.js';
import { catArt } from './cats.js';
import { settings } from './store.js';
import { winPct, showScore, isMate } from './engine.js';
import { RANK } from '../data/ranks.js';
import { colorOf } from '../core/chess.js';

const NS = 'http://www.w3.org/2000/svg';
const S = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

const ICONS = {
  play: 'M7 4l13 8-13 8z', puzzle: 'M4 8h4a2.5 2.5 0 1 1 5 0h4v4a2.5 2.5 0 1 1 0 5v3H4z', review: 'M4 19V5m0 14h16M8 15l4-5 3 3 5-7', learn: 'M3 6l9-3 9 3-9 4zM7 9v6c3 3 7 3 10 0V9',
  more: 'M5 12h.01M12 12h.01M19 12h.01', gear: 'M4 7h9m6 0h1M4 17h1m6 0h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', openings: 'M6 3h8l4 4v14H6zM9 11h6M9 15h6', analysis: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', gym: 'M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11', events: 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8M7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-3M7.5 9h6M7.5 13h6', people: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.5 3 5.5', you: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 20c.5-4 3-5.5 7-5.5s6.5 1.5 7 5.5',
  star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.7 9.6 9z', top: 'M4 20v-7h5v7M9 20V5h6v15M15 20v-9h5v9', flag: 'M6 21V4h12l-3 4 3 4H6', list: 'M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', book: 'M12 6c-2-1.5-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v13.5',
  brush: 'M20 4l-9 9-3 1-1 3c-.5 1.5-2 2.5-4 2.5 1-1 1-2 1.5-3.5C5 14 6.5 13 8 13l9-9z', eye: 'M2.5 12c5-8 14-8 19 0-5 8-14 8-19 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', medal: 'M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM9 12.5L7.5 21l4.5-2.5 4.5 2.5L15 12.5', shield: 'M12 3l7.5 2.5v6c0 4.5-3 7.7-7.5 9.5-4.5-1.8-7.5-5-7.5-9.5v-6zM9 12l2 2 4-4', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', crown: 'M4 8l4 4 4-7 4 7 4-4-2 11H6z', bell: 'M6 17h12l-1.5-3V10a4.5 4.5 0 0 0-9 0v4zM10 20h4'
};
export const icon = name => {
  const s = S('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': ['more', 'grip'].includes(name) ? 4 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  s.append(S('path', { d: ICONS[name] }));
  return s;
};
export const face = (src, cls = '') => h('img.face' + cls, { src, alt: '', loading: 'lazy' });
export { catArt };

export function playerBar(p, { timed = true, mine = false } = {}) {
  const time = h('div.clock'), taken = h('div.taken');
  const rating = h('span.soft', p.rating ? ` ${p.rating}` : '');
  const el = h('div.player' + (mine ? '.mine' : ''), face(p.art), h('div.who', p.tag || h('b', p.name), rating, taken), timed && time);
  let warned = false;
  return {
    el,
    time(ms, running) {
      time.textContent = clock(ms);
      time.classList.toggle('run', running);
      const low = running && ms < settings().lowTime * 1000;
      time.classList.toggle('low', low);
      if (low && !warned) { warned = true; return true; }
      if (!low && ms > settings().lowTime * 1000 + 3000) warned = false;
    },
    taken(pos, color, start) { // what this side has captured since the start position
      const count = b => b.reduce((n, x) => { if (x && colorOf(x) !== color) n[x.toLowerCase()] = (n[x.toLowerCase()] || 0) + 1; return n; }, { p: 0, n: 0, b: 0, r: 0, q: 0 });
      const { k, ...full } = count(start.board), left = count(pos.board);
      const lead = pos.material(color) - pos.material(color === 'w' ? 'b' : 'w');
      fill(taken, Object.keys(full).flatMap(t => Array.from({ length: Math.max(0, full[t] - (left[t] || 0)) }, () => h(`i.pc.${color === 'w' ? 'b' : 'w'}${t}`))), lead > 0 && h('b', `+${lead}`));
    }
  };
}

// The trail. With a review it is also the evaluation graph.
export function makeTrail(onPick) {
  const inner = h('div.trail-in'), el = h('div.trail', { 'aria-label': 'Moves' }, inner);
  let at = -1;
  return {
    el,
    draw(game, moves, current) {
      el.classList.toggle('flat', !moves);
      const n = game.ply, W = Math.max(n * 30 + 30, el.clientWidth || 300), H = 100;
      const x = i => (n < 2 ? 24 : 20 + i * (W - 40) / Math.max(n - 1, Math.floor((W - 40) / 34)));
      const y = i => { const m = moves?.[i]; return m ? 84 - winPct(m.cp) * 0.68 : 50; };
      inner.style.width = W + 'px';
      const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      svg.append(S('line', { class: 'mid', x1: 0, x2: W, y1: 50, y2: 50 }));
      const pts = game.moves.map((_, i) => `${x(i)},${y(i)}`);
      if (pts.length > 1) svg.append(S('polyline', { class: 'path', points: pts.join(' '), 'vector-effect': 'non-scaling-stroke' }));
      const plain = id => !id || ['best', 'excellent', 'good', 'book', 'forced', 'okay'].includes(id);
      fill(inner, svg, game.sans.map((san, i) => {
        const m = moves?.[i], white = game.positions[i].turn === 'w';
        const b = h('button.step' + (i === current ? '.on' : ''), { style: { left: x(i) + 'px', top: y(i) + '%' }, 'aria-label': `${san}${m ? ', ' + RANK[m.rank].name : ''}`, title: san + (m ? ` ${RANK[m.rank].name}` : ''), onclick: () => onPick(i) });
        if (m && (!plain(m.rank) || n < 50 || i === current)) b.append(h('img', { src: RANK[m.rank].art, alt: '' }));
        else { b.classList.add('minor'); b.style.background = m ? 'var(--soft)' : white ? '#fff' : '#8765b4'; }
        return b;
      }));
      if (current !== at) { at = current; const on = inner.querySelector('.on'); if (on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2, behavior: settings().motion ? 'smooth' : 'auto' }); }
    }
  };
}

export function moveList(onPick) {
  const el = h('div.moves.grow');
  return {
    el,
    draw(game, moves, current) {
      const rows = [], first = game.positions[0];
      let no = first.full;
      const cell = i => h('button' + (i === current ? '.on' : ''), { onclick: () => onPick(i) }, game.sans[i], moves?.[i] && h('img', { src: RANK[moves[i].rank].art, alt: RANK[moves[i].rank].name }));
      let i = 0;
      if (first.turn === 'b' && game.ply) { rows.push(h('span', `${no}.`), h('span', '...'), cell(0)); i = 1; no++; }
      for (; i < game.ply; i += 2) { rows.push(h('span', `${no++}.`), cell(i), i + 1 < game.ply ? cell(i + 1) : h('span')); }
      fill(el, rows);
      const on = el.querySelector('.on');
      if (on) el.scrollTop = on.offsetTop - el.offsetTop - el.clientHeight / 2;
    }
  };
}
export function evalBar() {
  const white = h('i'), low = h('b'), high = h('b.top'), el = h('div.eval', white, low, high);
  return {
    el,
    set(cp, flipped) {
      const pct = isMate(cp) ? (cp > 0 ? 100 : 0) : Math.max(4, Math.min(96, winPct(cp)));
      white.style.height = pct + '%';
      el.classList.toggle('flip', !!flipped);
      low.textContent = cp >= 0 ? showScore(cp, true).replace('+', '') : '';
      high.textContent = cp < 0 ? showScore(cp, true).replace('-', '') : '';
      el.title = `Evaluation ${showScore(cp)}`;
    }
  };
}
export const stepButtons = go => h('div.steps', [['«', 'First move', -999], ['‹', 'Back', -1], ['›', 'Forward', 1], ['»', 'Last move', 999]].map(([t, label, d]) => h('button.btn', { 'aria-label': label, onclick: () => go(d) }, t)));
// left/right arrow keys, F to flip. Returns a cleanup function.
export function boardKeys(map) {
  const fn = e => {
    if (e.target.closest?.('input, select, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    const run = map[e.key] || map[e.key.toLowerCase()];
    if (run) { e.preventDefault(); run(); }
  };
  addEventListener('keydown', fn);
  return () => removeEventListener('keydown', fn);
}
// Zen mode hides everything but the board, the players and the buttons
export function zen(on = !document.body.classList.contains('zen')) {
  document.body.classList.toggle('zen', on);
  document.querySelector('.zen-out')?.remove();
  if (on) document.body.append(h('button.btn.zen-out', { onclick: () => zen(false) }, 'Leave zen mode'));
  dispatchEvent(new Event('resize'));
}
export const KEYS = [['←', 'Previous move'], ['→', 'Next move'], ['↑', 'First move'], ['↓', 'Last move'], ['F', 'Flip the board'], ['H', 'Hint'], ['U', 'Take back'], ['X', 'Clear premoves and arrows'], ['Z', 'Zen mode, just the board'], ['?', 'Show this list']];
export const showKeys = () => dialog('Keyboard shortcuts', h('div.list', KEYS.map(([k, t]) => h('div.item', h('span.key', k), t))), [['Close']]);
export const head = (title, text, side) => h('header.page-head', h('div', h('h1', title), text && h('p', text)), side);
export const subnav = (items, current) => h('nav.subnav', items.map(([href, text]) => h('a', { href, 'aria-current': href === current ? 'page' : null }, text)));
export const resultIcon = (won, drew, reason) => `assets/end/${drew ? 'stalemateDraw' : (/mate|check|hill|horde/.test(reason) ? 'checkmate' : 'resign') + (won ? 'Win' : 'Lose')}.svg`;
