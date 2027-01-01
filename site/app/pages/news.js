import { ago, ask, fill, h, toast, toggle } from '../lib/dom.js';
import { canPost, db, friendly, isStaff, me, must, onMe, people } from '../lib/net.js';
import { markdown, newsPicture, plain } from '../lib/markdown.js';
import { latest, markSeen } from '../lib/news.js';
import { catArt, face, head } from '../lib/parts.js';
import { pickImage } from '../lib/pictures.js';
import { nameTag } from '../lib/tags.js';

export default function page(root, [what, id]) {
  let shown = '', writing = false;
  const draw = () => {
    const key = `${me.ready}${me.user?.id}${canPost()}`;
    if (key === shown || writing) return; // don't wipe a half-written post
    shown = key;
    const run = what === 'write' ? () => (me.ready ? (writing = canPost(), editor(root, id)) : fill(root, h('p.soft', 'One moment...'))) : what ? () => post(root, what) : () => all(root);
    Promise.resolve(run()).catch(e => fill(root, h('p.error', friendly(e))));
  };
  draw();
  return onMe(draw);
}
const day = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const COLS = 'id,author,title,body,cover,pinned,published,published_at,updated_at';
const by = (p, x) => h('div.row.small', face(catArt(p.avatar), '.tiny'), nameTag(p), h('span.soft', x.published ? day(x.published_at) : `Draft, saved ${ago(x.updated_at)}`));

async function all(root) {
  const rows = must(await (await db()).from('news').select(COLS).order('pinned', { ascending: false }).order('published_at', { ascending: false, nullsFirst: true }).limit(100));
  const out = rows.filter(x => x.published), drafts = rows.filter(x => !x.published), who = await people(rows.map(x => x.author)), [top, ...rest] = out;
  const blurb = (x, n) => { const t = plain(x.body); return t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, '')}...` : t; };
  fill(root, head('News', 'Updates, events and stories from TrickyStray.', canPost() && h('a.btn.go', { href: '#/news/write' }, 'Write a post')),
    h('div.stack.l',
      drafts.length > 0 && h('section', h('h2', 'Drafts'), h('div.list', drafts.map(x => h('a.item', { href: `#/news/write/${x.id}` }, h('b.grow', x.title), h('span.soft.small', `${who(x.author).username}, ${ago(x.updated_at)}`))))),
      top ? h('a.lead-post' + (top.cover ? '' : '.plain'), { href: `#/news/${top.id}` }, top.cover && h('img', { src: newsPicture(top.cover), alt: '' }), h('div.stack.s', top.pinned && h('span.tag.hot', { style: { 'justify-self': 'start' } }, 'Pinned'), h('h2', top.title), h('p', blurb(top, 260)), by(who(top.author), top))) : h('div.empty', face('assets/cats/inkwell.svg', '.huge'), h('h2', 'No news yet'), h('p', canPost() ? 'Write the first post.' : 'Check back soon.')),
      rest.length > 0 && h('div.posts', rest.map(x => h('a.post-card', { href: `#/news/${x.id}` }, x.cover && h('img', { src: newsPicture(x.cover), alt: '', loading: 'lazy' }), h('div.stack.s', h('h3', x.pinned && [h('span.tag.hot', 'Pinned'), ' '], x.title), h('p.soft', blurb(x, 130)), by(who(x.author), x)))))));
  const newest = out.reduce((a, x) => (x.published_at > a ? x.published_at : a), '');
  if (newest) markSeen(newest);
}
async function post(root, id) {
  const x = /^[0-9a-f-]{36}$/.test(id) ? must(await (await db()).from('news').select(COLS).eq('id', id).maybeSingle()) : null;
  if (!x) { fill(root, h('div.empty', h('h2', 'That post is gone'), h('a.btn', { href: '#/news' }, 'All news'))); return; }
  const who = await people([x.author]), mine = isStaff() || (canPost() && x.author === me.user?.id);
  document.title = `${x.title} | TrickyStray`;
  fill(root, h('article.post', h('a', { href: '#/news' }, 'All news'), h('h1', x.title), h('div.row.apart', by(who(x.author), x), mine && h('a.btn.s', { href: `#/news/write/${x.id}` }, 'Edit')), x.cover && h('img.cover', { src: newsPicture(x.cover), alt: '' }), h('div.prose', markdown(x.body))));
  if (x.published) markSeen(x.published_at);
}

