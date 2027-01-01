// Rating cards with their own little line, a results bar and the activity grid.
import { ago, h, today } from './dom.js';
import { db, must } from './net.js';

const NS = 'http://www.w3.org/2000/svg';
const S = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
const W = 220, H = 64, PAD = 7;

// points: [{ v, note }], oldest first. The card shows the latest value until you hover.
export function ratingCard({ id, name, value, points = [], empty, href, unit = 'game' }) {
  // Linked accounts, refunds and the owner can all change a rating without a game
  if (points.length && Number.isFinite(value) && Math.abs(points[points.length - 1].v - value) > 1) points = [...points, { v: value, note: 'Adjusted since then' }];
  const big = h('div.num.card-num', value ?? '-'), sub = h('div.small.soft'), flat = points.length < 2;
  const diff = flat ? 0 : Math.round(points[points.length - 1].v - points[0].v);
  const rest = () => { big.textContent = value ?? '-'; sub.textContent = flat ? empty : `${diff > 0 ? 'Up ' : diff < 0 ? 'Down ' : 'Level'}${diff ? Math.abs(diff) : ''} over ${points.length === 2 ? `one ${unit}` : `${points.length - 1} ${unit}s`}`; };
  const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', role: 'img', 'aria-label': flat ? `${name}, no history yet` : `${name} went from ${Math.round(points[0].v)} to ${value}` });
  if (flat) svg.append(S('line', { class: 'none', x1: PAD, x2: W - PAD, y1: H / 2, y2: H / 2 }));
  else {
    const vs = points.map(p => p.v), lo = Math.min(...vs), span = Math.max(20, Math.max(...vs) - lo);
    const at = points.map((p, i) => [PAD + i * (W - PAD * 2) / (points.length - 1), H - PAD - (p.v - lo) / span * (H - PAD * 2)]);
    const line = at.map(p => p.map(n => n.toFixed(1)).join()).join(' '), hair = S('line', { class: 'hair', y1: 0, y2: H, visibility: 'hidden' }), dot = S('circle', { r: 4.5 });
    const show = i => { dot.setAttribute('cx', at[i][0]); dot.setAttribute('cy', at[i][1]); };
    const pick = i => { show(i); hair.setAttribute('x1', at[i][0]); hair.setAttribute('x2', at[i][0]); hair.setAttribute('visibility', 'visible'); big.textContent = Math.round(vs[i]); sub.textContent = points[i].note; };
    const leave = () => { show(at.length - 1); hair.setAttribute('visibility', 'hidden'); rest(); };
    svg.append(S('polygon', { points: `${PAD},${H} ${line} ${W - PAD},${H}` }), hair, S('polyline', { points: line }), dot);
    show(at.length - 1);
    svg.addEventListener('pointermove', e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W; pick(Math.max(0, Math.min(at.length - 1, Math.round((x - PAD) / (W - PAD * 2) * (at.length - 1))))); });
    svg.addEventListener('pointerleave', leave);
  }
  rest();
  return h('div.rating-card', { 'data-pool': id }, href ? h('a.card-name', { href }, name) : h('div.card-name', name), big, svg, sub);
}

// Every rated online game, turned into a rating after each one
export async function ratingHistory(userId) {
  const rows = must(await (await db()).from('games').select('white,black,pool,white_r,black_r,white_diff,black_diff,ended_at').or(`white.eq.${userId},black.eq.${userId}`).eq('status', 'done').eq('rated', true).not('white_diff', 'is', null).order('ended_at', { ascending: false }).limit(300)).reverse();
  const out = { average: [] }, now = {};
  for (const g of rows) {
    const w = g.white === userId, was = w ? g.white_r : g.black_r, v = was + (w ? g.white_diff : g.black_diff), note = `After a game ${ago(g.ended_at)}`;
    (out[g.pool] ??= [{ v: was, note: 'Where you started' }]).push({ v, note });
    if (g.pool === 'variants') continue;
    if (!out.average.length) out.average.push({ v: was, note: 'Where you started' });
    now[g.pool] = v;
    const all = Object.values(now);
    out.average.push({ v: all.reduce((a, b) => a + b) / all.length, note });
  }
  return out;
}

export function resultsBar(won, drew, lost) {
  const n = won + drew + lost, parts = [['won', 'Won', won], ['drew', 'Drawn', drew], ['lost', 'Lost', lost]];
  return h('div.stack.s', h('div.results', { role: 'img', 'aria-label': `${won} won, ${drew} drawn, ${lost} lost` }, n ? parts.filter(p => p[2]).map(([c, t, k]) => h('i.' + c, { style: { flex: k }, title: `${t}: ${k}` })) : h('i', { style: { flex: 1 } })),
    h('div.row', { style: { gap: '1.1rem' } }, parts.map(([c, t, k]) => h('span.key-item', h('i.' + c), `${t} `, h('b', k), n ? h('span.soft', ` ${Math.round(k / n * 100)}%`) : null))));
}

// Points earned per day over the last few months. Darker to brighter, one hue.
export function activity(days, weeks = 18) {
  const end = new Date(), start = new Date(end);
  start.setDate(end.getDate() - (end.getDay() + 6) % 7 - (weeks - 1) * 7);
  const cells = [], note = h('p.small.soft', 'Hover or tap a day.');
  let active = 0;
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const xp = days[today(d)] || 0, text = `${d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}: ${xp ? `${xp} points` : 'nothing'}`;
    if (xp) active++;
    const say = () => { note.textContent = text; };
    cells.push(h('i' + (xp ? `.l${xp < 40 ? 1 : xp < 100 ? 2 : xp < 200 ? 3 : 4}` : ''), { title: text, onpointerenter: say, onclick: say }));
  }
  return h('div.stack.s', h('div.days', { role: 'img', 'aria-label': `Active on ${active} of the last ${cells.length} days`, style: { '--weeks': weeks } }, cells), note);
}
