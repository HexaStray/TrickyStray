import { Position, sqIndex } from '../core/chess.js';
import { findBot } from '../data/bots.js';
import { CHAPTERS, DRILLS, LESSONS } from '../data/lessons.js';
import { Board, thumb } from '../lib/board.js';
import { COACHES, coach, coachBox, line } from '../lib/coach.js';
import { fill, h, plural } from '../lib/dom.js';
import { themeInfo, whyGood } from '../lib/explain.js';
import { face, head, resultIcon, subnav } from '../lib/parts.js';
import { award } from '../lib/progress.js';
import { setup, tier } from '../lib/puzzles.js';
import { moveSound, play } from '../lib/sound.js';
import { settings, store } from '../lib/store.js';
import { startTable } from '../lib/table.js';
import { RANKS } from '../data/ranks.js';

const TABS = [['#/learn', 'Lessons'], ['#/learn/drills', 'Endgame drills'], ['#/learn/coaches', 'Coaches'], ['#/learn/ranks', 'Move ranks']];

export default function learn(root, [what, id]) {
  if (what === 'lesson') return lesson(root, LESSONS.find(l => l.id === id) || LESSONS[0]);
  if (what === 'drill') return drill(root, DRILLS.find(d => d.id === id) || DRILLS[0]);
  if (what === 'drills') return drills(root);
  if (what === 'coaches') return coaches(root);
  if (what === 'ranks') return ranks(root);
  const done = store.get('progress').lessons, next = LESSONS.find(l => !done[l.id]);
  fill(root, head('Learn', next ? `${plural(Object.keys(done).length, 'lesson')} finished out of ${LESSONS.length}.` : 'Every lesson finished. You could teach this.', next && h('a.btn.go.big', { href: `#/learn/lesson/${next.id}` }, Object.keys(done).length ? `Next: ${next.name}` : 'Start from the beginning')), subnav(TABS, '#/learn'),
    h('div.stack.l', CHAPTERS.map(c => h('section.stack', h('h2', c.name), h('div.shelf.s', c.lessons.map(l => {
      const s = l.steps.find(x => x.fen), cover = s ? thumb(s.fen) : l.steps[0].kind === 'collect' ? thumb(alone(l.steps[0].piece, l.steps[0].from)) : null;
      return h('a.tile', { href: `#/learn/lesson/${l.id}` }, cover, h('h3', l.name), h('p', done[l.id] ? 'Done' : plural(l.steps.length, 'step')));
    }))))));
}
const alone = (p, at) => { const b = Array(64).fill(null); b[sqIndex(at)] = p; return place(b) + ' w - - 0 1'; };
const place = b => { const pos = new Position('8/8/8/8/8/8/8/8 w - - 0 1'); pos.board = b; return pos.placement(); };

