// Challenges and friend requests that arrive while you are somewhere else on the site.
import { h, toast, dialog } from './dom.js';
import { VARIANTS } from '../core/chess.js';
import { call, closeLobby, db, me, onMe, people, setLive, watchLobby } from './net.js';

let who = null, off = null, open = new Map();
export function startInbox() {
  onMe(() => { if (me.user?.id !== who) { who = me.user?.id || null; off?.(); off = null; closeLobby().then(() => { if (who) listen(); }); } });
}
async function listen() {
  const mine = who;
  const stop = await watchLobby(onChange);
  if (mine !== who) { stop(); return; }
  off = stop;
  const { data } = await (await db()).from('friends').select('asked_by').eq('accepted', false);
  const n = (data || []).filter(f => f.asked_by !== me.user.id).length;
  const { data: answers } = await (await db()).from('applications').select('id,kind,status,reply').eq('user_id', me.user.id).in('status', ['accepted', 'rejected']).gt('decided_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('decided_at', { ascending: false }).limit(1);
  const news = answers?.[0];
  let told = '';
  try { told = localStorage.getItem('trickystray-answer'); } catch { /* tell them again next time */ }
  if (news && told !== news.id) {
    try { localStorage.setItem('trickystray-answer', news.id); } catch { /* fine */ }
    const job = news.kind === 'mod' ? 'a mod' : 'a news writer';
    dialog(news.status === 'accepted' ? `You are ${job} now` : 'About your application', h('div.stack.s', h('p', news.status === 'accepted' ? (news.kind === 'mod' ? 'The shield at the top opens the moderation desk.' : 'Open News and press Write a post.') : `You did not become ${job} this time. You can apply again in a week.`), news.reply && h('p', `They wrote: ${news.reply}`)), [['Okay', null, 'go']]);
  }
  if (n) toast(n === 1 ? 'Someone wants to be your friend. See People.' : `${n} friend requests are waiting in People.`);
}
async function onChange({ table, eventType, new: row, old }) {
  if (table === 'games' && row?.id) { // a challenge or seek of yours was taken
    open.forEach(close => close()); open.clear();
    if (me.liveGame !== row.id) { setLive(row.id); location.hash = `#/game/${row.id}`; }
    return;
  }
  if (eventType === 'DELETE') { open.get(old?.id)?.(); open.delete(old?.id); return; }
  if (eventType !== 'INSERT' || row.to_user !== me.user?.id || me.liveGame || (location.hash === '#/play' && document.querySelector('.ask'))) return;
  const p = (await people([row.user_id]))(row.user_id);
  open.set(row.id, dialog(`${p.username} challenged you`, h('p', `${row.base / 60} min${row.inc ? ` + ${row.inc}s` : ''}, ${VARIANTS[row.variant].name}, ${row.rated ? 'rated' : 'casual'}.`), [
    ['No thanks', () => { call('play', { do: 'cancel', seek: row.id }).catch(() => {}); }],
    ['Accept', async () => { try { const { game } = await call('play', { do: 'accept', seek: row.id }); setLive(game); location.hash = `#/game/${game}`; } catch (e) { toast(e.message); } }, 'go']
  ]));
}
