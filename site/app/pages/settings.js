import { Position } from '../core/chess.js';
import { Board } from '../lib/board.js';
import { COACHES, line, speak } from '../lib/coach.js';
import { ask, chips, dialog, download, field, fill, h, pick, toast, toggle } from '../lib/dom.js';
import { block, call, db, friendly, me, must, newPassword, people, refreshMe, signOut } from '../lib/net.js';
import { menu, menuItem, USUAL } from '../lib/menu.js';
import { face, head, icon, KEYS } from '../lib/parts.js';
import { picturePicker, clean } from '../lib/pictures.js';
import { PIECE_SETS, pieceSrc, SHAPES } from '../lib/pieces.js';
import { BOARDS, boardVars } from '../lib/boards.js';
import { THEMES, themeVars } from '../lib/themes.js';
import { canInstall, install, installed } from '../lib/install.js';
import { checkAchievements } from '../lib/progress.js';
import { play } from '../lib/sound.js';
import { isGuest, settings, store } from '../lib/store.js';
import { badgeIcon, findBadge, loadExtras } from '../lib/tags.js';

const TABS = [['look', 'Look'], ['menu', 'Menu bar'], ['board', 'Board and pieces'], ['play', 'Playing'], ['coach', 'Coach and review'], ['sound', 'Sound'], ['access', 'Accessibility'], ['profile', 'Profile'], ['privacy', 'Friends and privacy'], ['account', 'Account'], ['data', 'Your data']];
const set = patch => store.set('settings', patch);
const s = settings;
const sw = (key, label, note) => field(label, toggle(s()[key], v => set({ [key]: v })), note);
const sel = (key, label, options, note) => field(label, pick(options, s()[key], v => set({ [key]: /^-?\d+$/.test(v) ? +v : v })), note);
const range = (key, label, min, max, step, unit) => { const out = h('b.num', s()[key] + unit); return field(label, h('span.row.tight', { style: { width: '14rem' } }, h('input', { type: 'range', min, max, step, value: String(s()[key]), 'aria-label': label, oninput: e => { out.textContent = e.target.value + unit; set({ [key]: +e.target.value }); } }), out)); };