function lesson(root, l) {
  const board = new Board({ onMove: m => onMove?.(m) }), talk = coachBox(), tools = h('div.row'), bar = h('i'), info = h('div');
  let n = -1, onMove = null, dead = false, token = 0;
  fill(root, h('div.table.roomy', h('section.board-col', h('div.row.apart', h('a', { href: '#/learn' }, 'All lessons'), h('h3', l.name)), h('div.board-box', board.el)), h('aside.side', talk.el, h('div.bar', bar), info, tools)));
  const wait = ms => new Promise(f => setTimeout(f, ms));
  const cont = (text = 'Next') => { fill(tools, h('button.btn.go.big', { onclick: step }, text)); tools.firstChild.focus({ preventScroll: true }); };

  async function step() {
    n++; token++; onMove = null;
    board.setArrows([]); board.setGlow([]); board.setBadge(null); board.clearMarks(); fill(info); fill(tools);
    bar.style.width = `${n / l.steps.length * 100}%`;
    const s = l.steps[n];
    if (!s) return finish();
    board.flipped = false; board.draw();
    ({ show, collect, move: find, theme: motif })[s.kind](s);
  }
  function show(s) {
    board.set(new Position(s.fen), { side: null, animate: false });
    if (s.glow) board.setGlow(s.glow.map(sqIndex));
    talk.say(s.say); cont();
  }
  // Move one piece as often as you like, no opponent
  function collect(s) {
    let at = sqIndex(s.from), moves = 0;
    const fish = new Set(s.fish.map(sqIndex));
    const draw = last => {
      const b = Array(64).fill(null);
      b[at] = s.piece;
      board.set(new Position(place(b) + ' w - - 0 1'), { side: 'w', last, animate: !!last });
      for (const c of board.cells) { c.querySelector('.fish')?.remove(); if (fish.has(+c.dataset.sq)) c.append(h('img.fish', { src: 'assets/cats/fish.svg', alt: 'fish' })); }
    };
    talk.say(s.say); draw();
    fill(info, h('p.soft', `${plural(fish.size, 'fish').replace('fishs', 'fish')} to go.`));
    fill(tools, h('button.btn', { onclick: () => { n--; step(); } }, 'Start over'));
    onMove = m => {
      at = m.to; moves++;
      const got = fish.delete(at);
      moveSound(got ? { captured: 'p' } : m);
      draw(m);
      if (fish.size) { fill(info, h('p.soft', `${fish.size} fish to go.`)); return; }
      play('right'); board.side = null; onMove = null;
      talk.say(`${line('right')} ${plural(moves, 'move')}.`); cont();
    };
  }
  function find(s) {
    const pos = new Position(s.fen), mine = token;
    board.set(pos, { side: pos.turn, animate: false });
    talk.say(s.say);
    let tries = 0;
    const hint = () => { const m = pos.fromUci(s.ok[0]); if (++tries > 1) board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]); else board.setGlow([m.from]); };
    fill(tools, h('button.btn', { onclick: hint }, 'Hint'));
    onMove = async m => {
      if (!s.ok.includes(pos.uci(m))) { play('wrong'); talk.say(line('wrong')); board.set(pos, { side: pos.turn, animate: false }); hint(); return; }
      onMove = null; board.setGlow([]); board.setArrows([]);
      const next = pos.play(m);
      board.set(next, { last: m, side: null }); board.setBadge(m.to, 'best'); moveSound(m, next.inCheck());
      talk.say(s.then);
      if (s.reply) { await wait(700); if (mine !== token || dead) return; const r = next.fromUci(s.reply); board.setBadge(null); board.set(next.play(r), { last: r, side: null }); moveSound(r, false); }
      cont();
    };
  }
  async function motif(s) {
    const mine = token, rows = (await Promise.all(['wood', 'stone'].map(tier))).flat().filter(p => p.themes.includes(s.theme));
    const more = rows.length < s.n ? (await tier('bronze')).filter(p => p.themes.includes(s.theme)) : [];
    if (mine !== token || dead) return;
    const list = [...rows, ...more].slice(0, 60), picks = [];
    while (picks.length < s.n && list.length) picks.push(list.splice(Math.floor(Math.random() * list.length), 1)[0]);
    let k = 0;
    const one = () => {
      if (k >= picks.length) { talk.say(`${line('great')} ${themeInfo(s.theme)[2]}`); cont(); return; }
      const p = picks[k++], q = setup(p);
      let pos = q.pos, i = 0, tries = 0;
      const us = pos.turn;
      board.flipped = us === 'b'; board.draw(); board.setBadge(null); board.setArrows([]); board.setGlow([]);
      board.set(pos, { last: q.first, side: us, animate: false });
      fill(info, h('p.soft', `${k} of ${picks.length}, ${us === 'w' ? 'White' : 'Black'} to move`));
      talk.say(themeInfo(s.theme)[1]);
      const hint = () => { const m = pos.fromUci(q.line[i]); if (++tries > 1) board.setArrows([{ from: m.from, to: m.to, kind: 'best' }]); else board.setGlow([m.from]); };
      fill(tools, h('button.btn', { onclick: hint }, 'Hint'));
      onMove = async m => {
        const next = pos.play(m), mate = !next.moves().length && next.inCheck();
        if (pos.uci(m) !== q.line[i] && !mate) { play('wrong'); talk.say(line('wrong')); board.set(pos, { side: us, animate: false }); hint(); return; }
        board.setGlow([]); board.setArrows([]); moveSound(m, next.inCheck());
        const was = pos, t = token;
        pos = next; i++; board.set(pos, { last: m, side: null });
        if (mate || i >= q.line.length) { play('right'); talk.say(whyGood(was, m)); onMove = null; fill(tools, h('button.btn.go', { onclick: one }, k < picks.length ? 'Next one' : 'Done')); tools.firstChild.focus({ preventScroll: true }); return; }
        await wait(450); if (t !== token || dead) return;
        const r = pos.fromUci(q.line[i++]); pos = pos.play(r); board.set(pos, { last: r, side: us }); moveSound(r, pos.inCheck());
      };
    };
    one();
  }
  function finish() {
    const p = store.get('progress'), first = !p.lessons[l.id], i = LESSONS.indexOf(l), nx = LESSONS[i + 1];
    store.set('progress', { lessons: { ...p.lessons, [l.id]: Date.now() } });
    if (first) award({ type: 'lesson' });
    play('win'); bar.style.width = '100%';
    talk.say(line('great'));
    fill(info, h('h2', `${l.name}, done`));
    fill(tools, nx && h('a.btn.go.big', { href: `#/learn/lesson/${nx.id}` }, `Next: ${nx.name}`), h('a.btn', { href: '#/learn' }, 'All lessons'));
  }
  step();
  return () => { dead = true; token++; board.destroy(); talk.off(); };
}

