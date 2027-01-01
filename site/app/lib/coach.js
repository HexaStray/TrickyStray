import { h, sample, fill } from './dom.js';
import { settings, store } from './store.js';
import { COACHES } from '../data/coaches.js';

export { COACHES };
export const coach = (id = settings().coach) => COACHES.find(c => c.id === id) || COACHES[0];
export const line = (kind, id) => sample(coach(id).lines[kind] || coach(id).lines.good);

const KIND = {
  brilliant: 'great', miracle: 'great', great: 'great', best: 'good', excellent: 'good', good: 'good', forced: 'good', tricky: 'good', gambit: 'good',
  book: 'book', okay: 'fine', inaccuracy: 'fine', mistake: 'bad', miss: 'bad', blunder: 'awful', catastrophe: 'awful'
};
export function comment(rank, why) {
  if (settings().talk === 'quiet' && why) return why;
  return `${line(KIND[rank] || 'good')}${why ? ' ' + why : ''}`;
}

export function speak(text) {
  if (!settings().voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const i = COACHES.indexOf(coach());
  u.pitch = [1.5, 1.1, 0.8, 0.6, 1.3, 0.9, 0.7, 1.2][i];
  u.rate = [1, 1.15, 0.9, 1.05, 1.1, 0.85, 0.95, 0.95][i];
  speechSynthesis.speak(u);
}

// The coach peeking over the top of a panel, with a speech bubble
export function coachBox(first = line('hello')) {
  const text = h('p'), img = h('img', { alt: '' }), name = h('a.coach-name', { href: '#/settings/coach' });
  const el = h('div.coach', img, h('div.bubble', { 'aria-live': 'polite' }, name, text));
  const show = () => { const c = coach(); img.src = c.art; fill(name, c.name); };
  show();
  const off = store.on('settings', show);
  const say = (t, { aloud = true } = {}) => { fill(text, t); if (aloud) speak(typeof t === 'string' ? t : text.textContent); };
  say(first, { aloud: false });
  return { el, say, off };
}
