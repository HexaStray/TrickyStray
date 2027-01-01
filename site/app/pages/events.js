import { BOTS, findBot } from '../data/bots.js';
import { ACHIEVEMENTS, award, checkAchievements, level, quests, stats, streak } from '../lib/progress.js';
import { ago, fill, h, seeded, shuffle, toast, today } from '../lib/dom.js';
import { catArt, face, head, icon, resultIcon, subnav } from '../lib/parts.js';
import { db, me, must } from '../lib/net.js';
import { store } from '../lib/store.js';
import { startTable } from '../lib/table.js';

const TABS = [['#/events', 'This week'], ['#/events/gauntlet', 'Gauntlet'], ['#/events/cup', 'Cup'], ['#/events/arena', 'Arena'], ['#/events/awards', 'Achievements']];
export default function events(root, [what, arg]) {
  if (what === 'gauntlet') return gauntlet(root);
  if (what === 'cup') return cup(root, arg);
  if (what === 'arena') return arena(root);
  if (what === 'awards') return awards(root);
  if (what === 'weekly') return weekly(root);
  return week(root);
}
const weekKey = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return today(x); };
// One special game a week, the same for everyone
const TWISTS = [
  ['Queen odds', 'You start without a queen. They do not.', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1', 'mochi'],
  ['Knights only', 'Three knights each and a wall of pawns.', 'nn2k1n1/pppppppp/8/8/8/8/PPPPPPPP/NN2K1N1 w - - 0 1', 'gus'],
  ['Pawn war', 'Kings and pawns. First one through wins.', '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', 'marbles'],
  ['Two queens', 'Two queens each. Good luck defending.', 'rnqqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNQQKBNR w KQkq - 0 1', 'clover'],
  ['Rook for two', 'You gave up a rook. They gave up bishop and knight.', 'r1bqk2r/pppppppp/2n5/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1', 'gus'],
  ['Head start', 'Every pawn has already taken a step.', 'rnbqkbnr/8/pppppppp/8/8/PPPPPPPP/8/RNBQKBNR w KQkq - 0 1', 'fig'],
  ['Bishop pair', 'Two bishops against two knights.', 'rn1qk1nr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKB1R w KQkq - 0 1', 'marbles'],
  ['Late start', 'Pieces are already out. No opening to remember.', 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7', 'sable']
];
const twist = () => TWISTS[Math.floor(seeded('week' + weekKey())() * TWISTS.length)];

function week(root) {
  const p = store.get('progress'), L = level(p.xp), [name, about] = twist(), done = p.weeklies[weekKey()];
  const mon = new Date(weekKey() + 'T12:00'), days = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return d; });
  fill(root, head('Events', 'Quests, streaks and things to win.'), subnav(TABS, '#/events'), h('div.split.wide',
    h('div.stack.l',
      h('section.panel.stack', h('div.row.apart', h('div', h('h2', `Twist of the week: ${name}`), h('p.soft', about)), h('a.btn.go.big', { href: '#/events/weekly' }, done ? 'Play again' : 'Play')), h('p.small', `Against ${findBot(twist()[3]).name}. `, done ? h('b.good', 'You beat it this week.') : 'Win once to collect it.')),
      h('section.stack.s', h('h2', 'Today\'s quests'), h('div.list', quests().map(q => h('div.item', h('span.grow', h('b', q.text), h('div.bar', { style: { 'margin-top': '.4rem' } }, h('i', { style: { width: `${q.have / q.goal * 100}%` } }))), h('span.num', q.have >= q.goal ? 'Done' : `${q.have}/${q.goal}`))))),
      h('section.shelf', h('a.tile', { href: '#/events/gauntlet' }, h('h3', 'Gauntlet'), h('p', `Beat the cats one after another. One loss ends it.${p.gauntlet ? ` Your best is ${p.gauntlet}.` : ''}`)), h('a.tile', { href: '#/events/cup' }, h('h3', 'Cup'), h('p', 'Eight players, three rounds, one winner.')), h('a.tile', { href: '#/events/arena' }, h('h3', 'Arena'), h('p', 'Every rated online game this week scores points.')))),
    h('aside.stack.l',
      h('section.stack', h('h2', streak() ? `${streak()}-day streak` : 'No streak yet'), h('div.week', days.map(d => h('div', h('i' + (p.days[today(d)] ? '.did' : ''), d.getDate()), 'MTWTFSS'[(d.getDay() + 6) % 7]))), h('p.soft.small', 'Do anything that earns points and the day counts.')),
      h('section.stack.s', h('h2', `Level ${L.n}`), h('div.bar', h('i', { style: { width: `${L.left / L.need * 100}%` } })), h('p.soft.small', `${L.left} of ${L.need} points to level ${L.n + 1}`)))));
}
const common = () => ({ kind: 'bot', rated: false, hints: false, myName: me.profile?.username, myArt: me.profile ? catArt(me.profile.avatar) : undefined });

