import { chips, dialog, fill, h, toast } from '../lib/dom.js';
import { call, friendly, me, newPassword, onMe, refreshMe, resetPassword, signIn, signUp } from '../lib/net.js';
import { face, head } from '../lib/parts.js';
import { EMAIL_READY } from '../config.js';
import { COACHES } from '../data/coaches.js';
import { isGuest, settings, store } from '../lib/store.js';

export default function account(root, [what]) {
  if (what === 'link') return link(root);
  if (what === 'password') return password(root);
  if (me.user) { location.replace('#/you'); return; }
  if (what === 'join') return join(root);
  if (what === 'reset') return reset(root);
  return signin(root);
}
// A form that shows errors under the button and can't be sent twice
function form(fields, label, run) {
  const err = h('p.error', { role: 'alert' }), btn = h('button.btn.go.big', { type: 'submit' }, label);
  return h('form.form', { onsubmit: async e => {
    e.preventDefault(); err.textContent = ''; btn.disabled = true;
    try { await run(Object.fromEntries(new FormData(e.target))); } catch (x) { err.textContent = friendly(x); }
    btn.disabled = false;
  } }, fields, btn, err);
}
const input = (name, text, props) => h('label', text, h('input', { name, type: 'text', required: true, ...props }));
const pass = (text = 'Password', fresh) => input('password', text, { type: 'password', minLength: fresh ? 8 : 1, autocomplete: fresh ? 'new-password' : 'current-password' });
const beside = (title, body, side) => h('div.split', { style: { 'max-width': '62rem', margin: 'auto' } }, h('section.stack', h('h1', title), body), side);

const guest = () => h('div.ask', isGuest() ? [h('b', 'You are playing as a guest'), h('p.small', 'Nothing is being saved. It is all gone when you close this tab.'), h('div', h('button.btn', { type: 'button', onclick: () => { store.setGuest(false); dispatchEvent(new Event('guest')); toast('You stopped being a guest'); location.hash = '#/play'; } }, 'Stop being a guest'))]
  : [h('b', 'Just want to play?'), h('p.small', 'Guests can use everything except online games and friends. Nothing is saved, and it is all gone when you close the tab.'), h('div', h('button.btn', { type: 'button', onclick: () => { store.setGuest(true); dispatchEvent(new Event('guest')); toast('Playing as a guest'); location.hash = '#/play'; } }, 'Play as a guest'))]);
