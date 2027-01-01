// Choosing a profile picture: pick one, build one, or upload one.
import { catArt, CHOICES, COLORS, CODE, drawPicture, NAMED, pack, READY, surprise, unpack } from './cats.js';
import { chips, dialog, fill, h, pick, toast } from './dom.js';
import { db, friendly, me, must } from './net.js';

const tile = (id, now, choose) => h('button.bot' + (id === now ? '.on' : ''), { type: 'button', 'aria-label': id[1] === '.' ? 'Picture' : id, 'aria-pressed': String(id === now), onclick: () => choose(id) }, h('img', { src: catArt(id), alt: '', loading: 'lazy' }));

// save(id) should store it and resolve to true when it worked
export function picturePicker(now, save) {
  const box = h('div.stack'), big = h('img.face.huge', { src: catArt(now), alt: 'Your picture' });
  let tab = CODE.test(now) ? 'build' : 'ready';
  const choose = async id => {
    const was = now;
    now = id; big.src = catArt(id); draw();
    if (!await save(id)) { now = was; big.src = catArt(was); draw(); return false; }
    tidy(id);
    return true;
  };
  const TABS = {
    ready: () => [[...[['Cats', NAMED]], ...READY].map(([name, list]) => h('section.stack.s', h('h4', name), h('div.bot-row', list.map(id => tile(id, now, choose)))))],
    build: () => builder(now, choose),
    upload: () => uploader(choose)
  };
  const body = h('div.stack');
  const draw = () => { const at = scrollY; fill(body, TABS[tab]()); scrollTo(0, at); };
  draw();
  fill(box, h('div.row', { style: { gap: '1.2rem' } }, big, chips([['ready', 'Ready-made'], ['build', 'Build your own'], ['upload', 'Upload']], tab, v => { tab = v; draw(); })), body);
  return box;
}

function builder(now, choose) {
  let s = CODE.test(now) ? unpack(now) : surprise();
  const art = h('div.builder-art'), controls = h('div.stack');
  const show = () => { art.innerHTML = drawPicture(s); }; // numbers and colours only, see unpack()
  const draw = () => {
    show();
    fill(controls,
      h('div.pair-grid', Object.entries(CHOICES).map(([k, [name, options]]) => h('label.stack.s', h('b', name), pick(options.map((o, i) => [i, o]), s[k], v => { s[k] = +v; show(); })))),
      h('div.hues', COLORS.map(([k, name]) => h('label', h('input', { type: 'color', value: `#${s[k]}`, oninput: e => { s[k] = e.target.value.slice(1).toLowerCase(); show(); } }), name))));
  };
  draw();
  return [h('div.builder', h('div.stack.s', art, h('button.btn', { type: 'button', onclick: () => { s = surprise(); draw(); } }, 'Surprise me'), h('button.btn.go', { type: 'button', onclick: async () => { if (await choose(pack(s))) toast('That is you now'); } }, 'Use this one')), controls)];
}

const TYPES = 'image/png,image/jpeg,image/webp,image/gif';
function readImage(file) {
  return new Promise((done, no) => {
    if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return no(new Error('Pick a PNG, JPG, WebP or GIF picture.'));
    if (file.size > 15e6) return no(new Error('That picture is over 15 MB. Pick a smaller one.'));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(img.src); done(img); };
    img.onerror = () => no(new Error('That picture could not be opened.'));
    img.src = URL.createObjectURL(file);
  });
}
export function pickImage(run, label = 'Choose a picture', cls = '.btn') {
  const file = h('input', { type: 'file', accept: TYPES, hidden: true, onchange: async () => {
    const f = file.files[0];
    file.value = '';
    if (f) try { await run(await readImage(f)); } catch (e) { toast(friendly(e)); }
  } });
  return h('span', file, h('button' + cls, { type: 'button', onclick: () => file.click() }, label));
}
function uploader(choose) {
  if (me.profile?.trust < 1) return [h('p', 'Uploads open up when you are a User. One or two online games gets you there.'), h('div', h('a.btn', { href: '#/trust' }, 'See your rank'))];
  if (!me.profile?.uploads) return [h('p.soft', 'A moderator turned off uploads for your account. You can still pick or build a picture.')];
  return [h('p', 'PNG, JPG, WebP or GIF. You can move and zoom it before it goes up.'), h('div', pickImage(img => crop(img, choose), 'Choose a picture', '.btn.go')), h('p.soft.small', 'Everyone can see your picture, so keep it friendly and do not use a photo that shows who you are or where you live. Anything nasty gets removed.')];
}
function crop(img, choose) {
  const SIZE = 256, c = h('canvas.crop', { width: SIZE, height: SIZE, 'aria-label': 'Drag to move the picture' }), x = c.getContext('2d'), fit = Math.max(SIZE / img.naturalWidth, SIZE / img.naturalHeight);
  let zoom = 1, cx = img.naturalWidth / 2, cy = img.naturalHeight / 2;
  const draw = () => {
    const k = fit * zoom, half = SIZE / 2 / k;
    cx = Math.min(img.naturalWidth - half, Math.max(half, cx)); cy = Math.min(img.naturalHeight - half, Math.max(half, cy));
    x.fillStyle = '#fff'; x.fillRect(0, 0, SIZE, SIZE);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, SIZE / 2 - cx * k, SIZE / 2 - cy * k, img.naturalWidth * k, img.naturalHeight * k);
  };
  let at = null;
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); at = [e.clientX, e.clientY]; e.preventDefault(); };
  c.onpointerup = c.onpointercancel = () => { at = null; };
  c.onpointermove = e => { if (!at) return; const k = fit * zoom * c.clientWidth / SIZE; cx -= (e.clientX - at[0]) / k; cy -= (e.clientY - at[1]) / k; at = [e.clientX, e.clientY]; draw(); };
  draw();
  dialog('Move and zoom', h('div.stack', { style: { 'justify-items': 'center' } }, c, h('input', { type: 'range', min: 1, max: 4, step: 0.01, value: '1', 'aria-label': 'Zoom', oninput: e => { zoom = +e.target.value; draw(); } })),
    [['Cancel'], ['Use this picture', async () => {
      try { if (await choose(await upload(c))) toast('Picture changed'); } catch (e) { toast(friendly(e)); return false; }
    }, 'go']]);
}
// Redrawing it on a canvas also strips anything hidden in the file, like where a photo was taken
async function upload(canvas) {
  const make = type => new Promise(done => canvas.toBlob(done, type, 0.86));
  let blob = await make('image/webp');
  if (blob?.type !== 'image/webp') blob = await make('image/jpeg');
  if (!blob) throw new Error('Your browser could not save that picture.');
  const file = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''), ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  await clean(me.user.id, me.profile.avatar);
  must(await (await db()).storage.from('avatars').upload(`${me.user.id}/${file}.${ext}`, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return `u.${me.user.id}.${file}.${ext}`;
}
// Delete somebody's picture files, except the one in use
export async function clean(who, keep = '') {
  const files = (await db()).storage.from('avatars'), list = must(await files.list(who)), old = list.filter(f => !keep.includes(f.name)).map(f => `${who}/${f.name}`);
  if (old.length) must(await files.remove(old));
}
const tidy = id => clean(me.user.id, id).catch(() => {}); // next time, then
