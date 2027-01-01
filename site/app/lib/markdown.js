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
// A heading or a list can start on any line, with no empty line before it
const KINDS = [['title', /^#{1,3} /], ['hr', /^-{3,}$/], ['ul', /^[-*] /], ['ol', /^\d+[.)] /], ['quote', /^>/], ['pic', /^!\[.*?\]\(\S+?\)$/]];
const kindOf = row => KINDS.find(([, re]) => re.test(row))?.[0] || 'p';
const MAKE = {
  title: ([row]) => h(row[1] === '#' ? 'h3' : 'h2', inline(row.replace(/^#+ /, ''))),
  hr: () => h('hr'),
  ul: rows => h('ul', rows.map(r => h('li', inline(r.slice(2))))),
  ol: rows => h('ol', rows.map(r => h('li', inline(r.replace(/^\d+[.)] /, ''))))),
  quote: rows => h('blockquote', lines(rows.map(r => r.replace(/^> ?/, '')))),
  pic([row]) {
    const [, alt, path] = /^!\[(.*?)\]\((\S+?)\)$/.exec(row);
    return PICTURE.test(path) ? h('figure', h('img', { src: newsPicture(path), alt, loading: 'lazy' }), alt && h('figcaption', alt)) : h('p', alt);
  },
  p: rows => h('p', lines(rows))
};
export function markdown(text) {
  const runs = [];
  let last = '';
  for (const row of text.replace(/\r/g, '').split('\n').map(r => r.trim())) {
    if (!row) { last = ''; continue; }
    const kind = kindOf(row);
    if (kind === last && !['title', 'hr', 'pic'].includes(kind)) runs.at(-1).rows.push(row);
    else runs.push({ kind, rows: [row] });
    last = kind;
  }
  return runs.map(({ kind, rows }) => MAKE[kind](rows));
}
export const plain = text => text.replace(/!\[.*?\]\(.*?\)/g, '').replace(/\[(.+?)\]\(.*?\)/g, '$1').replace(/[*`#>]/g, '').replace(/^- /gm, '').replace(/\s+/g, ' ').trim();