function signin(root) {
  fill(root, beside('Sign in', [form([input('email', 'Email', { type: 'email', autocomplete: 'email' }), pass()], 'Sign in', async d => { await signIn(d.email.trim(), d.password); toast('Welcome back'); location.hash = '#/play'; }), h('div.row', h('a', { href: '#/account/reset' }, 'Forgot your password?'), h('a', { href: '#/account/join' }, 'Create an account')), guest()], h('div.stack', { style: { 'justify-items': 'center' } }, face('assets/cats/vesper.svg', '.huge'), h('p.soft', 'Your games, ratings and settings follow you to any device.'))));
}
function join(root) {
  let coach = settings().coach;
  const name = input('username', 'Username', { minLength: 3, maxLength: 20, pattern: '[A-Za-z0-9_\\-]{3,20}', title: '3 to 20 letters, numbers, dashes or underscores', autocomplete: 'username' });
  const old = h('input', { type: 'checkbox', name: 'old', required: true }), pics = h('div.bot-row');
  const draw = () => fill(pics, COACHES.map(c => h('button.bot' + (c.id === coach ? '.on' : ''), { type: 'button', 'aria-pressed': String(c.id === coach), onclick: () => { coach = c.id; draw(); } }, h('img', { src: c.art, alt: '' }), c.name.split(' ').pop(), h('small', c.teaches))));
  draw();
  fill(root, beside('Create your account', [form([name, input('email', 'Email', { type: 'email', autocomplete: 'email' }), pass('Password, at least 8 characters', true), h('label.check', old, 'I am 13 or older')], 'Create account', async d => {
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(d.username)) throw new Error('Usernames are 3 to 20 letters, numbers, dashes or underscores.');
    store.set('settings', { coach });
    const inNow = await signUp({ username: d.username, email: d.email.trim(), password: d.password });
    if (inNow) { location.hash = '#/account/link'; toast(`Welcome, ${d.username}`); }
    else fill(root, h('div.empty', face('assets/cats/biscuit.svg', '.huge'), h('h2', 'Check your email'), h('p', `We sent a link to ${d.email}. Open it on this device to finish.`)));
  }), h('p', 'Already have one? ', h('a', { href: '#/account' }, 'Sign in')), guest(), h('p.soft.small', 'We store your email to sign you in and nothing else personal. Delete the account whenever you like in Settings.')], h('section.stack', h('h2', 'Pick a coach'), h('p.soft', 'They comment on your games and help with puzzles. You can swap any time.'), pics)));
}
function reset(root) {
  if (!EMAIL_READY) { fill(root, h('div.empty', face('assets/cats/mochi.svg', '.huge'), h('h2', 'Password resets are not working yet'), h('p', 'We can\'t send emails at the moment. Try again in a week or so. Your account and everything in it is safe.'), h('p', 'Still signed in on another device? You can pick a new password there, in Settings under Account.'), h('div.row', h('a.btn', { href: '#/account' }, 'Back to sign in'), h('a.btn', { href: '#/play' }, 'Play anyway')))); return; }
  fill(root, beside('Reset your password', form([input('email', 'Email', { type: 'email', autocomplete: 'email' })], 'Send the link', async d => { await resetPassword(d.email.trim()); fill(root, h('div.empty', h('h2', 'Check your email'), h('p', 'If there is an account with that address, a link is on its way.'))); }), null));
}
function password(root) {
  fill(root, beside('Choose a new password', form([pass('New password, at least 8 characters', true)], 'Save password', async d => { await newPassword(d.password); toast('Password changed'); location.hash = '#/you'; }), null));
}