function drills(root) {
  const done = store.get('progress').drills;
  fill(root, head('Learn', 'Endings you should be able to play in your sleep. Stockfish takes the other side.'), subnav(TABS, '#/learn/drills'),
    h('div.shelf', DRILLS.map(d => h('a.tile', { href: `#/learn/drill/${d.id}` }, thumb(d.fen, { flipped: d.fen.includes(' b ') }), h('h3', d.name, done[d.id] && h('span.good', ' Done')), h('p', d.about), h('p.small', d.hold ? 'Goal: do not lose' : 'Goal: checkmate')))));
}
function drill(root, d) {
  let stop;
  const begin = () => {
    stop?.();
    stop = startTable(root, {
      kind: 'bot', bot: { ...findBot('stockfish'), says: [] }, fen: d.fen, me: d.fen.split(' ')[1], rated: false, help: false, hold: d.hold ? d.hold * 2 : 0,
      goal: `${d.about} ${d.hold ? `Hold for ${d.hold} moves, or reach a draw.` : 'Checkmate to pass.'}`,
      onEnd({ won, drew, helped, show }) {
        const ok = won || (d.hold && drew), p = store.get('progress');
        if (ok && !helped) { const first = !p.drills[d.id]; store.set('progress', { drills: { ...p.drills, [d.id]: Date.now() } }); if (first) award({ type: 'drill' }); }
        const next = DRILLS[DRILLS.indexOf(d) + 1];
        show(h('div.result', h('div.result-head', h('img', { src: resultIcon(ok, false, 'mate'), alt: '' }), h('h2', ok ? (helped ? 'Passed, with help' : 'Passed') : drew ? 'Only a draw' : 'Not this time')), helped && ok && h('p.soft', 'Do it once without hints and it counts.'), h('div.row', h('button.btn.go', { onclick: begin }, 'Again'), ok && next && h('a.btn', { href: `#/learn/drill/${next.id}` }, next.name), h('a.btn', { href: '#/learn/drills' }, 'All drills'))));
      }
    });
  };
  begin();
  return () => stop?.();
}
function coaches(root) {
  const grid = h('div.split'), draw = () => fill(grid, COACHES.map(c => h('button.coach-card' + (c.id === settings().coach ? '.on' : ''), { 'aria-pressed': String(c.id === settings().coach), onclick: () => { store.set('settings', { coach: c.id }); draw(); } }, face(c.art, '.big'), h('div.stack.s', h('h3', c.name), h('p.small.soft', `${c.from}. Teaches ${c.teaches.toLowerCase()}.`), h('p', c.about), c.id === settings().coach && h('p.small', h('b', `"${c.lines.hello[0]}"`))))));
  draw();
  fill(root, head('Learn', `${coach().name} is your coach right now. Pick whoever you listen to best.`), subnav(TABS, '#/learn/coaches'), grid);
}
function ranks(root) {
  fill(root, head('Learn', 'Every move in a review gets one of these sixteen ranks.'), subnav(TABS, '#/learn/ranks'),
    h('div.shelf', RANKS.map(r => h('div.row.tight', { style: { 'align-items': 'start' } }, h('img', { src: r.art, width: 44, height: 44, alt: '' }), h('div', h('h3', r.name), h('p.soft', r.about))))));
}

