// node tools/check-lessons.mjs
// Plays every answer in site/app/data/lessons.js past Stockfish and lists the doubtful ones.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const load = async f => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL(f, import.meta.url), 'utf8')));
const { Position } = await load('../site/app/core/chess.js');
const { LESSONS, DRILLS } = await load('../site/app/data/lessons.js');

const sf = spawn(process.execPath, [fileURLToPath(new URL('../site/engines/stockfish-19-lite-single.js', import.meta.url))]);
let onLine = () => {};
let rest = '';
sf.stdout.on('data', d => { rest += d; const l = rest.split('\n'); rest = l.pop(); l.forEach(x => onLine(x)); });
const score = fen => new Promise(done => {
  let cp = 0;
  onLine = t => {
    const s = / score (cp|mate) (-?\d+)/.exec(t);
    if (s) cp = s[1] === 'cp' ? +s[2] : Math.sign(+s[2] || -1) * (10000 - Math.abs(+s[2]));
    if (t.startsWith('bestmove')) done(cp);
  };
  sf.stdin.write(`position fen ${fen}\ngo depth 18\n`);
});
let bad = 0;
for (const l of LESSONS) for (const s of l.steps) {
  if (!s.fen) continue;
  const pos = new Position(s.fen);
  if (pos.inCheck(pos.turn === 'w' ? 'b' : 'w')) { bad++; console.log(l.id, 'impossible position', s.fen); }
  if (s.kind !== 'move') continue;
  const top = await score(s.fen);
  for (const u of s.ok) {
    const m = pos.fromUci(u);
    if (!m) { bad++; console.log(l.id, 'illegal', u); continue; }
    const next = pos.play(m), end = next.outcome();
    const got = end ? (end.winner ? 10000 : 0) : -await score(next.fen());
    if (got < Math.min(top, 320) - 60) { bad++; console.log(l.id, u, 'scores', got, 'but best is', top); }
    if (s.reply && !next.fromUci(s.reply)) { bad++; console.log(l.id, 'illegal reply', s.reply); }
  }
}
for (const d of DRILLS) {
  const cp = await score(d.fen);
  if (d.hold ? cp < -60 : cp < 150)  { bad++; console.log('drill', d.id, cp); }
}
console.log(bad ? `${bad} to fix` : 'All good');
sf.kill();
process.exit(bad ? 1 : 0);
