// Titles, role tags and badges that show up next to names.
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';
import { lum } from './colors.js';
import { h } from './dom.js';
import { trustPaw } from './trust.js';

const get = path => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY } }).then(r => (r.ok ? r.json() : []));
export const extras = { titles: [], badges: [] };
let loading;
export const loadExtras = again => {
  if (again) loading = null;
  return (loading ??= Promise.all([get('titles?select=*&order=sort,code'), get('badges?select=*&order=created_at,name')]).then(([titles, badges]) => Object.assign(extras, { titles, badges })).catch(() => { loading = null; }));
};
export const loadNotice = () => get('notice?select=body,updated_at').then(r => r[0]).catch(() => null);

export const ROLES = { owner: ['Owner', '#ffc857', 'Runs TrickyStray'], admin: ['Admin', '#b3486f', 'Helps run TrickyStray'], mod: ['Mod', '#1f8f63', 'Keeps games fair'] };
// dark or white text, whichever reads better on the colour
const ink = color => (lum(color) > 0.2 ? '#1a102b' : '#fff');
const pill = (text, color, about) => h('span.title-tag', { title: about, style: { background: color, color: ink(color) } }, text);
export const titleTag = code => { const t = extras.titles.find(x => x.code === code); return pill(code, t?.color || '#5b4a7a', t?.name || code); };

const ICONS = {
  paw: '<ellipse cx="12" cy="15.5" rx="4.5" ry="3.8"/><circle cx="6.3" cy="11" r="2"/><circle cx="10" cy="7.3" r="2.1"/><circle cx="14" cy="7.3" r="2.1"/><circle cx="17.7" cy="11" r="2"/>',
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM10.8 14h2.4v3h-2.4zM8 17h8v2.5H8zM4 5h2v4.5A3 3 0 0 1 4 7zM18 5h2v2a3 3 0 0 1-2 2.5z"/>',
  flag: '<path d="M6 3h2v18H6zM9 4h10l-3 4 3 4H9z"/>',
  bug: '<path d="M9 6a3 3 0 0 1 6 0zM7 8h10v6a5 5 0 0 1-10 0z"/><path d="M3 8l4 2M3 13h4M4 19l4-3M21 8l-4 2M21 13h-4M20 19l-4-3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
  heart: '<path d="M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5c0 3-2 6.5-9 11.5z"/>',
  brush: '<path d="M20 3l1 1-8.5 10-3-3zM8.5 12.5l3 3C11 19 7.5 20.5 3 20c2-1.5 1.5-3 2-5 .4-1.5 2-2.5 3.5-2.5z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  sword: '<path d="M20 3v4L11 16l-3-3 9-9.5zM5 12l7 7-1.8 1.8-2.4-2.3L5 21.3 2.7 19l2.8-2.8L3.2 13.8z"/>',
  puzzle: '<path d="M4 8h4.5a2.5 2.5 0 1 1 5 0H18v4.5a2.5 2.5 0 1 1 0 5V21H4z"/>',
  star: '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6-5.9-3.3-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/>',
  crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>',
  bolt: '<path d="M14 2L5 13.5h5.5L9 22l10-12.5h-6z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 10 3.5a7 7 0 0 0 10 11z"/>',
  fish: '<path d="M2 12c4-6 10-6 14-1.5L21 7c-1 3.5-1 6.5 0 10l-5-3.5C12 18 6 18 2 12z"/>',
  book: '<path d="M3 5c3-1 6-1 8 .8V20c-2-1.8-5-1.8-8-.8zM21 5c-3-1-6-1-8 .8V20c2-1.8 5-1.8 8-.8z"/>',
  shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>'
};
export const ICON_NAMES = Object.keys(ICONS);
export function badgeIcon(b, cls = '') {
  const el = h('span.medal' + cls, { title: b.about ? `${b.name}. ${b.about}` : b.name, role: 'img', 'aria-label': b.name, style: { background: b.color } });
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="#fff">${ICONS[b.icon] || ICONS.paw}</svg>`; // from the fixed list above, never from a player
  return el;
}
export const findBadge = id => extras.badges.find(b => b.id === id);

// Role tag, title, name, worn badge, trust rank
export function nameTag(p, cls = 'b') {
  const role = ROLES[p.role], worn = p.badge && findBadge(p.badge);
  return h(cls + '.named', role && pill(...role), p.title && titleTag(p.title), h('span' + (p.color ? `.nc-${p.color}` : ''), p.username), worn && badgeIcon(worn), !role && Number.isInteger(p.trust) && trustPaw(p.trust));
}
