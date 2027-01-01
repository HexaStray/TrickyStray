import { ago, ask, fill, h, toast } from '../lib/dom.js';
import { db, friendly, isStaff, me, must, onMe, refreshMe } from '../lib/net.js';
import { head } from '../lib/parts.js';
import { NAME_COLORS, TRUST, trustPaw, WAIT_DAYS } from '../lib/trust.js';
import { nameTag } from '../lib/tags.js';

const FORMS = {
  mod: ['Apply to be a mod', 'Mods handle reports: cheaters, rude names and bad pictures. The owner reads every application.', ['Why do you want to be a mod?', 'Have you helped run anything before, like a server or a club? It is fine if not.', 'StrayCheck flags somebody you are friends with. What do you do?', 'How often are you on TrickyStray?']],
  writer: ['Apply to write news', 'Writers post in the News tab: tournaments, guides, stories.', ['What would you like to write about?', 'Write a few lines of a post, so we can see how you sound.']]
};
const EARN = [['days', 'Days you showed up', '5 each'], ['opponents', 'Different people you played', '4 each'], ['games', 'Online games, 10 moves or longer', '2 each, up to 5 per opponent'], ['linked', 'Linked Lichess or Chess.com', '15'], ['friends', 'Friends', '2 each, up to 10'], ['reports', 'Reports of yours a mod approved', '5 each, up to 25'], ['trouble', 'Reports about you that were approved', '30 off each'], ['bonus', 'From the owner', 'Given by hand']];
const ANSWER = { open: 'Waiting for an answer', accepted: 'Accepted', rejected: 'Not this time', withdrawn: 'You took it back' };

export default function page(root, [what]) {
  let shown = '', busy = false;
  const draw = () => {
    const key = `${me.ready}${me.user?.id}${me.profile?.trust}${me.profile?.role}${me.profile?.writer}${me.profile?.color}`;
    if (key === shown || busy) return;
    shown = key;
    if (!me.ready) return fill(root, h('p.soft', 'One moment...'));
    Promise.resolve(FORMS[what] ? (busy = true, form(root, what)) : overview(root)).catch(e => fill(root, h('p.error', friendly(e))));
  };
  draw();
  return onMe(draw);
}

