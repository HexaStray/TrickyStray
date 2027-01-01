// Bringing in games from files, Lichess and Chess.com.
import { parsePgn } from '../core/chess.js';
import { dialog, fill, h, plural, toast } from './dom.js';
import { nameOf } from './openings.js';
import { me } from './net.js';
import { saveGame } from './store.js';

const splitPgn = text => text.replace(/\r/g, '').split(/\n\s*\n(?=\[)/).filter(t => /\d+\.|\[Event/.test(t));
const reason = t => { const s = (t || '').toLowerCase(); return /checkmate|mated/.test(s) ? 'checkmate' : /resign/.test(s) ? 'resignation' : /time/.test(s) ? 'time' : /stalemate/.test(s) ? 'stalemate' : /agree/.test(s) ? 'agreement' : 'other'; };

export async function addPgn(text, { user } = {}) {
  let added = 0, failed = 0, first = null;
  for (const part of splitPgn(text)) {
    try {
      const { tags, game } = parsePgn(part);
      if (!game.ply) continue;
      const who = (user || '').toLowerCase(), side = tags.White?.toLowerCase() === who ? 'w' : tags.Black?.toLowerCase() === who ? 'b' : 'both';
      const link = tags.Link || (/^https?:/.test(tags.Site || '') ? tags.Site : '');
      const id = 'in-' + (link.split('/').pop() || Math.abs([...game.ucis().join()].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7)).toString(36));
      const op = game.variant === 'standard' ? await nameOf(game.ucis()) : null;
      const day = (tags.UTCDate || tags.Date || '').replace(/\./g, '-'), at = Date.parse(`${day}T${tags.UTCTime || '12:00:00'}Z`) || Date.now();
      saveGame({
        id, at, kind: 'import', me: side, white: tags.White || 'White', black: tags.Black || 'Black', foeRating: Number(side === 'b' ? tags.WhiteElo : tags.BlackElo) || null, variant: game.variant, fen: game.startFen, ucis: game.ucis(),
        result: tags.Result === '1-0' ? 'w' : tags.Result === '0-1' ? 'b' : null, reason: reason(tags.Termination) === 'other' && game.outcome() ? game.outcome().reason : reason(tags.Termination), tc: tags.TimeControl || '-', opening: op?.name || null, link
      });
      first ??= id; added++;
    } catch { failed++; }
  }
  return { added, failed, first };
}

async function fetchGames(site, user, max = 30) {
  const u = encodeURIComponent(user.trim());
  if (site === 'lichess') {
    const r = await fetch(`https://lichess.org/api/games/user/${u}?max=${max}&perfType=bullet,blitz,rapid,classical`, { headers: { Accept: 'application/x-chess-pgn' } });
    if (!r.ok) throw new Error(r.status === 404 ? 'Lichess has no player with that name.' : 'Lichess is busy. Try again in a minute.');
    return r.text();
  }
  const r = await fetch(`https://api.chess.com/pub/player/${u.toLowerCase()}/games/archives`);
  if (!r.ok) throw new Error(r.status === 404 ? 'Chess.com has no player with that name.' : 'Chess.com is busy. Try again in a minute.');
  const months = (await r.json()).archives.reverse(), out = [];
  for (const m of months.slice(0, 6)) {
    const games = (await (await fetch(m)).json()).games.filter(g => g.rules === 'chess' && g.pgn).reverse();
    out.push(...games.map(g => g.pgn));
    if (out.length >= max) break;
  }
  return out.slice(0, max).join('\n\n');
}

export function importDialog(done) {
  const linked = s => me.links.find(l => l.site === s)?.username || '', note = h('p.small', { role: 'status' });
  const site = h('select', h('option', { value: 'lichess' }, 'Lichess'), h('option', { value: 'chesscom' }, 'Chess.com')), name = h('input', { type: 'text', placeholder: 'Username', value: linked('lichess'), autocomplete: 'off' });
  site.onchange = () => { name.value = linked(site.value) || name.value; };
  const text = h('textarea', { rows: 5, placeholder: 'Or paste one or more games in PGN format' }), file = h('input', { type: 'file', accept: '.pgn,text/plain' });
  file.onchange = async () => { text.value = await file.files[0].text(); };
  const report = r => {
    if (!r.added) { fill(note, h('span.error', r.failed ? 'None of those games could be read.' : 'No games found.')); return false; }
    toast(`Added ${plural(r.added, 'game')}${r.failed ? `, skipped ${r.failed}` : ''}`);
    if (done) done(r); else if (r.added === 1) location.hash = `#/review/${r.first}`; else if (location.hash === '#/review') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/review';
  };
  dialog('Bring in games', h('div.stack', h('div.row.tight', site, name), text, file, note), [['Cancel'], ['Add them', async () => {
    try {
      if (text.value.trim()) return report(await addPgn(text.value, { user: name.value.trim() || me.profile?.username }));
      if (!name.value.trim()) { fill(note, h('span.error', 'Type a username or paste a game.')); return false; }
      fill(note, 'Fetching your last 30 games...');
      return report(await addPgn(await fetchGames(site.value, name.value), { user: name.value.trim() }));
    } catch (e) { fill(note, h('span.error', e.message === 'Failed to fetch' ? 'Could not reach that site.' : e.message)); return false; }
  }, 'go']]);
}
