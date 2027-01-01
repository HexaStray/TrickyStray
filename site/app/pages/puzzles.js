import { Board } from '../lib/board.js';
import { coachBox, line } from '../lib/coach.js';
import { clock, fill, h, lineChart, plural, today, toast } from '../lib/dom.js';
import { themeInfo, THEMES, whyBad, whyGood } from '../lib/explain.js';
import { think } from '../lib/engine.js';
import { boardKeys, head, showKeys } from '../lib/parts.js';
import { award } from '../lib/progress.js';
import { byId, daily, pickNear, pickTheme, record, setup } from '../lib/puzzles.js';
import { moveSound, play } from '../lib/sound.js';
import { store } from '../lib/store.js';
import { tierBadge, tierOf, TIERS } from '../lib/tiers.js';

export default function puzzles(root, [mode, arg]) {
  const p = () => store.get('puzzles');
  if (mode === 'climb') return solver(root, { title: 'The climb', next: skip => pickNear(p().r, { skip }), rated: true });
  if (mode === 'theme') return solver(root, { title: themeInfo(arg)[0], next: () => pickTheme(arg, p().r), known: arg });
  if (mode === 'misses') { const list = p().misses.slice().reverse(); return solver(root, { title: 'Second chances', next: async () => (list.length ? byId(list.shift()) : null) }); }
  if (mode === 'daily') return solver(root, { title: 'Puzzle of the day', next: once(daily), daily: true });
  if (mode === 'one') return solver(root, { title: 'Puzzle', next: once(() => byId(arg)) });
  if (mode === 'rush') return rush(root, Number(arg) || 3);
  if (mode === 'survival') return rush(root, 0);
  return hub(root);
}
const once = fn => { let used = false; return () => (used ? null : (used = true, fn())); };

function hub(root) {
  const p = store.get('puzzles'), t = tierOf(p.r), total = p.solved + p.failed;
  const part = t.next ? (p.r - t.from) / (t.next.from - t.from) : 1;
  const done = p.daily[today()];
  const weak = Object.entries(p.themes).filter(([k, v]) => THEMES[k] && v[1] >= 5).map(([k, [a, b]]) => [k, a / b]).sort((a, b) => a[1] - b[1]).slice(0, 4);
  fill(root, head('Puzzles', 'Ten ranks, from Wood to Obsidian. Solve to climb, and your coach talks you through every one.'),
    h('div.stack.l',
      h('div.tiers', TIERS.map(x => h('div.tier' + (x === t ? '.now' : x.n > t.n ? '.locked' : ''), tierBadge(x), h('div', x.name), h('small', x === t ? Math.round(p.r) : x.from || 'Start')))),
      h('div.split.wide',
        h('div.stack.l',
          h('section.panel.stack', h('div.row.apart', h('div', h('h2', `You are in ${t.name}`), h('p.soft', t.next ? `${Math.ceil(t.next.from - p.r)} points until ${t.next.name}.` : 'Top of the ladder.')), h('a.btn.go.big', { href: '#/puzzles/climb' }, 'Keep climbing')), h('div.bar', h('i', { style: { width: `${Math.max(2, part * 100)}%` } }))),
          h('section.shelf',
            tile('#/puzzles/daily', 'Puzzle of the day', done ? 'Solved. A new one comes at midnight.' : 'One position, the same for everyone.'),
            tile('#/puzzles/rush/3', 'Rush, 3 minutes', `They get harder. Three misses and it is over. ${p.rush ? `Your best is ${p.rush}.` : ''}`),
            tile('#/puzzles/rush/5', 'Rush, 5 minutes', 'Same rules, a bit more time to breathe.'),
            tile('#/puzzles/survival', 'Survival', `No clock, three lives. ${p.survival ? `Your best is ${p.survival}.` : 'How far can you get?'}`),
            tile('#/puzzles/misses', 'Second chances', p.misses.length ? `${plural(p.misses.length, 'puzzle')} you got wrong, waiting.` : 'Puzzles you miss collect here.')),
          h('section.stack', h('h2', 'Pick a theme'), h('div.chips', Object.entries(THEMES).map(([id, [name]]) => h('a.chip', { href: `#/puzzles/theme/${id}`, style: { color: 'inherit', 'text-decoration': 'none' } }, name))))),
        h('aside.stack.l',
          h('section.stack.s', h('h2', 'Your rating'), p.history.length > 1 ? lineChart(p.history, { label: 'Puzzle rating over time' }) : h('p.soft', 'Solve a few and a graph grows here.')),
          h('section', h('div.list', stat('Solved', p.solved), stat('Success rate', total ? `${Math.round(p.solved / total * 100)}%` : '-'), stat('Current streak', p.streak), stat('Best streak', p.best))),
          weak.length > 0 && h('section.stack.s', h('h2', 'Needs work'), h('div.list', weak.map(([k, v]) => h('a.item', { href: `#/puzzles/theme/${k}` }, h('span.grow', THEMES[k][0]), h('b.num', `${Math.round(v * 100)}%`)))))))));
}
const tile = (href, name, text) => h('a.tile', { href }, h('h3', name), h('p', text));
const stat = (k, v) => h('div.item', h('span.grow', k), h('b.num', v));