const PANES = {
  look: () => [h('h2', 'Look'), themes(), range('text', 'Text size', 85, 140, 5, '%'), sw('motion', 'Animations', 'Turn off if movement bothers you.'), !installed() && h('div.field', h('span.field-label', 'Install as an app', h('small', canInstall() ? 'Opens in its own window and works offline.' : 'On iPhone, press Share and then Add to Home Screen. On a computer, look for the install icon in the address bar.')), canInstall() && h('button.btn', { onclick: install }, 'Install'))],
  menu: () => [h('h2', 'Menu bar'), h('h3', 'Where it sits'), chips([['top', 'Along the top'], ['left', 'Down the left side']], s().bar, v => { set({ bar: v }); checkAchievements(); }), h('p.soft.small', 'On phones it stays at the bottom, with your first four.'), menuList()],
  board(done) {
    const b = new Board({}), boards = h('div.row.swatches'), shapes = h('div.row.swatches'), colors = h('div.row.swatches');
    done(() => b.destroy());
    b.set(new Position('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'), { last: { from: 6, to: 21 }, side: 'w', animate: false });
    const swatch = (on, name, run, ...art) => h('button.swatch' + (on ? '.on' : ''), { 'aria-pressed': String(on), onclick: () => { run(); draw(); } }, art, name);
    const duo = opts => h('span.duo', h('img', { src: pieceSrc('N', opts), alt: '' }), h('img', { src: pieceSrc('q', opts), alt: '' }));
    const draw = () => {
      const shop = store.get('workshop'), own = s().pieces.startsWith('my:');
      fill(boards, [...Object.entries(BOARDS).map(([id, [n]]) => [id, n]), ...shop.boards.map(x => [`my:${x.id}`, x.name])].map(([id, n]) => swatch(s().board === id, n, () => set({ board: id }), h('i', { style: boardVars(id) }))));
      fill(shapes, Object.entries(SHAPES).map(([id, [n]]) => swatch(!own && s().shape === id, n, () => set({ shape: id, ...(own ? { pieces: 'classic' } : {}) }), duo({ shape: id, set: own ? 'classic' : s().pieces }))));
      fill(colors, [...Object.entries(PIECE_SETS).map(([id, [n]]) => [id, n]), ...shop.pieces.map(x => [`my:${x.id}`, x.name])].map(([id, n]) => swatch(s().pieces === id, n, () => set({ pieces: id }), duo({ set: id, shape: s().shape }))));
    };
    draw();
    return [h('h2', 'Board and pieces'), h('div', { style: { 'max-width': '20rem' } }, h('div.board-box', b.el)),
      h('div.row.apart', h('h3', 'Board'), h('a.btn.s', { href: '#/workshop/board' }, 'Make a board')), boards, h('h3', 'Piece style'), shapes,
      h('div.row.apart', h('h3', 'Piece colours'), h('a.btn.s', { href: '#/workshop/pieces' }, 'Make a piece set')), colors,
      sel('coords', 'Coordinates', [['inside', 'Along the edge'], ['every', 'On every square'], ['off', 'Off']]), sel('anim', 'Piece speed', [[0, 'Instant'], [110, 'Fast'], [180, 'Normal'], [320, 'Slow']]), sw('legal', 'Show where a piece can go'), sw('last', 'Highlight the last move')];
  },
  play: () => [h('h2', 'Playing'), sel('input', 'How you move', [['both', 'Drag or click'], ['drag', 'Drag only'], ['click', 'Click only']]), sel('premove', 'Premoves', [['many', 'As many as you like'], ['one', 'One at a time'], ['off', 'Off']], 'Queue moves during your opponent\'s turn. Press X or click an empty square to clear them.'), sw('autoQueen', 'Always promote to a queen'), sw('confirm', 'Ask before every move', 'Slower, but no more mouse slips.'), sw('takebacks', 'Allow take-backs against cats'), sw('evalBar', 'Evaluation bar in coached games'), sel('lowTime', 'Low-time warning', [[5, '5 seconds'], [10, '10 seconds'], [20, '20 seconds'], [30, '30 seconds']])],
  coach() {
    const grid = h('div.stack.s'), draw = () => fill(grid, COACHES.map(c => h('button.coach-card' + (c.id === s().coach ? '.on' : ''), { 'aria-pressed': String(c.id === s().coach), onclick: () => { set({ coach: c.id }); speak(c.lines.hello[0]); draw(); } }, face(c.art, '.big'), h('div', h('h3', c.name), h('p.small.soft', c.about)))));
    draw();
    return [h('h2', 'Coach and review'), grid, sel('talk', 'How much they talk', [['quiet', 'Just the facts'], ['normal', 'Normal'], ['chatty', 'Chatty']]), field('Read comments aloud', toggle(s().voice, v => { set({ voice: v }); if (v) speak(line('hello')); }), 'Uses your device\'s own voice.'), sel('depth', 'Review depth', [['quick', 'Quick'], ['normal', 'Normal'], ['deep', 'Deep, takes a few minutes']]), sw('autoReview', 'Review my games as soon as they end'), sw('bestArrow', 'Draw arrows for better moves')];
  },
  sound: () => [h('h2', 'Sound'), sw('sound', 'Sound'), range('volume', 'Volume', 0, 100, 5, '%'), sw('soundMoves', 'Moves and captures'), sw('soundClock', 'Low time'), sw('soundEnd', 'Wins, losses and puzzle results'), sw('haptics', 'Vibrate on phones'), h('button.btn', { onclick: () => play('win') }, 'Test')],
  access: () => [h('h2', 'Accessibility'), sw('keyboard', 'Play with the keyboard', 'Click or tab to the board, then use the arrow keys and Enter. Arrow keys stop stepping through moves while the board has focus.'), sw('announce', 'Announce moves to screen readers'), sw('bigTargets', 'Bigger buttons'), field('High contrast', toggle(s().theme === 'contrast', v => set({ theme: v ? 'contrast' : 'night', ...(v ? { pieces: 'bold', board: 'slate' } : {}) })), 'Also switches to high-contrast pieces.'), h('h3', 'Keyboard shortcuts'), h('div.list', KEYS.map(([k, t]) => h('div.item', h('span.key', k), t)))],
  profile(done, redraw) {
    if (!me.profile) return [h('h2', 'Profile'), nobody()];
    const bio = h('textarea', { rows: 3, maxLength: 160 }, me.profile.bio);
    return [h('h2', 'Profile'), h('h3', 'Picture'), picturePicker(me.profile.avatar, async avatar => { const ok = await save({ avatar }); if (ok) checkAchievements(); return ok; }), h('label.stack.s', h('h3', 'About you'), bio), h('div', h('button.btn.go', { onclick: () => save({ bio: bio.value.trim() }, redraw) }, 'Save')), badgeBox(redraw), h('p', h('a', { href: '#/account/link' }, 'Link a Chess.com or Lichess account'))];
  },
  privacy(done, redraw) {
    return [h('h2', 'Friends and privacy'), sw('quickChat', 'Quick chat in online games', 'Opponents can only send set phrases, never typed messages. Turn off to hide them.'), me.profile ? field('Who can challenge you', pick([['everyone', 'Everyone'], ['friends', 'Friends only'], ['nobody', 'Nobody']], me.profile.challenges, v => save({ challenges: v }, redraw))) : nobody(), h('p.soft.small', 'Your username, picture, ratings and online games are public. Your email is not.'), me.user && blockedBox(redraw), h('h3', 'Fair play'), h('p.soft', 'StrayCheck looks over rated online games. It compares moves with Stockfish and notes how long each move took and whether you left the tab while thinking. If something looks off, a moderator sees it and decides. Nobody is banned automatically.')];
  },
  account(done, redraw) {
    if (!me.user) return [h('h2', 'Account'), nobody()];
    const pw = h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'At least 8 characters' });
    return [h('h2', 'Account'), field('Signed in as', h('b', me.user.email)), field('New password', h('span.row.tight', pw, h('button.btn', { onclick: async () => { if (pw.value.length < 8) return toast('Use at least 8 characters.'); try { await newPassword(pw.value); pw.value = ''; toast('Password changed'); } catch (e) { toast(friendly(e)); } } }, 'Change'))), h('button.btn', { onclick: async () => { await signOut(); toast('Signed out'); location.hash = '#/play'; } }, 'Sign out'),
      h('div.ask', h('h3', 'Delete account'), h('p', 'Removes your profile, ratings, friends and saved data for good. Opponents keep their copy of your games, without your name.'), h('button.btn.danger', { onclick: remove }, 'Delete my account'))];
  },
  data(done, redraw) {
    const file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { store.import(await file.files[0].text()); toast('Restored'); redraw(); } catch { toast('That file is not a TrickyStray backup.'); } } });
    return [h('h2', 'Your data'), h('p.soft', isGuest() ? 'You are a guest, so nothing is saved. Close the tab and it is gone.' : me.user ? 'Saved to your account and in this browser.' : 'Saved in this browser only. Clearing your browser data deletes it, so sign in or keep a backup.'), field('Back up everything', h('button.btn', { onclick: () => download('trickystray-backup.json', store.export(), 'application/json') }, 'Download'), 'Settings, games, puzzles, lessons and studies.'), field('Restore a backup', h('span', file, h('button.btn', { onclick: () => file.click() }, 'Choose file'))), field('Start over', h('button.btn.danger', { onclick: async () => { if (await ask('Erase everything in this browser?', me.user ? 'The copy in your account comes back when the page reloads. To really start clean, sign out first.' : 'Games, ratings, progress and settings. There is no undo.', 'Erase')) { store.reset(); location.reload(); } } }, 'Erase'))];
  }
};
// Drag by the handle, or use the arrows
function menuList() {
  const box = h('div.stack.s'), list = h('div.list.menu-list');
  const keep = ids => { set({ menu: ids.join() === USUAL.join() ? null : ids }); draw(); };
  const draw = () => {
    const { bar, rest } = menu(), ids = bar.map(x => x.id);
    const move = (i, to) => { const n = ids.slice(); n.splice(to, 0, n.splice(i, 1)[0]); keep(n); };
    fill(list, bar.map((x, i) => h('div.item', { 'data-id': x.id },
      h('button.grip', { 'aria-label': `Drag ${x.name}`, onpointerdown: e => drag(e, x.id) }, icon('grip')), h('span.item-icon', icon(x.icon)), h('b.grow', x.name),
      h('button.icon-btn', { disabled: i === 0, 'aria-label': `Move ${x.name} up`, onclick: () => move(i, i - 1) }, icon('up')), h('button.icon-btn', { disabled: i === bar.length - 1, 'aria-label': `Move ${x.name} down`, onclick: () => move(i, i + 1) }, icon('down')),
      h('button.btn.plain.s', { disabled: bar.length === 1, onclick: () => keep(ids.filter(y => y !== x.id)) }, 'Remove'))));
    fill(box, h('h3', 'What is in it'), list, h('h3', 'Add more'), rest.length ? h('div.chips', rest.map(x => h('button.chip', { onclick: () => keep([...ids, x.id]) }, `+ ${x.name}`))) : h('p.soft', 'You have added everything.'), h('p.soft.small', 'Anything you leave out, or that does not fit, is still under More.'), h('div', h('button.btn', { disabled: !s().menu, onclick: () => { set({ menu: null }); draw(); } }, 'Put it back how it was')));
  };
  const drag = (e, id) => {
    e.preventDefault();
    const row = e.target.closest('.item');
    row.classList.add('held');
    const over = ev => {
      const hit = [...list.children].find(x => { const b = x.getBoundingClientRect(); return x !== row && ev.clientY > b.top && ev.clientY < b.bottom; });
      if (!hit) return;
      const b = hit.getBoundingClientRect();
      if (ev.clientY < b.top + b.height / 2) hit.before(row); else hit.after(row);
    };
    const drop = () => { removeEventListener('pointermove', over); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); row.classList.remove('held'); keep([...list.children].map(x => x.dataset.id).filter(menuItem)); };
    addEventListener('pointermove', over); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  };
  draw();
  return box;
}
function themes() {
  const box = h('div.stack.s'), names = [...Object.entries(THEMES).map(([id, [n]]) => [id, n]), ['auto', 'Match my device'], ...store.get('workshop').themes.map(t => [`my:${t.id}`, t.name, themeVars(t).vars])];
  const draw = () => fill(box, h('div.row.apart', h('h3', 'Theme'), h('a.btn.s', { href: '#/workshop/themes' }, 'Make a theme')), h('div.themes', names.map(([id, n, vars]) => h('button.theme' + (s().theme === id ? '.on' : ''), { 'data-theme': vars ? 'custom' : id === 'auto' ? 'night' : id, style: vars, 'aria-pressed': String(s().theme === id), onclick: () => { set({ theme: id }); draw(); } }, h('i', h('b'), h('b'), h('b')), h('span', n)))));
  draw();
  return box;
}
function badgeBox(redraw) { // choose which badge sits next to your name
  const box = h('div.stack.s', h('h3', 'Badges'), h('p.soft.small', 'Loading...'));
  (async () => {
    await loadExtras();
    const mine = must(await (await db()).from('player_badges').select('badge').eq('user_id', me.user.id)).map(x => findBadge(x.badge)).filter(Boolean);
    const wear = async id => { const { error } = await (await db()).rpc('wear_badge', { pick: id }); if (error) toast(friendly(error)); else { await refreshMe(); redraw(); } };
    fill(box, h('h3', 'Badges'), mine.length ? [h('p.soft.small', 'Press one to wear it next to your name. Press it again to take it off.'), h('div.medal-grid', mine.map(b => h('button.medal-pick' + (me.profile.badge === b.id ? '.on' : ''), { 'aria-pressed': String(me.profile.badge === b.id), onclick: () => wear(me.profile.badge === b.id ? null : b.id) }, badgeIcon(b, '.big'), b.name)))] : h('p.soft', 'None yet. The owner gives these out.'));
  })().catch(e => fill(box, h('p.error', friendly(e))));
  return box;
}
function blockedBox(redraw) {
  const box = h('div.stack.s', h('h3', 'Blocked players'), h('p.soft', me.blocked.size ? 'Loading...' : 'Nobody. You can block someone from their profile or after a game.'));
  if (me.blocked.size) people([...me.blocked]).then(who => fill(box, h('h3', 'Blocked players'), h('div.list', [...me.blocked].map(who).map(p => h('div.item', h('span.grow', p.username), h('button.btn.s', { onclick: async () => { try { await block(p.id, false); redraw(); } catch (e) { toast(friendly(e)); } } }, 'Unblock')))))).catch(e => fill(box, h('p.error', friendly(e))));
  return box;
}
const nobody = () => h('div.ask', h('p', 'You are not signed in.'), h('div.row', h('a.btn.go', { href: '#/account/join' }, 'Create account'), h('a.btn', { href: '#/account' }, 'Sign in')));
async function save(patch, then) {
  try { must(await (await db()).from('profiles').update(patch).eq('id', me.user.id)); await refreshMe(); toast('Saved'); then?.(); return true; } catch (e) { toast(friendly(e)); return false; }
}
function remove() {
  const box = h('input', { type: 'text', autocomplete: 'off' }), err = h('p.error');
  dialog('Delete your account', h('div.stack.s', h('p', `Type ${me.profile.username} to confirm.`), box, err), [['Keep it'], ['Delete for good', async () => {
    if (box.value.trim().toLowerCase() !== me.profile.username.toLowerCase()) { err.textContent = 'That does not match.'; return false; }
    try { await clean(me.user.id); await call('account', { do: 'remove', confirm: box.value.trim() }); store.clear(); await signOut().catch(() => {}); localStorage.removeItem('trickystray-auth'); location.hash = '#/play'; location.reload(); } catch (e) { err.textContent = e.message; return false; }
  }, 'danger']]);
}
export default function page(root, [tab = 'look']) {
  if (!PANES[tab]) tab = 'look';
  const ends = [], pane = h('section.stack');
  const draw = () => { ends.splice(0).forEach(f => f()); fill(pane, PANES[tab](f => ends.push(f), draw)); };
  fill(root, head('Settings', 'Most changes save as you make them.'), h('div.settings', h('nav', { 'aria-label': 'Settings' }, TABS.map(([id, n]) => h('a', { href: `#/settings/${id}`, 'aria-current': id === tab ? 'page' : null }, n))), pane));
  draw();
  return () => ends.forEach(f => f());
}
