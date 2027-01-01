// Accounts, syncing and live games.
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';
import { SYNCED, store } from './store.js';
import { loadExtras } from './tags.js';

let client, loading;
const names = new Map(); // other players, as last seen
const watchers = new Set();
export const me = { user: null, profile: null, ratings: {}, links: [], liveGame: null, blocked: new Set(), ready: false };
export const onMe = fn => { watchers.add(fn); return () => watchers.delete(fn); };
const tell = () => { for (const fn of watchers) fn(me); };

const AUTH_KEY = 'trickystray-auth';
export const db = () => (loading ??= import('../vendor/supabase.js').then(({ createClient }) => {
  client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: AUTH_KEY, detectSessionInUrl: false } });
  client.auth.onAuthStateChange((event, session) => {
    // leaving this callback quickly matters: the client holds a lock while it runs
    setTimeout(() => signedIn(event, session?.user || null), 0);
  });
  return client;
}));

const FRIENDLY = [
  [/invalid login/i, 'That email and password do not match.'],
  [/already registered|already been registered/i, 'There is already an account with that email. Sign in instead.'],
  [/profiles_username|database error saving/i, 'That username is taken or not allowed.'],
  [/profiles_username_key/i, 'Somebody already has that username.'],
  [/row-level security|new row violates/i, 'You cannot upload right now. Try again later.'],
  [/titles_|badges_/i, 'That does not fit. Use short names and plain letters.'],
  [/13 or older/i, 'You must be 13 or older to join.'],
  [/rate limit|too many/i, 'Too many tries. Wait a few minutes.'],
  [/email not confirmed/i, 'Check your email for the confirmation link first.'],
  [/failed to fetch|network/i, 'No connection. Check your internet and try again.']
];
export function friendly(e) {
  const text = e?.message || String(e);
  return FRIENDLY.find(([re]) => re.test(text))?.[1] || text;
}
// What the server will let you do. These only decide which buttons show up.
export const RANKS = { player: 0, mod: 1, admin: 2, owner: 3 };
export const isStaff = () => RANKS[me.profile?.role] >= 1;
export const isAdmin = () => RANKS[me.profile?.role] >= 2;
export const isOwner = () => me.profile?.role === 'owner';
export const canPost = () => isStaff() || !!me.profile?.writer;
export const must = res => { if (res.error) throw new Error(friendly(res.error)); return res.data; };

export async function start() {
  loadExtras();
  let had = false;
  try { had = !!localStorage.getItem(AUTH_KEY); } catch { /* storage blocked */ }
  if (had) { try { await db(); } catch { me.ready = true; tell(); } } else { me.ready = true; tell(); }
}

let beat;
async function signedIn(event, user) {
  if (event === 'TOKEN_REFRESHED' || (user && me.user?.id === user.id && me.profile)) return;
  clearInterval(beat);
  me.ready = !user;
  Object.assign(me, { user, profile: null, ratings: {}, links: [], liveGame: null, blocked: new Set() });
  if (user) {
    try {
      store.setGuest(false);
      if (store.get('meta').owner && store.get('meta').owner !== user.id) dirty.clear();
      const mine = store.isFor(user.id);
      await refreshMe();
      await pull(mine);
      store.claim(user.id); // only now, so a lost connection halfway can't mix things up
      touch();
      beat = setInterval(touch, 60_000);
      const { game } = await call('play', { do: 'current' });
      me.liveGame = game;
    } catch (e) { console.warn(e); }
  }
  me.ready = true;
  tell();
  if (user) dispatchEvent(new Event('signed-in'));
}
export async function refreshMe() {
  await loadExtras();
  const c = await db(), id = me.user.id;
  const [p, r, l, b] = await Promise.all([
    c.from('profiles').select('*').eq('id', id).maybeSingle(),
    c.from('ratings').select('*').eq('user_id', id),
    c.from('linked_accounts').select('*').eq('user_id', id),
    c.from('blocks').select('blocked')
  ]);
  names.delete(id);
  me.profile = must(p); me.links = must(l); me.blocked = new Set((b.data || []).map(x => x.blocked));
  me.ratings = Object.fromEntries(must(r).map(x => [x.pool, x]));
  tell();
}
// Stops someone from finding you in games, challenging you or adding you. They aren't told.
export async function block(id, on) {
  must(await (await db()).rpc('block_player', { target: id, on_off: on }));
  if (on) me.blocked.add(id); else me.blocked.delete(id);
  tell();
}
export async function touch() {
  if (!me.user) return;
  const { data: level } = await (await db()).rpc('touch');
  if (!me.profile || !Number.isInteger(level) || level === me.profile.trust) return;
  const up = level > me.profile.trust;
  await refreshMe();
  if (up) dispatchEvent(new CustomEvent('ranked-up', { detail: level }));
}

