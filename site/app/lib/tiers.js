// Puzzle ranks. Each needs a hundred or two more rating than the last.
const T = [
  ['wood', 'Wood', 0, '#b07a48', '#7a4f2a'], ['stone', 'Stone', 800, '#a9a5b3', '#6f6b7c'], ['bronze', 'Bronze', 1000, '#d08a4e', '#8f5524'], ['iron', 'Iron', 1200, '#7d8796', '#4b5463'], ['silver', 'Silver', 1400, '#dfe5ee', '#98a3b5'],
  ['gold', 'Gold', 1600, '#ffcf4d', '#c4871a'], ['platinum', 'Platinum', 1800, '#a8efe2', '#4aa597'], ['emerald', 'Emerald', 2000, '#4fd08a', '#1d7d4c'], ['diamond', 'Diamond', 2200, '#9ad7ff', '#3f86d6'], ['obsidian', 'Obsidian', 2450, '#5a3d8a', '#1b0f33']
].map(([id, name, from, a, b], n) => ({ id, name, from, a, b, n }));
T.forEach((t, i) => { t.next = T[i + 1] || null; });
export const TIERS = T;
export const tierOf = r => T.findLast(t => r >= t.from) || T[0];

// A paw-print medal that gains a point with every rank
export function tierBadge(t) {
  const sides = 3 + t.n, pts = [];
  for (let i = 0; i < sides * 2; i++) {
    const a = Math.PI * i / sides - Math.PI / 2, r = i % 2 ? 41 : 48;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  const box = document.createElement('div');
  box.innerHTML = `<svg viewBox="0 0 100 100" role="img" aria-label="${t.name}"><polygon points="${pts.join(' ')}" fill="${t.b}" stroke="${t.b}" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="50" r="33" fill="${t.a}"/><g fill="${t.b}"><ellipse cx="50" cy="59" rx="12.5" ry="10"/><ellipse cx="34" cy="47" rx="5" ry="6.5"/><ellipse cx="44.5" cy="38" rx="5" ry="6.8"/><ellipse cx="55.5" cy="38" rx="5" ry="6.8"/><ellipse cx="66" cy="47" rx="5" ry="6.5"/></g></svg>`;
  return box.firstChild;
}
