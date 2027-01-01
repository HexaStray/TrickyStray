// The newest post, for the dot next to News and the line on the Play page.
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';

let asked;
const ask = () => fetch(`${SUPABASE_URL}/rest/v1/news?select=id,title,published_at&published=is.true&order=published_at.desc&limit=1`, { headers: { apikey: SUPABASE_KEY } }).then(r => (r.ok ? r.json() : [])).then(r => r[0] || null).catch(() => null);
export function latest(again) {
  if (again || !asked) asked = ask();
  return asked;
}
const SEEN = 'trickystray-news';
const seen = () => { try { return localStorage.getItem(SEEN) || ''; } catch { return ''; } };
export const unread = post => !!post && post.published_at > seen();
export const markSeen = at => { if (at > seen()) { try { localStorage.setItem(SEEN, at); } catch { /* the dot stays */ } dispatchEvent(new Event('news')); } };