export async function signUp({ username, email, password }) {
  const c = await db();
  if (!must(await c.rpc('username_free', { name: username }))) throw new Error('That username is taken.');
  const d = must(await c.auth.signUp({ email, password, options: { data: { username, is_13: 'true' }, emailRedirectTo: location.origin + location.pathname } }));
  return !!d.session; // false: they still have to confirm by email
}
export const signIn = async (email, password) => must(await (await db()).auth.signInWithPassword({ email, password }));
export async function signOut() {
  await push(true);
  must(await (await db()).auth.signOut({ scope: 'local' }));
  // it is all in the account now, so don't leave it lying around for the next person
  if (!dirty.size) { pulling = true; store.clear(); pulling = false; }
}
export const resetPassword = async email => must(await (await db()).auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
export const newPassword = async password => must(await (await db()).auth.updateUser({ password }));
export async function finishReset(hash) { // link from a reset or confirm email
  const p = new URLSearchParams(hash), access_token = p.get('access_token'), refresh_token = p.get('refresh_token');
  if (!access_token) throw new Error(p.get('error_description') || 'That link did not work.');
  must(await (await db()).auth.setSession({ access_token, refresh_token }));
  return p.get('type');
}

export async function call(fn, body) {
  const c = await db(), { data: { session } } = await c.auth.getSession();
  if (!session) throw new Error('Sign in first.');
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
  } catch { throw new Error('No connection. Check your internet and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || 'The server did not answer properly.');
  return data;
}

// ---- saved data follows the account
const dirty = new Set();
let pushTimer, pulling = false;
store.on('*', key => {
  if (!me.user || pulling || !SYNCED.includes(key)) return;
  dirty.add(key);
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 4000);
});
async function push(now) {
  clearTimeout(pushTimer);
  if (!me.user || !dirty.size) return;
  const keys = [...dirty];
  dirty.clear();
  const rows = keys.map(key => ({ user_id: me.user.id, key, value: pack(key), updated_at: new Date(store.changedAt(key) || Date.now()).toISOString() }));
  const { error } = await (await db()).from('user_data').upsert(rows);
  if (error) { keys.forEach(k => dirty.add(k)); if (!now) pushTimer = setTimeout(push, 30_000); }
}
function pack(key) { // keep the library small enough to send
  const v = store.get(key);
  if (key !== 'library') return v;
  return { games: v.games.slice(0, 150).map((g, i) => (i < 25 ? g : { ...g, review: undefined })) };
}
// mine: what is in this browser was already this account's. If not, somebody played here
// before signing in, and that must never replace what the account has saved.
async function pull(mine) {
  const rows = must(await (await db()).from('user_data').select('*').eq('user_id', me.user.id));
  pulling = true;
  const theirs = new Set();
  for (const r of rows) {
    if (!SYNCED.includes(r.key)) continue;
    theirs.add(r.key);
    if (r.key === 'library') {
      const mine = store.get('library').games, ids = new Set(mine.map(g => g.id));
      const extra = r.value.games.filter(g => !ids.has(g.id));
      if (extra.length) store.set('library', { games: [...mine, ...extra].sort((a, b) => b.at - a.at) }, { quiet: true });
      if (mine.length) dirty.add('library');
    } else if (!mine || Date.parse(r.updated_at) > store.changedAt(r.key)) store.set(r.key, r.value, { quiet: true });
    else dirty.add(r.key);
  }
  for (const k of SYNCED) if (!theirs.has(k) && store.changedAt(k)) dirty.add(k);
  pulling = false;
  if (dirty.size) pushTimer = setTimeout(push, 1500);
}

// ---- live
// Calls back with every change to one game. Polls too, in case the socket drops.
export async function watchGame(id, onChange, onChat) {
  const c = await db();
  let last = '';
  const give = g => {
    const key = `${g.ply}|${g.status}|${g.draw_offer}`;
    if (key !== last) { last = key; onChange(g); }
  };
  const load = async () => { const { data } = await c.from('games').select('*').eq('id', id).maybeSingle(); if (data) give(data); };
  const ch = c.channel(`game-${id}`, { config: { broadcast: { self: false } } })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, p => give(p.new))
    .on('broadcast', { event: 'say' }, ({ payload }) => onChat?.(payload))
    .subscribe(s => { if (s === 'SUBSCRIBED') load(); });
  await load();
  const poll = setInterval(load, 5000);
  const wake = () => { if (!document.hidden) load(); };
  document.addEventListener('visibilitychange', wake);
  return {
    say: payload => ch.send({ type: 'broadcast', event: 'say', payload }),
    give,
    stop() { clearInterval(poll); document.removeEventListener('visibilitychange', wake); c.removeChannel(ch); }
  };
}
// One shared channel for open games, challenges and games that start with you in them
const lobby = { subs: new Set(), ch: null };
export async function watchLobby(fn) {
  lobby.subs.add(fn);
  if (!lobby.ch) {
    const c = await db(), id = me.user?.id, tellAll = p => lobby.subs.forEach(f => f(p));
    if (!id) return () => lobby.subs.delete(fn);
    lobby.ch ??= c.channel('lobby')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seeks' }, tellAll)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'games', filter: `white=eq.${id}` }, tellAll)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'games', filter: `black=eq.${id}` }, tellAll)
      .subscribe();
  }
  return () => lobby.subs.delete(fn);
}
export async function closeLobby() { if (lobby.ch) { const ch = lobby.ch; lobby.ch = null; (await db()).removeChannel(ch); } }
export function setLive(id) { if (me.liveGame !== id) { me.liveGame = id; tell(); } }
export async function people(ids) {
  await loadExtras();
  const want = [...new Set(ids)].filter(i => i && !names.has(i));
  if (want.length) for (const p of must(await (await db()).from('profiles').select('id,username,avatar,title,role,badge,trust,color,last_seen').in('id', want))) names.set(p.id, p);
  return id => names.get(id) || { id, username: 'Someone', avatar: 'ghost' };
}
export const online = p => p.last_seen && Date.now() - Date.parse(p.last_seen) < 130_000;
// Engines stay off while you have a live game running.
export const engineLocked = () => !!me.liveGame;
