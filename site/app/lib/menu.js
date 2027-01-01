// What can sit in the top bar, and in which order.
import { isAdmin, isOwner, isStaff, me } from './net.js';
import { settings } from './store.js';

// id (also the address), name, icon, who may see it
const ALL = [
  ['play', 'Play', 'play'], ['puzzles', 'Puzzles', 'puzzle'], ['review', 'Review', 'review'], ['learn', 'Learn', 'learn'], ['openings', 'Openings', 'openings'],
  ['analysis', 'Analysis', 'analysis'], ['gym', 'Gym', 'gym'], ['events', 'Events', 'events'], ['news', 'News', 'news'], ['people', 'People', 'people'], ['you', 'You', 'you'],
  ['puzzles/daily', 'Daily puzzle', 'star'], ['people/top', 'Leaderboards', 'top'], ['people/live', 'Watch', 'eye'], ['people/clubs', 'Clubs', 'flag'], ['you/games', 'My games', 'list'],
  ['events/arena', 'Arena', 'bolt'], ['analysis/studies', 'Studies', 'book'], ['workshop', 'Workshop', 'brush'], ['settings', 'Settings', 'gear'],
  ['trust', 'Trust rank', 'medal', () => !!me.user], ['reports', 'Moderation', 'shield', isStaff], ['owner', 'Owner panel', 'crown', isAdmin]
];
export const USUAL = ['play', 'puzzles', 'review', 'learn', 'openings', 'analysis', 'gym', 'events', 'news', 'people', 'you'];
const menuItems = () => ALL.filter(x => !x[3] || x[3]()).map(([id, name, icon]) => ({ id, name: id === 'owner' && !isOwner() ? 'Admin panel' : name, icon }));
export const menuItem = id => menuItems().find(x => x.id === id);

export function menu() { // { bar: shown in order, rest: everything else }
  const saved = settings().menu, ids = Array.isArray(saved) && saved.length ? saved : USUAL, all = menuItems();
  const bar = [...new Set(ids)].map(id => all.find(x => x.id === id)).filter(Boolean);
  return { bar: bar.length ? bar : [all[0]], rest: all.filter(x => !bar.includes(x)) };
}
// Which item the page you are on belongs to: the longest address that fits
export const currentItem = (items, path) => items.filter(x => path === x.id || path.startsWith(x.id + '/')).sort((a, b) => b.id.length - a.id.length)[0]?.id;
