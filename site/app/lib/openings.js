import { loadJson } from './dom.js';

let index;
// [eco, name, moves], plus lookups by exact line and a set of every prefix
export const openings = () => (index ??= loadJson('app/data/openings.json').then(rows => {
  const byLine = new Map(), prefixes = new Set();
  for (const [eco, name, line] of rows) {
    byLine.set(line, { eco, name });
    for (let at = line.length; at > 0; at = line.lastIndexOf(' ', at - 1)) prefixes.add(line.slice(0, at));
  }
  return { rows, byLine, prefixes };
}).catch(e => { index = null; throw e; }));
export const bookMoves = async () => (await openings()).prefixes;

export async function nameOf(ucis) {
  const { byLine } = await openings();
  for (let n = Math.min(ucis.length, 36); n > 0; n--) {
    const hit = byLine.get(ucis.slice(0, n).join(' '));
    if (hit) return { ...hit, ply: n };
  }
  return null;
}
// Named continuations after a line: [{ uci, name, eco, count }]
export async function continuations(ucis) {
  const { rows, byLine } = await openings(), head = ucis.length ? ucis.join(' ') + ' ' : '', next = new Map();
  for (const [, , line] of rows) {
    if (!line.startsWith(head)) continue;
    const u = line.slice(head.length).split(' ')[0];
    if (u) next.set(u, (next.get(u) || 0) + 1);
  }
  return [...next].map(([uci, count]) => ({ uci, count, ...byLine.get(head + uci) })).sort((a, b) => b.count - a.count);
}
