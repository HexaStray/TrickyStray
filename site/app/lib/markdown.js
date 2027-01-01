// A small, safe subset of Markdown for news posts. It builds elements, never raw HTML.
import { SUPABASE_URL } from '../config.js';
import { h } from './dom.js';

export const newsPicture = path => `${SUPABASE_URL}/storage/v1/object/public/news/${path}`;
const PICTURE = /^[0-9a-f-]{36}\/[0-9a-f]{16}\.(webp|jpg)$/;
const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\[(.+?)\]\((\S+?)\)/;

function inline(text) {
  const out = [];
  for (let m; (m = INLINE.exec(text)); text = text.slice(m.index + m[0].length)) {
    out.push(text.slice(0, m.index));
    if (m[1]) out.push(h('strong', inline(m[1])));
    else if (m[2]) out.push(h('em', inline(m[2])));
    else if (m[3]) out.push(h('code', m[3]));
    else if (m[5].startsWith('#/')) out.push(h('a', { href: m[5] }, m[4]));
    else if (/^https?:\/\//i.test(m[5])) out.push(h('a', { href: m[5], target: '_blank', rel: 'noopener nofollow' }, m[4]));
    else out.push(m[4]);
  }
  out.push(text);
  return out;
}
const lines = list => list.flatMap((l, i) => (i ? [h('br'), ...inline(l)] : inline(l)));
export function markdown(text) {
  return text.replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(block => {
    const rows = block.split('\n'), pic = /^!\[(.*?)\]\((\S+?)\)$/.exec(block), title = /^(#{1,3}) (.+)$/.exec(rows[0]);
    if (pic && PICTURE.test(pic[2])) return h('figure', h('img', { src: newsPicture(pic[2]), alt: pic[1], loading: 'lazy' }), pic[1] && h('figcaption', pic[1]));
    if (/^-{3,}$/.test(block)) return h('hr');
    if (title) return [h(title[1].length > 1 ? 'h3' : 'h2', inline(title[2])), rows.length > 1 && h('p', lines(rows.slice(1)))];
    if (rows.every(r => /^[-*] /.test(r))) return h('ul', rows.map(r => h('li', inline(r.slice(2)))));
    if (rows.every(r => /^\d+[.)] /.test(r))) return h('ol', rows.map(r => h('li', inline(r.replace(/^\d+[.)] /, '')))));
    if (rows.every(r => r.startsWith('>'))) return h('blockquote', lines(rows.map(r => r.replace(/^> ?/, ''))));
    return h('p', lines(rows));
  });
}
export const plain = text => text.replace(/!\[.*?\]\(.*?\)/g, '').replace(/\[(.+?)\]\(.*?\)/g, '$1').replace(/[*`#>]/g, '').replace(/^- /gm, '').replace(/\s+/g, ' ').trim();