async function overview(root) {
  const t = me.user ? must(await (await db()).rpc('my_trust')) : null, level = t?.trust ?? -1, next = TRUST[level + 1], apps = t ? must(await (await db()).from('applications').select('*').eq('user_id', me.user.id).order('created_at', { ascending: false }).limit(5)) : [];
  const young = t && level === 2 && t.points >= TRUST[3].from, ready = t && new Date(Date.parse(t.since) + WAIT_DAYS * 864e5);
  const mine = t && h('section.panel.stack', h('div.row', { style: { gap: '1rem' } }, trustPaw(level, '.big'), h('div.grow', h('h2', `You are a ${TRUST[level].name}`),
    h('p.soft', t.fixed ? (isStaff() ? 'Staff have every perk.' : 'A moderator set this rank for you.') : !next ? `${t.points} points. That is as high as it goes.` : young ? `You have the points. Your account has to be ${WAIT_DAYS} days old, so this changes ${ready.toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.` : `${t.points} of ${next.from} points to ${next.name}.`))),
    !t.fixed && next && h('div.bar', h('i', { style: { width: `${Math.min(100, t.points / next.from * 100)}%`, background: next.color } })));
  const earn = h('section.stack.s', h('h2', 'How to get points'), h('div.list', EARN.filter(([k]) => k !== 'bonus' || t?.parts.bonus).map(([k, name, rate]) => h('div.item', h('span.grow', name, h('div.small.soft', rate)), t && h('b.num' + (t.parts[k] < 0 ? '.bad' : ''), t.parts[k])))), h('p.soft.small', 'Counted by the server and updated while you are on the site.'));
  const ranks = h('section.stack', h('h2', 'The ranks'), TRUST.map((r, i) => h('div.rank-row' + (i === level ? '.on' : ''), trustPaw(i, '.big'), h('div', h('h3', r.name, h('span.soft.small', i ? ` ${r.from} points${i === 3 ? `, account ${WAIT_DAYS} days old` : ''}` : ' where everyone starts')), h('ul.reasons', r.perks.map(x => h('li', x)))))));
  fill(root, head('Trust', 'Play, be decent, and you can do more.', !me.user && h('a.btn.go', { href: '#/account/join' }, 'Create account')), h('div.split', h('div.stack.l', mine, ranks), h('div.stack.l', earn, t && colors(level), t && applying(level, apps, () => overview(root)))));
}
function colors(level) {
  const pick = async color => { const { error } = await (await db()).from('profiles').update({ color }).eq('id', me.user.id); if (error) toast(friendly(error)); else await refreshMe(); };
  return h('section.stack.s', h('h2', 'Name colour'), level < 2 ? h('p.soft', 'Opens up when you are a Known User.') : [h('p', nameTag(me.profile)), h('div.chips', h('button.chip' + (me.profile.color ? '' : '.on'), { onclick: () => pick(null) }, 'None'), NAME_COLORS.map(([c, need]) => h('button.chip' + (me.profile.color === c ? '.on' : ''), { disabled: level < need, title: level < need ? `For ${TRUST[need].name}s` : null, onclick: () => pick(c) }, h('span.nc-' + c, c[0].toUpperCase() + c.slice(1)))))]);
}
function applying(level, apps, again) {
  const open = k => apps.find(a => a.kind === k && a.status === 'open'), wait = k => apps.some(a => a.kind === k && a.status === 'rejected' && Date.now() - Date.parse(a.decided_at) < 7 * 864e5);
  return h('section.stack.s', h('h2', 'Help run the site'), isStaff() ? h('p.soft', 'You already do.') : [
    level < 3 && h('p.soft', 'Trusted Users can apply to be a mod or a news writer.'),
    level >= 3 && h('div.row', !open('mod') && !wait('mod') && h('a.btn.go', { href: '#/trust/mod' }, 'Apply to be a mod'), !me.profile.writer && !open('writer') && !wait('writer') && h('a.btn', { href: '#/trust/writer' }, 'Apply to write news')),
    apps.length > 0 && h('div.list', apps.map(a => h('div.item', h('span.grow', h('b', a.kind === 'mod' ? 'Mod' : 'News writer'), h('div.small.soft', `${ANSWER[a.status]}, ${ago(a.decided_at || a.created_at)}`), a.reply && h('p', a.reply)), a.status === 'open' && h('button.btn.plain.s', { onclick: async () => { if (await ask('Take it back?', 'You can apply again later.', 'Take it back')) { await (await db()).rpc('apply_withdraw', { app: a.id }); again(); } } }, 'Take it back')))),
    (wait('mod') || wait('writer')) && h('p.soft.small', 'You can try again a week after a no.')]);
}
async function form(root, kind) {
  const [title, about, questions] = FORMS[kind];
  if (!me.user || (me.profile.trust < 3)) { fill(root, h('div.empty', h('h2', 'For Trusted Users'), h('p', 'Keep playing and this opens up.'), h('a.btn', { href: '#/trust' }, 'See your rank'))); return; }
  const boxes = questions.map(() => h('textarea', { rows: 4, maxLength: 800, required: true, minLength: 20 })), err = h('p.error', { role: 'alert' });
  const count = (b, out) => { const n = b.value.trim().length; out.textContent = n < 20 ? `${20 - n} more letters` : `${n} of 800`; };
  fill(root, h('div.stack', { style: { 'max-width': '42rem', margin: 'auto' } }, h('a', { href: '#/trust' }, 'Back'), h('h1', title), h('p.soft', about), h('p.small', 'Do not put your real name, age, school or address in here. Nobody needs it.'),
    questions.map((q, i) => { const n = h('span.soft.small'); boxes[i].oninput = () => count(boxes[i], n); count(boxes[i], n); return h('label.stack.s', h('b', q), boxes[i], n); }), err,
    h('div', h('button.btn.go.big', { onclick: async e => {
      e.target.disabled = true;
      const { error } = await (await db()).rpc('apply', { what: kind, answers: questions.map((q, i) => ({ q, a: boxes[i].value })) });
      e.target.disabled = false;
      if (error) { err.textContent = friendly(error); return; }
      toast('Sent. The answer shows up on your Trust page.');
      location.hash = '#/trust';
    } }, 'Send it'))));
}