// ---- one puzzle at a time, with the coach
function solver(root, o) {
  const talk = coachBox(), info = h('div.stack.s'), tools = h('div.actions'), stop = new AbortController(), skip = [];
  const board = new Board({ onMove: m => answer(m) });
  const rank = h('div.row.tight');
  fill(root, h('div.table.roomy', h('section.board-col', h('div.row.apart', h('a', { href: '#/puzzles' }, 'All puzzles'), h('h3', o.title)), h('div.board-box', board.el)), h('aside.side', talk.el, rank, info, tools)));
  let p, s, pos, step, failed, hints, over, token = 0;

  const showRank = diff => {
    const q = store.get('puzzles'), t = tierOf(q.r);
    fill(rank, h('div', { style: { width: '3.4rem' } }, tierBadge(t)), h('div.grow', h('div.row.apart', h('b', t.name), h('b.num', Math.round(q.r), diff ? h('span' + (diff > 0 ? '.good' : '.bad'), ` ${diff > 0 ? '+' : ''}${diff}`) : null)), h('div.bar', h('i', { style: { width: `${t.next ? Math.max(2, (q.r - t.from) / (t.next.from - t.from) * 100) : 100}%` } }))));
  };
  async function next() {
    const mine = ++token;
    fill(info, h('p.soft', 'Finding one for you...')); fill(tools);
    p = await o.next(skip);
    if (mine !== token || stop.signal.aborted) return;
    if (!p) { talk.say('That is all of them here.'); fill(info, h('h2', 'All done')); fill(tools, h('a.btn.go', { href: '#/puzzles' }, 'More puzzles')); return; }
    skip.push(p.id);
    s = setup(p); pos = s.pos; step = 0; failed = false; hints = 0; over = false;
    const us = pos.turn;
    board.clearPremoves(); board.setBadge(null); board.setArrows([]); board.setGlow([]); board.clearMarks();
    board.flipped = us === 'b'; board.draw();
    board.set(s.before, { animate: false, side: null });
    setTimeout(() => { if (mine !== token) return; board.set(pos, { last: s.first, side: us }); moveSound(s.first, pos.inCheck()); }, 450);
    if (o.rated) showRank(); else fill(rank);
    fill(info, h('h2', `${us === 'w' ? 'White' : 'Black'} to move`), h('p.soft.small', o.known ? themeInfo(o.known)[1] : `Puzzle rating ${p.r}`));
    talk.say(Math.random() < 0.5 ? line('hello') : 'What would you play here?', { aloud: false });
    buttons();
  }
  const buttons = () => fill(tools, h('button.btn', { onclick: hint }, hints ? 'Another hint' : 'Hint'), h('button.btn', { onclick: () => giveUp() }, 'Show me'), h('button.btn', { onclick: () => { board.flip(); } }, 'Flip'));

  function hint() {
    if (over) return;
    hints++;
    const m = pos.fromUci(s.line[step]), th = p.themes.find(t => THEMES[t]);
    if (hints === 1) talk.say(`${line('hint')} ${th ? themeInfo(th)[1] : 'Checks, captures, then threats.'}`);
    else if (hints === 2) { board.setGlow([m.from]); talk.say('This piece does the work.'); }
    else { board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]); talk.say(`Play ${pos.san(m)}. ${whyGood(pos, m)}`); }
    buttons();
  }
  async function answer(m) {
    if (over) return;
    const want = pos.fromUci(s.line[step]), next = pos.play(m);
    const mate = !next.moves().length && next.inCheck();
    board.setGlow([]); board.setArrows([]);
    if (pos.uci(m) !== s.line[step] && !mate) return miss(m);
    moveSound(m, next.inCheck());
    const first = step === 0, was = pos;
    pos = next; step++;
    board.set(pos, { last: m }); board.setBadge(m.to, 'best');
    if (mate || step >= s.line.length) return solved(was, m);
    if (first || want) talk.say(`${line('right')} ${whyGood(was, m)}`, { aloud: false });
    const mine = token, r = pos.fromUci(s.line[step]);
    await new Promise(f => setTimeout(f, 480));
    if (mine !== token) return;
    moveSound(r, pos.play(r).inCheck());
    pos = pos.play(r); step++; hints = Math.min(hints, 1);
    board.setBadge(null);
    board.set(pos, { last: r });
    const pre = board.nextPremove();
    if (pre) setTimeout(() => mine === token && answer(pre), 90);
  }
  let busy = false;
  async function miss(m) {
    play('wrong');
    if (!failed) { failed = true; const d = record(p, false, { rated: !!o.rated }); if (o.rated) showRank(d); award({ type: 'puzzle', ok: false }); }
    board.clearPremoves();
    const at = pos;
    board.set(at.play(m), { last: m, side: null }); board.setBadge(m.to, 'blunder');
    talk.say(line('wrong'));
    if (busy) return;
    busy = true;
    const mine = token, a = await think(at.play(m), { depth: 12, time: 300, signal: stop.signal }).catch(() => null);
    busy = false;
    if (mine !== token || pos !== at) return;
    const why = a?.lines[0] ? whyBad(at, m, null, a.lines[0]) : '';
    talk.say(`${line('wrong')} ${why}`);
    setTimeout(() => { if (mine !== token || pos !== at || over) return; board.setBadge(null); board.set(at, { last: null, side: at.turn }); }, 900);
  }
  function solved(was, m) {
    over = true;
    play('right');
    const before = tierOf(store.get('puzzles').r), clean = hints === 0;
    let diff = null;
    if (!failed) { diff = record(p, true, { rated: !!o.rated, clean }); award({ type: 'puzzle', ok: true, clean }); }
    else if (!o.rated) store.set('puzzles', { misses: store.get('puzzles').misses.filter(x => x !== p.id) });
    if (o.daily && !failed) store.set('puzzles', { daily: { [today()]: true } });
    const now = tierOf(store.get('puzzles').r);
    if (o.rated) { showRank(diff); if (now.n > before.n) { toast(`You reached ${now.name}!`); play('win'); } }
    explain(failed ? 'no' : 'ok', failed ? 'Solved in the end' : clean ? 'Solved' : 'Solved with help');
  }
  function giveUp() {
    if (over) return;
    if (!failed) { failed = true; const d = record(p, false, { rated: !!o.rated }); if (o.rated) showRank(d); }
    over = true;
    board.clearPremoves();
    replay(s.line, s.pos);
    explain('no', 'Here is how it goes');
  }
  async function replay(line, from) {
    const mine = token;
    let q = from;
    board.setBadge(null); board.setArrows([]); board.set(q, { side: null, last: s.first });
    for (const u of line) {
      await new Promise(f => setTimeout(f, 800));
      if (mine !== token) return;
      const m = q.fromUci(u); q = q.play(m);
      board.set(q, { last: m, side: null }); moveSound(m, q.inCheck());
    }
  }
  function explain(cls, title) {
    const main = s.pos.fromUci(s.line[0]), known = p.themes.filter(t => THEMES[t] && !/^mateIn|Endgame$/.test(t)), th = known[0] || p.themes.find(t => THEMES[t]);
    board.side = null;
    talk.say(`${s.pos.san(main)} is the key. ${whyGood(s.pos, main)} ${th ? themeInfo(th)[2] : ''}`);
    let q = s.pos;
    const sans = s.line.map(u => { const m = q.fromUci(u), t = (q.turn === 'w' ? `${q.full}. ` : q === s.pos ? `${q.full}... ` : '') + q.san(m); q = q.play(m); return t; });
    fill(info, h('div.verdict.' + cls, title), h('p', h('b', sans.join(' '))), h('div.chips', p.themes.filter(t => THEMES[t]).slice(0, 4).map(t => h('a.chip', { href: `#/puzzles/theme/${t}`, style: { color: 'inherit', 'text-decoration': 'none' } }, themeInfo(t)[0]))));
    fill(tools, h('button.btn.go', { onclick: next }, 'Next'), h('button.btn', { onclick: () => replay(s.line, s.pos) }, 'Replay'), h('a.btn', { href: `#/analysis/fen/${encodeURIComponent(s.pos.fen())}` }, 'Analyse'));
    tools.querySelector('button').focus({ preventScroll: true });
  }
  next().catch(e => fill(info, h('p.error', e.message)));
  const keys = boardKeys({ h: hint, f: () => board.flip(), x: () => { board.clearPremoves(); board.clearMarks(); }, n: () => over && next(), '?': showKeys });
  return () => { token++; stop.abort(); keys(); board.destroy(); talk.off(); };
}

