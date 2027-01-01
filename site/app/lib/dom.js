// h('button.big', { onclick }, 'Play') makes an element.
export function h(tag, props, ...kids) {
  if (props !== null && props !== undefined && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.append(k instanceof Node ? k : String(k));
  }
}
export function fill(el, ...kids) { el.replaceChildren(); add(el, kids); return el; }
export const $ = (sel, root = document) => root.querySelector(sel);

let toastTimer;
export function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

export function dialog(title, body, actions = []) {
  const box = h('dialog.dialog', { 'aria-label': title });
  const close = () => { box.close(); box.remove(); };
  box.append(
    h('h2', title), h('div.dialog-body', body),
    h('div.row.end', actions.map(([label, run, cls]) => h('button.btn' + (cls ? '.' + cls : ''), {
      onclick: async () => { if (await run?.() !== false) close(); }
    }, label)))
  );
  box.addEventListener('cancel', e => { e.preventDefault(); close(); });
  box.addEventListener('click', e => { if (e.target === box) close(); });
  document.body.append(box);
  box.showModal();
  return close;
}
export const ask = (title, text, yes, cls = 'danger') => new Promise(done => {
  dialog(title, h('p', text), [['Cancel', () => done(false)], [yes, () => done(true), cls]]);
});

// <label> with a control, used all over settings and forms
export const field = (label, control, note) => h('label.field', h('span.field-label', label, note && h('small', note)), control);
export const pick = (options, value, onchange) => h('select', { onchange: e => onchange(e.target.value) },
  options.map(([v, text]) => h('option', { value: String(v), selected: String(v) === String(value) }, text)));
export const toggle = (value, onchange) => h('input.switch', { type: 'checkbox', checked: !!value, onchange: e => onchange(e.target.checked) });
export const chips = (options, value, onpick) => {
  const row = h('div.chips');
  const draw = v => fill(row, options.map(([id, text]) => h('button.chip' + (id === v ? '.on' : ''), {
    type: 'button', 'aria-pressed': String(id === v), onclick: () => { draw(id); onpick(id); }
  }, text)));
  draw(value);
  return row;
};

export const ago = date => {
  const s = (Date.now() - new Date(date)) / 1000;
  if (s < 60) return 'just now';
  for (const [n, unit] of [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']]) {
    const k = Math.floor(s / n);
    if (k >= 1) return `${k} ${unit}${k > 1 ? 's' : ''} ago`;
  }
};
export const clock = ms => {
  const t = Math.max(0, ms);
  const s = Math.ceil(t / 1000);
  if (t < 10000) return (Math.max(0, t) / 1000).toFixed(1);
  const hrs = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, '0');
  return hrs ? `${hrs}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const sample = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export function seeded(text) { // same numbers for everyone on the same day
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x6D2B79F5 | 0; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; };
}
export function download(name, text, type = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const copy = async text => {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { dialog('Copy this', h('textarea', { rows: 6, readonly: true }, text), [['Done']]); }
};
const jsonCache = {};
export const loadJson = path => jsonCache[path] ??= fetch(path).then(r => {
  if (!r.ok) throw new Error(`Could not load ${path}`);
  return r.json();
}).catch(e => { delete jsonCache[path]; throw e; });
export function lineChart(values, { w = 320, h: height = 90, label = '' } = {}) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
  svg.setAttribute('class', 'chart');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label || `From ${values[0]} to ${values[values.length - 1]}`);
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => [values.length < 2 ? w / 2 : 4 + i * (w - 8) / (values.length - 1), height - 8 - (v - lo) / span * (height - 16)]);
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', pts.map(p => p.map(n => n.toFixed(1)).join()).join(' '));
  const dot = document.createElementNS(ns, 'circle');
  const [x, y] = pts[pts.length - 1];
  dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.setAttribute('r', 4);
  svg.append(line, dot);
  return svg;
}