function weekly(root) {
  const [name, about, fen, bot] = twist();
  let stop;
  const begin = () => {
    stop?.();
    stop = startTable(root, { ...common(), bot: findBot(bot), me: 'w', fen, base: 600, inc: 5, goal: `${name}. ${about}`, onEnd({ won, title, show }) {
      if (won) { const p = store.get('progress'), k = weekKey(); if (!p.weeklies[k]) { store.set('progress', { weeklies: { ...p.weeklies, [k]: true }, xp: p.xp + 100 }); toast('Twist of the week beaten. 100 points'); } }
      show(h('div.result', h('div.result-head', h('img', { src: resultIcon(won, title === 'Draw', 'mate'), alt: '' }), h('h2', title)), h('div.row', h('button.btn.go', { onclick: begin }, 'Again'), h('a.btn', { href: '#/events' }, 'Events'))));
    } });
  };
  begin();
  return () => stop?.();
}

// ---- beat them all in a row
function gauntlet(root) {
  let n = 0, stop;
  const lobby = () => {
    const best = store.get('progress').gauntlet;
    fill(root, head('Events', 'Five minutes each, no hints, no take-backs. A draw replays. A loss and you start again.', h('button.btn.go.big', { onclick: fight }, 'Start')), subnav(TABS, '#/events/gauntlet'), h('div.bot-row', { style: { 'max-width': '60rem' } }, BOTS.map((b, i) => h('div.bot', { style: { opacity: i < best ? 1 : 0.45 } }, h('img', { src: b.art, alt: '' }), b.name, h('small', i < best ? 'Beaten' : b.r)))), best > 0 && h('p.soft', { style: { 'margin-top': '1.5rem' } }, `Your best run: ${best}.`));
  };
  const fight = () => {
    stop?.();
    const b = BOTS[n];
    stop = startTable(root, { ...common(), bot: b, me: n % 2 ? 'b' : 'w', base: 300, inc: 3, goal: `Number ${n + 1}. ${b.about}`, onEnd({ won, drew, title, show }) {
      if (won) { n++; const p = store.get('progress'); if (n > p.gauntlet) store.set('progress', { gauntlet: n }); checkAchievements(); }
      else if (!drew && n) award({ type: 'gauntlet', score: n });
      const all = n >= BOTS.length;
      show(h('div.result', h('div.result-head', h('img', { src: resultIcon(won, drew, 'mate'), alt: '' }), h('h2', all ? 'You beat everyone' : title)), won && !all ? h('button.btn.go.big', { onclick: fight }, `Next: ${BOTS[n].name}`) : drew ? h('button.btn.go', { onclick: fight }, 'Replay') : h('div.stack.s', h('p', `You got past ${n}.`), h('button.btn.go', { onclick: () => { n = 0; fight(); } }, 'Start again')), h('button.btn', { onclick: () => { stop?.(); stop = null; n = 0; lobby(); } }, 'Leave')));
    } });
  };
  lobby();
  return () => stop?.();
}

