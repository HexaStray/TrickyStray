// Trust ranks. The server counts the points (see trust_parts in the database);
// this only holds the names and what each rank is good for.
import { h } from './dom.js';

export const TRUST = [
  { name: 'New User', from: 0, color: '#4a90d9', perks: ['Play everything, rated games too', 'Five friend requests a day', 'Join one club'] },
  { name: 'User', from: 10, color: '#2a9d68', perks: ['Upload your own profile picture', 'As many friends and clubs as you like'] },
  { name: 'Known User', from: 40, color: '#d9792b', perks: ['Start a club', 'Give your name a colour'] },
  { name: 'Trusted User', from: 100, color: '#8f5fe8', perks: ['Apply to be a mod or a news writer', 'Run up to three clubs', 'Special name colours', 'Your reports get looked at first'] }
];
export const WAIT_DAYS = 2; // how old an account has to be for the top rank
export const NAME_COLORS = [['rose', 2], ['amber', 2], ['mint', 2], ['sky', 2], ['violet', 2], ['coral', 2], ['sunset', 3], ['ocean', 3], ['aurora', 3], ['candy', 3], ['gold', 3], ['rainbow', 3]];
const PAW = '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="15.5" rx="4.8" ry="4"/><circle cx="6" cy="11" r="2.2"/><circle cx="9.8" cy="7" r="2.3"/><circle cx="14.2" cy="7" r="2.3"/><circle cx="18" cy="11" r="2.2"/></svg>';
export function trustPaw(level, cls = '') {
  const t = TRUST[level] || TRUST[0], el = h('span.paw' + cls, { title: t.name, role: 'img', 'aria-label': t.name, style: { color: t.color } });
  el.innerHTML = PAW;
  return el;
}
export const trustPill = level => h('a.trust-pill', { href: '#/trust' }, trustPaw(level), (TRUST[level] || TRUST[0]).name);