async function upload(img, w, hgt) { // scaled down and redrawn, which also strips hidden photo data
  const k = Math.min(1, w / img.naturalWidth, hgt / img.naturalHeight), c = h('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const make = (t, q) => new Promise(done => c.toBlob(done, t, q));
  let blob = await make('image/webp', 0.84);
  if (blob?.type !== 'image/webp') blob = await make('image/jpeg', 0.84);
  if (!blob || blob.size > 1e6) throw new Error('That picture is too big. Try a smaller one.');
  const path = `${me.user.id}/${[...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  must(await (await db()).storage.from('news').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return path;
}
async function editor(root, id) {
  if (!canPost()) { fill(root, h('div.empty', h('h2', 'Only writers can post here'), h('a.btn', { href: '#/news' }, 'All news'))); return; }
  const c = await db(), old = id ? must(await c.from('news').select(COLS).eq('id', id).maybeSingle()) : null, d = old || { title: '', body: '', cover: null, pinned: false, published: false };
  const title = h('input', { type: 'text', maxLength: 100, value: d.title, placeholder: 'What is the news?' }), body = h('textarea', { rows: 18, maxLength: 20000 }, d.body), seen = h('div.prose'), cover = h('div.stack.s');
  const show = () => fill(seen, h('h1', title.value || 'Your title'), d.cover && h('img.cover', { src: newsPicture(d.cover), alt: '' }), markdown(body.value));
  const wrap = (a, b = a, hint = 'text') => { const [s, e] = [body.selectionStart, body.selectionEnd], t = body.value.slice(s, e) || hint; body.setRangeText(a + t + b, s, e, 'end'); body.focus(); show(); };
  const line = mark => { const s = body.value.lastIndexOf('\n', body.selectionStart - 1) + 1; body.setRangeText(mark, s, s, 'end'); body.focus(); show(); };
  const drawCover = () => fill(cover, d.cover && h('img.cover', { src: newsPicture(d.cover), alt: '' }), h('div.row', pickImage(async img => { d.cover = await upload(img, 1280, 720); drawCover(); show(); }, d.cover ? 'Change picture' : 'Add a picture', '.btn.s'), d.cover && h('button.btn.plain.s', { onclick: () => { d.cover = null; drawCover(); show(); } }, 'Remove')));
  const save = async published => {
    if (title.value.trim().length < 3) { toast('Give it a title.'); return; }
    if (published && !body.value.trim()) { toast('Write something first.'); return; }
    const row = { title: title.value.trim(), body: body.value.trim(), cover: d.cover, pinned: d.pinned, published };
    try {
      const saved = must(await (d.id ? c.from('news').update(row).eq('id', d.id) : c.from('news').insert(row)).select('id').single());
      d.id = saved.id;
      await latest(true);
      toast(published ? (d.published ? 'Updated' : 'Posted') : 'Draft saved');
      d.published = published;
      location.hash = published ? `#/news/${saved.id}` : `#/news/write/${saved.id}`;
    } catch (e) { toast(friendly(e)); }
  };
  drawCover(); show();
  title.oninput = body.oninput = show;
  const b = (t, run, label) => h('button.btn.s', { type: 'button', 'aria-label': label || t, onclick: run }, t);
  fill(root, head(old ? 'Edit post' : 'New post', 'Leave an empty line between paragraphs.', h('a.btn', { href: '#/news' }, 'Back')), h('div.split', h('section.stack', h('label.stack.s', h('b', 'Title'), title), h('div.stack.s', h('b', 'Picture at the top'), cover),
    h('div.stack.s', h('b', 'Post'), h('div.row', b(h('b', 'B'), () => wrap('**'), 'Bold'), b(h('i', 'I'), () => wrap('*'), 'Italic'), b('Heading', () => line('## ')), b('List', () => line('- ')), b('Quote', () => line('> ')), b('Link', () => wrap('[', '](https://)', 'link text')), pickImage(async img => { const p = await upload(img, 1280, 1280); body.setRangeText(`\n\n![](${p})\n\n`, body.selectionEnd, body.selectionEnd, 'end'); show(); }, 'Picture', '.btn.s')), body),
    isStaff() && h('label.field', h('span.field-label', 'Pin it to the top'), toggle(d.pinned, v => { d.pinned = v; })),
    h('div.row', h('button.btn.go', { onclick: () => save(true) }, d.published ? 'Save changes' : 'Publish'), h('button.btn', { onclick: () => save(false) }, d.published ? 'Take it down, keep as draft' : 'Save draft'), d.id && h('button.btn.plain', { onclick: async () => { if (!await ask('Delete this post?', 'There is no undo.', 'Delete')) return; const { error } = await c.from('news').delete().eq('id', d.id); if (error) { toast(friendly(error)); return; } await latest(true); toast('Deleted'); location.hash = '#/news'; } }, 'Delete'))),
  h('section.stack.s', h('b.soft', 'Preview'), h('div.panel.post', seen))));
}