// ---- knockout
const score = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
function cup(root, arg) {
  const c = store.get('cup');
  const save = patch => { store.set('cup', patch); };
  const rating = id => (id === 'you' ? store.get('botrating').r : findBot(id).r);
  const info = id => (id === 'you' ? { name: me.profile?.username || 'You', art: me.profile ? catArt(me.profile.avatar) : 'assets/cats/pepper.svg' } : findBot(id));
  const fresh = () => {
    const mine = rating('you'), near = BOTS.filter(b => !b.full).sort((a, b) => Math.abs(a.r - mine) - Math.abs(b.r - mine)).slice(0, 7).map(b => b.id);
    save({ rounds: [shuffle(['you', ...near])], won: [[]], out: false, done: false });
  };
  const advance = won => { // settle the round: you by playing, everyone else by rating
    const r = c.rounds.length - 1, players = c.rounds[r], next = [];
    for (let i = 0; i < players.length; i += 2) {
      const [a, b] = [players[i], players[i + 1]];
      next.push(a === 'you' || b === 'you' ? (won ? 'you' : a === 'you' ? b : a) : Math.random() < score(rating(a), rating(b)) ? a : b);
    }
    const end = next.length === 1;
    save({ rounds: [...c.rounds, next], out: c.out || !won, done: end });
    if (end && next[0] === 'you') { store.set('progress', { cups: store.get('progress').cups + 1 }); award({ type: 'cup' }); toast('You won the cup'); }
  };
  if (arg === 'play' && c.rounds && !c.out && !c.done) {
    const players = c.rounds[c.rounds.length - 1], i = players.indexOf('you'), foe = findBot(players[i ^ 1]);
    let stop;
    const begin = () => {
      stop?.();
      stop = startTable(root, { ...common(), bot: foe, me: Math.random() < 0.5 ? 'w' : 'b', base: 600, inc: 5, goal: `${['Quarter-final', 'Semi-final', 'Final'][c.rounds.length - 1]} against ${foe.name}.`, onEnd({ won, drew, title, show }) {
        if (!drew) advance(won);
        show(h('div.result', h('div.result-head', h('img', { src: resultIcon(won, drew, 'mate'), alt: '' }), h('h2', title)), drew ? h('button.btn.go', { onclick: begin }, 'Replay it') : h('a.btn.go', { href: '#/events/cup' }, won ? 'Back to the bracket' : 'See who wins')));
      } });
    };
    begin();
    return () => stop?.();
  }
  const draw = () => {
    if (!c.rounds) { fill(root, head('Events', 'Eight players near your level. Win three and it is yours.', h('button.btn.go.big', { onclick: () => { fresh(); draw(); } }, 'Enter the cup')), subnav(TABS, '#/events/cup'), h('div.stack', { style: { 'grid-template-columns': 'minmax(0, 1fr)' } }, h('h2', 'Likely to show up'), h('div.bot-row', { style: { 'max-width': '46rem' } }, BOTS.filter(b => !b.full).sort((a, b) => Math.abs(a.r - rating('you')) - Math.abs(b.r - rating('you'))).slice(0, 7).map(b => h('div.bot', h('img', { src: b.art, alt: '' }), b.name, h('small', b.r)))), h('p.soft', `Cups won: ${store.get('progress').cups}`))); return; }
    while (c.out && !c.done) advance(false); // you are out, play the rest
    const champ = c.done && c.rounds[c.rounds.length - 1][0];
    const names = ['Quarter-finals', 'Semi-finals', 'Final'];
    fill(root, head('Events', champ ? `${info(champ).name} won the cup.` : `You are in the ${names[c.rounds.length - 1].toLowerCase().replace(/s$/, '')}.`, champ ? h('button.btn.go.big', { onclick: () => { fresh(); draw(); } }, 'New cup') : h('a.btn.go.big', { href: '#/events/cup/play' }, 'Play your match')), subnav(TABS, '#/events/cup'),
      h('div.bracket', names.map((t, r) => h('div', h('h3', t), Array.from({ length: 4 >> r }, (_, i) => { const ps = c.rounds[r]?.slice(i * 2, i * 2 + 2) || []; return h('div.pair', [0, 1].map(k => { const id = ps[k]; if (!id) return h('div.soft', 'To be decided'); const lost = c.rounds[r + 1] && !c.rounds[r + 1].includes(id); return h('div' + (lost ? '.out' : ''), h('img', { src: info(id).art, alt: '' }), h('span.grow', id === 'you' ? h('b', info(id).name) : info(id).name), h('span.soft', Math.round(rating(id)))); })); })))));
  };
  draw();
}
async function arena(root) {
  const body = h('div', h('p.soft', 'Loading...')), left = new Date(weekKey() + 'T00:00:00Z').getTime() + 7 * 864e5 - Date.now();
  fill(root, head('Events', `A win is one point, a draw is half. Ends in ${Math.max(1, Math.ceil(left / 864e5))} days.`, h('a.btn.go.big', { href: '#/play', onclick: () => store.set('setup', { mode: 'online' }) }, 'Play online')), subnav(TABS, '#/events/arena'), body);
  const rows = must(await (await db()).rpc('weekly_arena'));
  fill(body, rows.length ? h('div.table-wrap', h('table', h('thead', h('tr', h('th', '#'), h('th', 'Player'), h('th.r', 'Games'), h('th.r', 'Points'))), h('tbody', rows.map((r, i) => h('tr', h('td', i + 1), h('td', h('a.row', { href: `#/player/${r.username}` }, face(catArt(r.avatar)), r.username)), h('td.r', r.games), h('td.r', h('b', r.points))))))) : h('div.empty', h('h2', 'Nobody has played yet this week'), h('p', 'One rated online game puts you in first place.')));
}
function awards(root) {
  const got = store.get('progress').got, s = stats(), groups = [...new Set(ACHIEVEMENTS.map(a => a[3]))];
  const row = ([id, name, how, , count, goal, secret]) => {
    const done = got[id], have = Math.min(goal, Math.floor(count(s)));
    return h('div.award' + (done ? '.got' : ''), h('span.medal.big', icon(done ? 'events' : secret ? 'lock' : 'star')), h('div.grow', h('h3', secret && !done ? '???' : name), h('p.soft.small', secret && !done ? 'A secret. You will know it when it happens.' : how), done ? h('p.small.good', ago(done)) : !secret && goal > 1 && h('div', h('div.bar', h('i', { style: { width: `${have / goal * 100}%` } })), h('span.small.soft', `${have} of ${goal}`))));
  };
  fill(root, head('Events', `${ACHIEVEMENTS.filter(a => got[a[0]]).length} of ${ACHIEVEMENTS.length} collected.`), subnav(TABS, '#/events/awards'), h('div.stack.l', groups.map(g => { const list = ACHIEVEMENTS.filter(a => a[3] === g); return h('section', h('div.row', { style: { 'margin-bottom': '.9rem' } }, h('h2', g), h('span.soft', `${list.filter(a => got[a[0]]).length} of ${list.length}`)), h('div.awards', list.map(row))); })));
}