// ---- rush and survival
function rush(root, minutes) {
  const board = new Board({ onMove: m => answer(m) }), score = h('div.big-type', '0'), time = h('div.clock'), lives = h('div.row'), heat = h('div.heat'), note = h('p.soft'), act = h('div.row');
  let n = 0, missed = 0, r = 500, left = minutes * 60000, last = 0, timer = 0, p, s, pos, step, over = true, dead = false, ready = null;
  const skip = [], key = minutes ? 'rush' : 'survival', results = [];
  const prep = () => pickNear(r, { skip, spread: 60 }).then(x => { skip.push(x.id); return x; });
  fill(root, h('div.table.roomy', h('section.board-col', h('div.row.apart', h('a', { href: '#/puzzles' }, 'All puzzles'), h('h3', minutes ? `Rush, ${minutes} minutes` : 'Survival')), h('div.board-box', board.el)),
    h('aside.side', minutes > 0 && h('div.row.apart', h('span'), time), score, lives, heat, note, act)));
  time.textContent = clock(left);
  const hearts = () => fill(lives, [0, 1, 2].map(i => h('span.tag' + (i < 3 - missed ? '.hot' : ''), i < 3 - missed ? 'Life' : 'Gone')));
  hearts();
  note.textContent = 'They start easy and get nasty. Your premoves work here too.';
  fill(act, h('button.btn.go.big', { onclick: begin }, 'Start'));
  function begin() {
    over = false; last = performance.now(); fill(act); note.textContent = '';
    if (minutes) timer = setInterval(() => { const t = performance.now(); left -= t - last; last = t; time.textContent = clock(left); time.classList.toggle('run', true); time.classList.toggle('low', left < 15000); if (left <= 0) end(); }, 100);
    play('start'); load();
  }
  async function load() {
    p = await (ready || prep());
    if (over || dead) return;
    r = Math.min(2900, 500 + n * (minutes ? 65 : 55));
    ready = prep(); ready.catch(() => {});
    s = setup(p); pos = s.pos; step = 0;
    board.clearPremoves(); board.setBadge(null);
    board.flipped = pos.turn === 'b'; board.draw();
    board.set(s.before, { animate: false, side: null });
    const mine = p;
    setTimeout(() => { if (!over && mine === p) { board.set(pos, { last: s.first, side: pos.turn }); moveSound(s.first, pos.inCheck()); } }, 220);
  }
  function answer(m) {
    if (over) return;
    const next = pos.play(m), mate = !next.moves().length && next.inCheck();
    if (pos.uci(m) !== s.line[step] && !mate) return done(false);
    moveSound(m, next.inCheck());
    pos = next; step++;
    board.set(pos, { last: m });
    if (mate || step >= s.line.length) return done(true);
    const rep = pos.fromUci(s.line[step]), mine = p;
    setTimeout(() => {
      if (over || mine !== p) return;
      pos = pos.play(rep); step++; board.set(pos, { last: rep }); moveSound(rep, pos.inCheck());
      const pre = board.nextPremove();
      if (pre) setTimeout(() => mine === p && answer(pre), 60);
    }, 220);
  }
  function done(ok) {
    results.push({ p, ok });
    heat.append(h('i' + (ok ? '.ok' : '.no')));
    record(p, ok, { rated: false });
    if (ok) { n++; score.textContent = n; play('right'); } else { missed++; play('wrong'); hearts(); }
    board.side = null;
    if (missed >= 3) return end();
    setTimeout(load, ok ? 140 : 420);
  }
  function end() {
    if (over) return;
    over = true; clearInterval(timer);
    board.side = null; board.clearPremoves();
    const best = store.get('puzzles')[key], record_ = n > best;
    if (record_) store.set('puzzles', { [key]: n });
    play(record_ ? 'win' : 'lose');
    award({ type: 'rush', score: n });
    note.textContent = record_ ? 'A new best.' : `Your best is ${best}.`;
    const bad = results.filter(x => !x.ok);
    fill(act, h('button.btn.go', { onclick: () => { dispatchEvent(new HashChangeEvent('hashchange')); } }, 'Again'), bad.map((x, i) => h('a.btn', { href: `#/puzzles/one/${x.p.id}` }, `See miss ${i + 1}`)));
  }
  return () => { dead = true; over = true; clearInterval(timer); board.destroy(); };
}

