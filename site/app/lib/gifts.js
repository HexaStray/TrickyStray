// Level, puzzle rating and achievements live in the player's own browser, so when an
// owner changes one it waits on the server until that player is here to pick it up.
import { dialog, h, toast } from './dom.js';
import { db, me } from './net.js';
import { ACHIEVEMENTS, checkAchievements, level, xpFor } from './progress.js';
import { store } from './store.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const OPEN = {
  level(v) { const xp = xpFor(clamp(v, 1, 200)); store.set('progress', { xp }); toast(`You are level ${level(xp).n} now`); },
  xp(v) { store.set('progress', { xp: Math.max(0, store.get('progress').xp + v) }); toast(v > 0 ? `You got ${v} XP` : `${-v} XP taken away`); },
  puzzle(v) { const r = clamp(v, 100, 3500); store.set('puzzles', { r, history: [...store.get('puzzles').history, r].slice(-200) }); toast(`Your puzzle rating is ${r} now`); },
  award(id) { const a = ACHIEVEMENTS.find(x => x[0] === id), { got } = store.get('progress'); if (!a || got[id]) return; store.set('progress', { got: { ...got, [id]: Date.now() } }); toast(`Achievement: ${a[1]}`); },
  award_back(id) { const got = { ...store.get('progress').got }; delete got[id]; store.set('progress', { got }); },
  note(text) { dialog('A message from TrickyStray', h('p', { style: { 'white-space': 'pre-wrap' } }, text), [['Okay', null, 'go']]); },
  timeout(until) { if (me.profile?.banned && new Date(until) > Date.now()) dialog('You have a time-out', h('p', `You can't play online until ${new Date(until).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. Bots, puzzles and lessons still work.`), [['Okay', null, 'go']]); }
};
const NUMBERS = ['level', 'xp', 'puzzle'];

let busy = false;
export async function openGifts() {
  // not before this browser has the account's own progress, or it would be overwritten
  if (busy || !me.user || !me.ready || me.liveGame || store.get('meta').owner !== me.user.id) return;
  busy = true;
  try {
    const { data } = await (await db()).rpc('take_gifts');
    for (const g of (data || []).sort((a, b) => a.id - b.id)) OPEN[g.kind]?.(NUMBERS.includes(g.kind) ? Math.round(+g.detail.value) || 0 : g.detail.value);
    if (data?.length) checkAchievements();
  } catch { /* they keep until next time */ }
  busy = false;
}
export function startGifts() {
  addEventListener('signed-in', openGifts);
  setInterval(() => { if (!document.hidden) openGifts(); }, 60_000);
}