// ---- bring your rating over
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const clientId = () => location.host, redirect = () => location.origin + location.pathname;
async function goLichess() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(12)));
  sessionStorage.setItem('lichess', JSON.stringify({ verifier, state }));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  location.href = 'https://lichess.org/oauth?' + new URLSearchParams({ response_type: 'code', client_id: clientId(), redirect_uri: redirect(), code_challenge_method: 'S256', code_challenge: challenge, state });
}
async function backFromLichess(query) {
  const q = new URLSearchParams(query), saved = JSON.parse(sessionStorage.getItem('lichess') || '{}');
  sessionStorage.removeItem('lichess');
  if (q.get('error')) throw new Error('You cancelled the Lichess sign-in.');
  if (!saved.verifier || q.get('state') !== saved.state) throw new Error('That sign-in did not start here. Try again.');
  const r = await fetch('https://lichess.org/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code'), code_verifier: saved.verifier, redirect_uri: redirect(), client_id: clientId() }) });
  if (!r.ok) throw new Error('Lichess did not finish the sign-in. Try again.');
  return call('account', { do: 'lichess', token: (await r.json()).access_token });
}
function link(root) {
  const box = h('div'), SITES = { lichess: 'Lichess', chesscom: 'Chess.com' };
  let site = 'lichess', busy = false, watch = 0, timer = 0;
  const done = async (r, s) => {
    await refreshMe();
    const list = Object.entries(r.ratings).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)} ${v}`).join(', ');
    dialog(`${r.username} is yours`, h('div.stack.s', h('p', list ? `We found: ${list}.` : 'That account has no rated games yet, so there is no rating to copy.'), r.moved.length > 0 && h('p', `Your starting ${r.moved.join(', ')} rating here now matches.`), list && !r.moved.length && h('p', 'You have already played rated games here, so your ratings stay as they are.'), r.title && h('p', `And your ${r.title} title came along.`)), [['Bring my games too', () => { location.hash = '#/review'; setTimeout(async () => (await import('../lib/imports.js')).importDialog(), 500); }], ['Done', () => { location.hash = '#/you'; }, 'go']]);
    draw(s);
  };
  const draw = () => {
    if (!me.ready) { fill(box, h('p.soft', 'One moment...')); return; }
    if (!me.user) { fill(box, h('div.empty', h('h2', 'Sign in first'), h('p', 'The link is saved to your TrickyStray account.'), h('div.row', h('a.btn.go', { href: '#/account/join' }, 'Create account'), h('a.btn', { href: '#/account' }, 'Sign in')))); return; }
    const mine = me.links.find(l => l.site === site);
    const forms = {
      lichess: () => [h('p', 'You sign in on lichess.org, and they tell us who you are. We ask for no permissions and never see your password.'), h('button.btn.go.big', { onclick: goLichess }, 'Sign in with Lichess')],
      chesscom() {
        const step = h('div.stack');
        const first = () => fill(step, form([input('username', 'Your Chess.com username', { autocomplete: 'off' })], 'Get my code', async d => second((await call('account', { do: 'code', username: d.username })).code)));
        const second = code => {
          const err = h('p', { role: 'status' }), mine = ++watch, btn = h('button.btn.go', { onclick: () => check(true) }, 'Check');
          // Chess.com takes a minute or so to publish a change, so keep looking
          const check = async pressed => {
            if (mine !== watch) return;
            btn.disabled = true;
            if (pressed) fill(err, 'Looking at your Chess.com profile...');
            try { const r = await call('account', { do: 'check' }); watch++; await done(r, site); return; } catch (x) {
              if (mine !== watch) return;
              const waiting = /not showing/.test(x.message);
              fill(err, waiting ? 'Not there yet. Chess.com usually takes a minute or two after you save. This page keeps checking, so you can leave it open.' : h('span.error', x.message));
              if (waiting && pressed) tries = 0;
              if (waiting && tries++ < 20) { clearTimeout(timer); timer = setTimeout(check, 15000); }
            }
            btn.disabled = false;
          };
          let tries = 0;
          fill(step, h('ol.stack.s', { style: { margin: 0, 'padding-left': '1.3rem' } }, h('li', 'Copy this code: ', h('b.num', code), ' ', h('button.btn.s', { onclick: () => navigator.clipboard?.writeText(code).then(() => toast('Copied')) }, 'Copy')), h('li', 'Open ', h('a', { href: 'https://www.chess.com/settings', target: '_blank', rel: 'noopener' }, 'your Chess.com profile settings'), ', paste it in Location, and save.'), h('li', 'Come back and press Check. You can change it back afterwards.')),
            h('div.row', btn, h('button.btn', { onclick: () => { watch++; first(); } }, 'Different name')), err);
        };
        first();
        return step;
      }
    };
    fill(box, h('div.stack', chips(Object.entries(SITES), site, s => { watch++; site = s; draw(); }),
      mine ? h('div.ask', h('p', h('b', mine.username), ` on ${SITES[site]} is linked.`), h('div.row', h('button.btn', { onclick: () => { if (site === 'lichess') goLichess(); else forms.chesscom && fill(box, forms.chesscom()); } }, 'Check again'), h('button.btn', { onclick: async () => { await call('account', { do: 'unlink', site }); await refreshMe(); draw(); } }, 'Unlink'))) : forms[site]()));
  };
  fill(root, head('Bring your profile over', 'Prove an account is yours and your ratings start where you left off, instead of at 1200.'), h('div', { style: { 'max-width': '40rem' } }, box));
  const back = sessionStorage.getItem('lichess-return');
  const finish = async () => {
    if (!back || busy || !me.user) return;
    busy = true; sessionStorage.removeItem('lichess-return');
    fill(box, h('p.soft', 'Checking with Lichess...'));
    try { await done(await backFromLichess(back)); } catch (e) { toast(friendly(e)); draw(); }
  };
  draw();
  let seen = me.user?.id + String(me.ready);
  const off = onMe(() => { const now = me.user?.id + String(me.ready); if (!busy && now !== seen) draw(); seen = now; finish(); });
  finish();
  return () => { watch++; clearTimeout(timer); off(); };
}

