import { $, dialog, fill, h, toast } from './lib/dom.js';
import { applyPieces } from './lib/pieces.js';
import { VERSION } from './config.js';
import { applyBoard } from './lib/boards.js';
import './lib/install.js';
import { applyTheme, onDevice } from './lib/themes.js';
import { TRUST, trustPaw } from './lib/trust.js';
import { isGuest, settings, store } from './lib/store.js';
import { currentItem, menu, USUAL } from './lib/menu.js';
import { latest, unread } from './lib/news.js';
import { catArt, icon, zen } from './lib/parts.js';
import { checkAchievements } from './lib/progress.js';
import { startPatrol } from './lib/straycheck.js';
import { db, finishReset, friendly, isAdmin, isOwner, isStaff, me, onMe, start } from './lib/net.js';
import { loadNotice } from './lib/tags.js';
import { startInbox } from './lib/inbox.js';
import { startGifts } from './lib/gifts.js';

const PAGES = { ...Object.fromEntries(USUAL.map(id => [id, id])), reports: 'reports', trust: 'trust', settings: 'settings', account: 'account', owner: 'owner', game: 'game', player: 'player', workshop: 'workshop' };
const page = $('#page');
let cleanup = null, visit = 0, shown = '';

function applySettings() {
  const s = settings(), root = document.documentElement;
  applyTheme(s.theme);
  applyBoard();
  if (root.dataset.bar !== s.bar) root.dataset.bar = s.bar === 'left' ? 'left' : 'top';
  root.style.setProperty('--text', s.text / 100);
  root.classList.toggle('no-motion', !s.motion);
  root.classList.toggle('big-targets', s.bigTargets);
  const look = s.pieces + s.shape;
  if (applySettings.look !== look) { applySettings.look = look; applyPieces(); }
  $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

// The bar holds what fits. Everything else is under More.
let hidden = [], fresh = false, waiting = 0;
const path = () => location.hash.replace(/^#\/?/, '');
const wide = matchMedia('(min-width: 1041px)');
function chrome(current = shown) {
  const { bar, rest } = menu(), at = currentItem(bar, path()), nav = $('.nav'), on = id => (id === current ? 'page' : null);
  const link = x => h('a', { href: `#/${x.id}`, 'aria-current': x.id === at ? 'page' : null }, icon(x.icon), h('span', x.name), x.id === 'news' && fresh && h('i.dot-new', { title: 'New post' }), x.id === 'reports' && waiting > 0 && h('b.count', waiting));
  const extra = (list, shownHere) => h('button.more', { 'aria-current': !shownHere.some(x => x.id === currentItem(shownHere, path())) && currentItem(list, path()) ? 'page' : null, onclick: () => more(list) }, icon('more'), h('span', 'More'));
  const fit = n => { hidden = [...bar.slice(n), ...rest]; fill(nav, bar.slice(0, n).map(link), hidden.length > 0 && extra(hidden, bar.slice(0, n))); };
  let n = bar.length;
  fit(n);
  if (wide.matches && settings().bar !== 'left') while (n > 1 && nav.scrollWidth > nav.clientWidth + 1) fit(--n);
  const art = me.profile ? catArt(me.profile.avatar) : null, desk = isOwner() ? 'Owner panel' : 'Admin panel';
  fill($('.top-side'),
    me.liveGame && current !== 'game' && h('a.btn.go.s', { href: `#/game/${me.liveGame}` }, 'Back to your game'),
    isStaff() && h('a.icon-btn', { href: '#/reports', 'aria-label': `Moderation, ${waiting} waiting`, title: 'Moderation', 'aria-current': on('reports') }, icon('shield'), waiting > 0 && h('b.count', waiting > 99 ? '99+' : waiting)),
    isAdmin() && h('a.icon-btn', { href: '#/owner', 'aria-label': desk, title: desk, 'aria-current': on('owner') }, icon('crown')),
    h('a.icon-btn', { href: '#/settings', 'aria-label': 'Settings', title: 'Settings', 'aria-current': on('settings') }, icon('gear')),
    me.user ? h('a.me', { href: '#/you' }, h('img', { src: art || catArt('ghost'), alt: '' }), h('span', me.profile?.username || 'You'))
      : [isGuest() && h('span.tag', 'Guest'), h('a.btn.s', { href: '#/account' }, 'Sign in')]);
  const four = bar.slice(0, 4), others = [...bar.slice(4), ...rest], low = extra(others, four);
  if (others.some(x => x.id === 'news') && fresh) low.append(h('i.dot-new'));
  fill($('.tabbar'), four.map(link), low);
}
function more(list) {
  const box = h('dialog', { 'aria-label': 'More' });
  const go = () => { box.close(); box.remove(); };
  box.append(h('div.list', [...list, ...(me.user ? [] : [{ id: 'account', name: 'Sign in', icon: 'you' }])].map(x => h('a.item', { href: `#/${x.id}`, onclick: go }, h('span.item-icon', icon(x.icon)), h('h3.grow', x.name), x.id === 'news' && fresh && h('span.tag.hot', 'New')))), h('a.btn.wide', { href: '#/settings/menu', onclick: go }, 'Change what is in the bar'));
  box.addEventListener('click', e => { if (e.target === box) go(); });
  box.addEventListener('cancel', go);
  document.body.append(box);
  box.showModal();
}
async function countReports() {
  if (!isStaff() || document.hidden) return;
  const c = await db(), open = t => c.from(t).select('id', { count: 'exact', head: true }).eq('status', 'open');
  const [a, b] = await Promise.all([open('reports'), isAdmin() ? open('applications') : { count: 0 }]), n = (a.count || 0) + (b.count || 0);
  if (!a.error && n !== waiting) { waiting = n; chrome(); }
}
const checkNews = async again => { const now = unread(await latest(again)); if (now !== fresh) { fresh = now; chrome(); } };

async function route() {
  let [name = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  if (!PAGES[name]) { location.replace('#/play'); return; }
  const mine = ++visit;
  shown = name;
  try { cleanup?.(); } catch (e) { console.error(e); }
  cleanup = null;
  if (document.body.classList.contains('zen')) zen(false);
  chrome(name);
  document.title = `${name[0].toUpperCase() + name.slice(1)} | TrickyStray`;
  try {
    const mod = await import(`./pages/${PAGES[name]}.js`);
    if (mine !== visit) return;
    const box = h('div');
    fill(page, box);
    if (name !== 'settings' || !rest.length) scrollTo(0, 0);
    const done = await mod.default(box, rest.map(decodeURIComponent));
    if (mine !== visit) done?.(); else cleanup = done || null;
  } catch (e) {
    console.error(e);
    if (mine === visit) fill(page, h('div.empty', h('h2', 'This page did not load'), h('p', friendly(e)), h('button.btn', { onclick: route }, 'Try again')));
  }
}

async function returning() { // coming back from Lichess or an email link
  const q = new URLSearchParams(location.search);
  if (q.has('code') || q.has('error')) {
    history.replaceState(null, '', location.pathname + '#/account/link');
    sessionStorage.setItem('lichess-return', q.toString());
  } else if (/access_token=|error_description=/.test(location.hash)) {
    const hash = location.hash.slice(1);
    history.replaceState(null, '', location.pathname + '#/play');
    try { const type = await finishReset(hash); location.hash = type === 'recovery' ? '#/account/password' : '#/you'; if (type !== 'recovery') toast('Email confirmed'); }
    catch (e) { toast(friendly(e)); }
  }
}

async function notice() {
  const n = await loadNotice(), bar = $('#notice');
  let seen = '';
  try { seen = localStorage.getItem('notice-seen'); } catch { /* storage blocked */ }
  bar.hidden = !n?.body || seen === n.updated_at;
  if (!bar.hidden) fill(bar, h('p', n.body), h('button', { 'aria-label': 'Hide this message', onclick: () => { bar.hidden = true; try { localStorage.setItem('notice-seen', n.updated_at); } catch { /* fine */ } } }, '×'));
}
addEventListener('notice', notice);
notice();
applySettings();
store.on('settings', applySettings);
store.on('workshop', () => { applySettings.look = ''; applySettings(); });
onDevice(applySettings);
$('#version').textContent = VERSION;
// uploaded pictures can be taken down, so fall back to the ghost
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.src.includes('/avatars/')) t.src = catArt('ghost'); }, true);
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('zen')) zen(false); });
let staff = false;
onMe(() => { chrome(); if (isStaff() !== staff) { staff = isStaff(); waiting = 0; countReports(); } });
for (const e of ['guest', 'resize']) addEventListener(e, () => chrome());
document.fonts?.ready.then(() => chrome());
store.on('settings', s => { const key = `${s.bar}${s.menu}${s.text}`; if (key !== chrome.key) { chrome.key = key; chrome(); } });
addEventListener('reports', countReports);
for (const e of ['signed-in', 'made-something']) addEventListener(e, checkAchievements);
addEventListener('ranked-up', e => { const r = TRUST[e.detail]; if (!r || me.liveGame) return; dialog(`You are a ${r.name} now`, h('div.stack', { style: { 'justify-items': 'center' } }, trustPaw(e.detail, '.huge'), h('p', 'New for you:'), h('ul.reasons', r.perks.map(x => h('li', x)))), [['Nice', null, 'go']]); });
addEventListener('news', () => checkNews());
setInterval(countReports, 60_000);
checkNews();
startPatrol();
await returning();
startInbox();
startGifts();
start();
route();
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {});
