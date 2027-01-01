// Draws profile pictures. One picture is seven colours and ten choices, packed
// into a short code like c.8fd3c0.8c8a99.55526a.dcdae3.e8a6b4.ffd45e.e2543f.0010000100
import { SUPABASE_URL } from '../config.js';

export const COLORS = [['bg', 'Background'], ['fur', 'Fur'], ['mark', 'Markings'], ['belly', 'Muzzle'], ['skin', 'Ears and nose'], ['eye', 'Eyes'], ['extra', 'Hat and clothes']];
export const CHOICES = {
  animal: ['Animal', ['Cat', 'Fox', 'Dog', 'Bear', 'Rabbit', 'Mouse', 'Panda', 'Raccoon']],
  coat: ['Coat', ['Sleek', 'Fluffy']],
  marks: ['Markings', ['None', 'Stripes', 'Tiger', 'One patch', 'Two patches', 'Mask', 'Blaze', 'Spots', 'Forehead star']],
  eyes: ['Eyes', ['Slits', 'Round', 'Sleepy', 'Happy', 'Wink', 'Cross', 'Sparkly']],
  mouth: ['Mouth', ['Smile', 'Flat', 'Smirk', 'Open', 'Fang', 'Tongue out']],
  hat: ['Hat', ['None', 'Crown', 'Beanie', 'Bow', 'Party hat', 'Wizard hat', 'Top hat', 'Flower', 'Headphones', 'Halo', 'Horns', 'Cap']],
  face: ['On the face', ['Nothing', 'Glasses', 'Shades', 'Eye patch', 'Monocle', 'Scar', 'Blush']],
  neck: ['Around the neck', ['Nothing', 'Bandana', 'Collar and bell', 'Bow tie', 'Scarf', 'Pearls', 'Medal']],
  scene: ['Backdrop', ['Plain', 'Sunburst', 'Dots', 'Stripes', 'Chessboard', 'Glow']],
  whiskers: ['Whiskers', ['Yes', 'No']]
};
const KEYS = Object.keys(CHOICES), HUES = COLORS.map(c => c[0]);
export const CODE = /^c(\.[0-9a-f]{6}){7}\.[0-9a-z]{10}$/;
export const pack = s => `c.${HUES.map(k => s[k]).join('.')}.${KEYS.map(k => s[k].toString(36)).join('')}`;
export function unpack(code) {
  const p = code.split('.'), s = {};
  HUES.forEach((k, i) => { s[k] = p[i + 1]; });
  KEYS.forEach((k, i) => { s[k] = Math.min(parseInt(p[8][i], 36), CHOICES[k][1].length - 1); });
  return s;
}

const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const light = h => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
const both = f => f(1) + f(-1); // same shape on the left and mirrored on the right
const side = (k, s) => (k > 0 ? s : `<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`);

function ears(s, fur, skin, mark) {
  const tri = (o, i) => both(k => side(k, `<path d="${o}" fill="${fur}"/><path d="${i}" fill="${skin}"/>`));
  return [
    () => tri('M26 52 L22 14 Q40 20 50 34Z', 'M29 42 L27 22 Q37 26 43 35Z'),
    () => tri('M20 56 L12 6 Q38 16 52 36Z', 'M25 44 L19 17 Q34 23 43 35Z'),
    () => '',
    () => both(k => side(k, `<circle cx="31" cy="34" r="14" fill="${fur}"/><circle cx="32" cy="36" r="7.5" fill="${skin}"/>`)),
    () => both(k => side(k, `<g transform="rotate(-9 42 30)"><ellipse cx="42" cy="22" rx="10" ry="27" fill="${fur}"/><ellipse cx="42" cy="24" rx="5" ry="20" fill="${skin}"/></g>`)),
    () => both(k => side(k, `<circle cx="25" cy="36" r="20" fill="${fur}"/><circle cx="26" cy="38" r="12.5" fill="${skin}"/>`)),
    () => both(k => side(k, `<circle cx="29" cy="34" r="14" fill="${mark}"/>`)),
    () => tri('M25 50 Q16 18 30 18 Q44 20 50 34Z', 'M29 42 Q24 25 31 25 Q38 27 42 35Z')
  ][s.animal]();
}
function marks(s, mark) {
  const line = (d, w) => `<path d="${d}" stroke="${mark}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const extra = s.animal === 6 ? both(k => side(k, `<ellipse cx="40" cy="63" rx="15" ry="17" fill="${mark}" transform="rotate(18 40 63)"/>`))
    : s.animal === 7 ? `<path d="M20 66 Q24 48 46 52 Q60 58 74 52 Q96 48 100 66 Q98 80 78 78 Q66 76 60 68 Q54 76 42 78 Q22 80 20 66Z" fill="${mark}"/>` : '';
  return extra + [
    () => '',
    () => line('M60 29 L60 44 M50 30 L52 42 M70 30 L68 42 M19 66 L30 68 M21 76 L31 75 M101 66 L90 68 M99 76 L89 75', 4.5),
    () => line('M60 29 L60 47 M48 30 L52 45 M72 30 L68 45 M19 62 L33 66 M22 78 L34 77 M101 62 L87 66 M98 78 L86 77 M36 36 L42 46 M84 36 L78 46', 6),
    () => `<path d="M66 28 C90 30 103 46 102 68 Q84 66 78 52 Q70 44 66 28Z" fill="${mark}"/>`,
    () => `<path d="M18 62 C18 42 34 29 58 28 Q54 50 36 58 Q26 64 18 62Z" fill="${mark}"/><path d="M68 29 C88 32 102 46 102 66 Q86 64 79 52 Q72 44 68 29Z" fill="${mark}"/>`,
    () => `<path d="M60 44 C78 44 88 62 86 82 Q74 96 60 96 Q46 96 34 82 C32 62 42 44 60 44Z" fill="${mark}"/>`,
    () => `<path d="M60 30 Q52 60 46 74 L74 74 Q68 60 60 30Z" fill="${mark}"/>`,
    () => `<g fill="${mark}"><circle cx="50" cy="38" r="4.5"/><circle cx="69" cy="35" r="3.5"/><circle cx="62" cy="46" r="3"/><circle cx="28" cy="76" r="4"/><circle cx="33" cy="86" r="3"/><circle cx="92" cy="74" r="4"/><circle cx="88" cy="86" r="3"/></g>`,
    () => `<path d="M60 33 l3 6.2 6.8 .9 -5 4.7 1.3 6.8 -6.1 -3.4 -6.1 3.4 1.3 -6.8 -5 -4.7 6.8 -.9Z" fill="${mark}"/>`
  ][s.marks]();
}
function eye(x, s, eyeC, fur, line) {
  const k = s.eyes, ball = `<circle cx="${x}" cy="62" r="10.5" fill="${eyeC}"/>`, shine = `<circle cx="${x + 3}" cy="58" r="2" fill="#fff"/>`, slit = `<ellipse cx="${x}" cy="62" rx="2.8" ry="8" fill="#1a1024"/>`, big = `<circle cx="${x}" cy="62" r="6.5" fill="#1a1024"/>`;
  const shut = `<path d="M${x - 9} 64 Q${x} 54 ${x + 9} 64" fill="none" stroke="${line}" stroke-width="3.4" stroke-linecap="round"/>`;
  if (k === 3 || (k === 4 && x > 60)) return shut;
  const lid = (a, b) => `<path d="M${x - 12} ${a} L${x + 12} ${b} L${x + 12} 49 L${x - 12} 49Z" fill="${fur}"/><path d="M${x - 11} ${a} L${x + 11} ${b}" stroke="${line}" stroke-width="2.6" stroke-linecap="round"/>`;
  if (k === 2) return ball + slit + shine + lid(60, 60);
  if (k === 5) return ball + slit + shine + (x < 60 ? lid(53, 61) : lid(61, 53));
  if (k === 6) return ball + `<circle cx="${x}" cy="62" r="8" fill="#1a1024"/><circle cx="${x + 3}" cy="58" r="3.2" fill="#fff"/><circle cx="${x - 3}" cy="66" r="1.7" fill="#fff"/>`;
  return ball + (k === 1 || k === 4 ? big : slit) + shine;
}
function hat(s, c, shade, tint) {
  return [
    () => '',
    () => `<path d="M38 34 L34 8 L48 20 L60 4 L72 20 L86 8 L82 34 Q60 27 38 34Z" fill="${c}" stroke="${shade}" stroke-width="2" stroke-linejoin="round"/><circle cx="60" cy="24" r="3.5" fill="${tint}"/><circle cx="47" cy="27" r="2.3" fill="${tint}"/><circle cx="73" cy="27" r="2.3" fill="${tint}"/>`,
    () => `<path d="M28 42 C28 16 44 8 60 8 C76 8 92 16 92 42 Q60 30 28 42Z" fill="${c}"/><path d="M25 44 Q60 28 95 44 L93 35 Q60 20 27 35Z" fill="${shade}"/><circle cx="60" cy="8" r="6.5" fill="${tint}"/>`,
    () => `<g transform="translate(82 28) rotate(22)"><path d="M0 0 L-16 -10 Q-20 0 -16 10Z M0 0 L16 -10 Q20 0 16 10Z" fill="${c}"/><circle r="5" fill="${shade}"/></g>`,
    () => `<path d="M60 -2 L80 34 Q60 26 40 34Z" fill="${c}"/><path d="M52 14 L70 18 M46 24 L75 28" stroke="${tint}" stroke-width="3.5"/><circle cx="60" cy="2" r="5" fill="${tint}"/>`,
    () => `<path d="M66 -4 Q58 8 86 36 Q60 26 34 36 Q46 6 66 -4Z" fill="${c}"/><path d="M20 40 Q60 20 100 40 Q60 32 20 40Z" fill="${shade}"/><path d="M58 12 l1.7 3.4 3.8 .5 -2.8 2.6 .7 3.8 -3.4 -1.9 -3.4 1.9 .7 -3.8 -2.8 -2.6 3.8 -.5Z" fill="${tint}"/>`,
    () => `<path d="M42 32 L40 2 L80 2 L78 32 Q60 26 42 32Z" fill="${c}"/><path d="M41 22 Q60 17 79 22 L78 32 Q60 26 42 32Z" fill="${tint}"/><path d="M28 37 Q60 22 92 37 Q60 31 28 37Z" fill="${c}" stroke="${shade}" stroke-width="1.5"/>`,
    () => `<g transform="translate(84 32)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-7" rx="5" ry="6.5" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="${tint}"/></g>`,
    () => `<path d="M17 62 C14 20 40 12 60 12 C80 12 106 20 103 62" fill="none" stroke="${shade}" stroke-width="5"/><rect x="9" y="50" width="14" height="24" rx="6" fill="${c}"/><rect x="97" y="50" width="14" height="24" rx="6" fill="${c}"/>`,
    () => `<ellipse cx="60" cy="13" rx="24" ry="6.5" fill="none" stroke="${c}" stroke-width="5"/>`,
    () => `<path d="M38 34 Q24 26 28 6 Q36 20 50 29Z M82 34 Q96 26 92 6 Q84 20 70 29Z" fill="${c}" stroke="${shade}" stroke-width="1.5"/>`,
    () => `<path d="M30 40 C30 16 46 10 60 10 C74 10 90 16 90 40 Q60 30 30 40Z" fill="${c}"/><path d="M30 40 Q14 42 8 50 Q34 46 60 38 Q40 34 30 40Z" fill="${shade}"/><circle cx="60" cy="11" r="3" fill="${shade}"/>`
  ][s.hat]();
}
function gear(s, line, c, shade) {
  return [
    () => '',
    () => `<g fill="none" stroke="${line}" stroke-width="3"><circle cx="42" cy="62" r="14"/><circle cx="78" cy="62" r="14"/><path d="M56 61 Q60 58 64 61"/></g>`,
    () => `<path d="M26 54 L57 54 Q57 74 42 74 Q28 74 26 54Z M63 54 L94 54 Q92 74 78 74 Q63 74 63 54Z" fill="#15101f"/><path d="M24 54 L96 54" stroke="#15101f" stroke-width="4"/><path d="M33 58 L40 58 M70 58 L77 58" stroke="#fff" stroke-width="2.5" opacity=".55" stroke-linecap="round"/>`,
    () => `<path d="M20 50 L102 42" stroke="#15101f" stroke-width="4"/><path d="M64 50 L94 48 Q96 74 79 76 Q64 74 64 50Z" fill="#15101f"/>`,
    () => `<circle cx="78" cy="62" r="14" fill="none" stroke="#e0b04a" stroke-width="3"/><path d="M90 70 Q96 90 88 104" stroke="#e0b04a" stroke-width="1.6" fill="none"/>`,
    () => `<path d="M88 44 L70 82 M80 50 l8 4 M76 60 l8 4 M72 70 l8 4" stroke="${shade}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
    () => '<ellipse cx="28" cy="76" rx="7" ry="4.5" fill="#ff7a8f" opacity=".6"/><ellipse cx="92" cy="76" rx="7" ry="4.5" fill="#ff7a8f" opacity=".6"/>'
  ][s.face]();
}
function neck(s, c, shade, tint) {
  return [
    () => '',
    () => `<path d="M28 99 Q60 111 92 99 L60 120Z" fill="${c}"/><circle cx="50" cy="107" r="1.7" fill="${tint}"/><circle cx="60" cy="112" r="1.7" fill="${tint}"/><circle cx="70" cy="107" r="1.7" fill="${tint}"/>`,
    () => `<path d="M32 101 Q60 113 88 101" stroke="${c}" stroke-width="6.5" fill="none"/><circle cx="60" cy="111" r="6" fill="#ffd45e" stroke="#a87813" stroke-width="1.2"/><path d="M57 112 h6" stroke="#a87813" stroke-width="1.5"/>`,
    () => `<path d="M38 99 L58 106 L38 115Z M82 99 L62 106 L82 115Z" fill="${c}"/><circle cx="60" cy="106.5" r="5" fill="${shade}"/>`,
    () => `<path d="M26 102 Q60 118 94 102 L92 93 Q60 108 28 93Z" fill="${c}"/><path d="M70 104 L84 101 L88 122 L72 122Z" fill="${shade}"/>`,
    () => `<path d="M34 101 Q60 114 86 101" stroke="${c}" stroke-width="6" fill="none" stroke-dasharray=".1 7.2" stroke-linecap="round"/>`,
    () => `<path d="M40 99 L60 112 L80 99" stroke="${c}" stroke-width="5" fill="none"/><circle cx="60" cy="112" r="7.5" fill="#ffd45e" stroke="#a87813" stroke-width="1.5"/>`
  ][s.neck]();
}
function scene(s, bg) {
  const c = light(bg) > 0.45 ? `#${mix(bg, 'ffffff', 0.38)}` : `#${mix(bg, 'ffffff', 0.13)}`;
  return [
    () => '',
    () => Array.from({ length: 8 }, (_, i) => `<path d="M60 64 L46 -60 L74 -60Z" fill="${c}" transform="rotate(${i * 45} 60 64)"/>`).join(''),
    () => `<g fill="${c}">${Array.from({ length: 25 }, (_, i) => `<circle cx="${(i % 5) * 28 + (Math.floor(i / 5) % 2 ? 18 : 4)}" cy="${Math.floor(i / 5) * 26 + 8}" r="5"/>`).join('')}</g>`,
    () => `<path d="M-10 30 L30 -10 M-10 70 L70 -10 M-10 110 L110 -10 M20 130 L130 20 M60 130 L130 60 M100 130 L130 100" stroke="${c}" stroke-width="12"/>`,
    () => `<g fill="${c}">${Array.from({ length: 16 }, (_, i) => ((i + Math.floor(i / 4)) % 2 ? `<path d="M${(i % 4) * 30} ${Math.floor(i / 4) * 30}h30v30h-30z"/>` : '')).join('')}</g>`,
    () => `<circle cx="60" cy="60" r="54" fill="${c}" opacity=".7"/><circle cx="60" cy="60" r="44" fill="${c}"/>`
  ][s.scene]();
}

export function drawPicture(s) {
  const C = Object.fromEntries(HUES.map(k => [k, `#${s[k]}`])), dark = light(s.fur) < 0.22;
  const line = `#${dark ? mix(s.fur, 'ffffff', 0.5) : mix(s.fur, '150c20', 0.72)}`, shade = `#${mix(s.extra, '150c20', 0.38)}`, tint = `#${light(s.extra) > 0.8 ? mix(s.extra, '7a4bd0', 0.6) : mix(s.extra, 'ffffff', 0.72)}`;
  const head = s.coat ? 'M60 26 C90 26 104 46 103 62 L112 72 L102 76 L108 88 L96 89 L97 100 L84 97 Q72 104 60 104 Q48 104 36 97 L23 100 L24 89 L12 88 L18 76 L8 72 L17 62 C16 46 30 26 60 26Z'
    : s.animal === 1 ? 'M60 28 C88 28 104 46 104 62 C100 82 78 92 60 102 C42 92 20 82 16 62 C16 46 32 28 60 28Z'
      : 'M60 28 C88 28 102 46 102 66 C102 88 84 100 60 100 C36 100 18 88 18 66 C18 46 32 28 60 28Z';
  const mouth = ['M60 79 Q56 87 49 84 M60 79 Q64 87 71 84', 'M60 79 L60 84 M53 85 L67 85', 'M60 79 Q58 86 51 84 M60 79 Q66 88 75 81', 'M60 79 L60 82', 'M60 79 Q56 87 49 84 M60 79 Q64 87 71 84', 'M60 79 Q56 87 49 84 M60 79 Q64 87 71 84'][s.mouth];
  const open = s.mouth === 3 ? '<path d="M50 82 Q60 80 70 82 Q69 95 60 95 Q51 95 50 82Z" fill="#5a1630"/><path d="M54 91 Q60 86 66 91 Q63 95 60 95 Q57 95 54 91Z" fill="#ff8fa3"/>'
    : s.mouth === 4 ? '<path d="M49 84 L55 83.5 L52.5 92Z M65 83.5 L71 84 L67.5 92Z" fill="#fff"/>' : s.mouth === 5 ? '<path d="M56 85 Q60 83.5 64 85 L64 91 Q60 96 56 91Z" fill="#ff7f97"/>' : '';
  const snout = s.animal === 1 ? `<path d="M17 68 Q38 66 50 78 L60 101 L70 78 Q82 66 103 68 C98 84 78 93 60 102 C42 93 22 84 17 68Z" fill="${C.belly}"/>`
    : [2, 3, 6].includes(s.animal) ? `<ellipse cx="60" cy="81" rx="21" ry="14" fill="${C.belly}"/>` : `<ellipse cx="50" cy="80" rx="13" ry="10" fill="${C.belly}"/><ellipse cx="70" cy="80" rx="13" ry="10" fill="${C.belly}"/>`;
  const nose = [1, 2, 3, 6].includes(s.animal) ? `<path d="M52 72 Q60 68 68 72 Q67 79 60 80 Q53 79 52 72Z" fill="#${mix(s.skin, '150c20', s.animal === 1 || s.animal === 2 ? 0.75 : 0.6)}"/>` : `<path d="M55 73 L65 73 L60 79Z" fill="${C.skin}"/>`;
  const floppy = s.animal === 2 ? both(k => side(k, `<path d="M40 32 C18 26 6 42 8 70 C9 84 23 84 27 72 C30 60 34 50 46 41Z" fill="${C.mark}"/>`)) : '';
  const buck = s.animal === 4 && s.mouth !== 3 ? '<path d="M55.5 84.5 h4.2 v6.5 h-4.200z M60.3 84.5 h4.2 v6.5 h-4.200z" fill="#fff" stroke="#c9bfd6" stroke-width=".6"/>' : '';
  const whisk = s.whiskers || [2, 3, 6].includes(s.animal) ? '' : `<path d="M34 78 L10 74 M34 83 L12 88 M86 78 L110 74 M86 83 L108 88" stroke="${line}" stroke-width="1.5" opacity=".55" stroke-linecap="round"/>`;
  const onDark = s.animal === 6 || s.animal === 7 || s.marks === 5 ? `#${light(s.mark) < 0.35 ? mix(s.mark, 'ffffff', 0.75) : mix(s.mark, '150c20', 0.7)}` : line;
  const backBow = s.hat === 8 ? '' : hat(s, C.extra, shade, tint);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${C.bg}"/>${scene(s, s.bg)}<path d="M24 124 C24 98 40 90 60 90 C80 90 96 98 96 124Z" fill="${C.fur}"/>${ears(s, C.fur, C.skin, C.mark)}<path d="${head}" fill="${C.fur}"/>${marks(s, C.mark)}${snout}${floppy}${eye(42, s, C.eye, C.fur, onDark)}${eye(78, s, C.eye, C.fur, onDark)}${nose}<path d="${mouth}" fill="none" stroke="${light(s.belly) < 0.3 ? `#${mix(s.belly, 'ffffff', 0.55)}` : line}" stroke-width="2.4" stroke-linecap="round"/>${open}${buck}${whisk}${gear(s, line, C.extra, shade)}${neck(s, C.extra, shade, tint)}${s.hat === 8 ? hat(s, C.extra, shade, tint) : backBow}</svg>`;
}

const drawn = new Map();
// Where to find any profile picture: a file, a drawing or an upload
export function catArt(id) {
  if (!id) return 'assets/cats/ghost.svg';
  if (id[1] !== '.') return `assets/cats/${id}.svg`;
  if (id[0] === 'u') { const [, who, file, ext] = id.split('.'); return `${SUPABASE_URL}/storage/v1/object/public/avatars/${who}/${file}.${ext}`; }
  if (!CODE.test(id)) return 'assets/cats/ghost.svg';
  if (!drawn.has(id)) drawn.set(id, `data:image/svg+xml,${encodeURIComponent(drawPicture(unpack(id)))}`);
  return drawn.get(id);
}

export const NAMED = ['pepper', 'biscuit', 'inkwell', 'bosun', 'juno', 'vesper', 'soot', 'duchess', 'pip', 'mochi', 'tofu', 'clover', 'gus', 'marbles', 'fig', 'sable', 'onyx', 'tigerlily', 'baron', 'ghost'];
const p = (colors, o = {}) => { const c = colors.split(' '); return pack({ ...Object.fromEntries(HUES.map((k, i) => [k, c[i]])), ...Object.fromEntries(KEYS.map(k => [k, o[k] || 0])) }); };
// colours: background, fur, markings, muzzle, ears, eyes, hat
export const READY = [
  ['More cats', [
    p('ffd1a8 2f2b3a 4a4459 4a4459 c98a9a ffd45e d6402f', { hat: 1, eyes: 5, mouth: 2 }), p('bfe3ff f2f2f6 b9bccb ffffff ffb3c0 4aa3e0 3c7bd9', { coat: 1, hat: 2, eyes: 1 }),
    p('d9c8ff e8a14a b96a18 fff0da ffc0a8 58b368 7a4bd0', { marks: 1, hat: 5, scene: 2 }), p('20344f 8fa0b8 62728c d5deea e3a5b2 9ee6ff ffd45e', { marks: 2, hat: 9, scene: 5 }),
    p('ffc2cf fbf3e8 3a3038 ffffff f0a8a0 62a83f e5607f', { marks: 4, eyes: 3, hat: 7, face: 6 }), p('c8f0d4 7a5a48 4b3327 c9a98f d98f9b f5c04a 1f8f63', { marks: 1, neck: 1, eyes: 1, scene: 3 }),
    p('2b1d45 1c1826 3a3150 2c2540 9b6b8c b6ff6b a684f5', { eyes: 5, mouth: 4, hat: 10, scene: 5 }), p('ffe38a ffffff e78b35 fff6ea ffb7a8 6fb7f2 2f8f83', { marks: 3, hat: 11, mouth: 5, eyes: 1 }),
    p('f7a58a 5b4a63 3d2f45 9a86a3 e3a0b4 ffe27a 2b2b35', { hat: 6, face: 4, mouth: 1, eyes: 2 }), p('a8e6e0 d9b48a 8f6237 f7e8d4 eaa090 2f9e8f 22343f', { marks: 2, face: 2, mouth: 2 }),
    p('e9d5c0 f3ead9 5d4031 5d4031 c99090 58b7e8 b3243f', { marks: 5, neck: 5, eyes: 2 }), p('9fb4ff 3d3a4a ffffff ffffff d98f9b ffb13d ffffff', { marks: 6, neck: 3, scene: 4 })]],
  ['Foxes', [
    p('bfe6d0 e0702b ffffff fff3e6 5a2a18 3a2412 2f6fb0', { animal: 1, eyes: 1 }), p('33285a f4f5fa c7cbe0 ffffff 8f94b0 6fd0ff a684f5', { animal: 1, hat: 9, eyes: 6, scene: 5 }),
    p('ffd98a 9a3f22 f0b27a ffe7cf 3d160c ffcf5a 1f6f4b', { animal: 1, neck: 4, mouth: 2 }), p('f6b0c4 4a4654 2f2b3a d6d2de 241f2c ffb13d d6402f', { animal: 1, neck: 1, eyes: 5, mouth: 4 })]],
  ['Dogs', [
    p('b9dcff e6b566 b57a2e fff3da 6b4423 5a3a1c d6402f', { animal: 2, eyes: 1, neck: 1, mouth: 5 }), p('ffe08f ffffff 2f2b33 ffffff 3a2a2a 4a3324 2f96e0', { animal: 2, marks: 3, eyes: 1, neck: 2 }),
    p('cbb8f0 8a5a3c 5b3722 d9b28f 3a2016 ffcf7a ffc857', { animal: 2, eyes: 2, hat: 1 }), p('ffc9b0 c9ccd6 6a6f80 f4f5f9 3c3f4b 7cc4ff 1f8f63', { animal: 2, coat: 1, hat: 2, eyes: 6 })]],
  ['Bears and pandas', [
    p('c9ecb9 9a6236 6f4220 e3bd92 c98d70 2e1a0e e5607f', { animal: 3, eyes: 1, neck: 3 }), p('a9d8f5 f6f9fd cfdbe8 ffffff a7b4c6 2b3a4c d6402f', { animal: 3, eyes: 1, neck: 4 }),
    p('ffd6dd ffffff 26222e ffffff 5a5466 ffffff 57a957', { animal: 6, eyes: 1 }), p('a7e0c0 fbfaf5 2f2a38 ffffff 5a5466 ffe27a 7a4bd0', { animal: 6, eyes: 1, hat: 8, mouth: 3 })]],
  ['Rabbits and mice', [
    p('ffe2ee f7f0f4 d9c4d0 ffffff ffb0c4 c2375c a684f5', { animal: 4, eyes: 1, face: 6, neck: 3 }), p('cfe7a8 b08a63 7c5b3c eedcc6 f0b3a6 3a2412 e78b35', { animal: 4, eyes: 1, marks: 6 }),
    p('3a2c57 5e5870 3d384c a59fb8 d79ab0 ffe27a ffc857', { animal: 4, eyes: 2, hat: 6, face: 4 }), p('ffe9a8 a9adba 7b7f8f e6e8ef ffb3c0 2a2433 2f96e0', { animal: 5, eyes: 1, hat: 4 }),
    p('c4d6f9 f5f1ea d8cfc4 ffffff ffa8b8 b3243f 1f8f63', { animal: 5, eyes: 1, neck: 4 }), p('f0c9a0 6e4f3a 4a3324 c9a98f e7a294 ffd45e d6402f', { animal: 5, eyes: 5, mouth: 4, neck: 1 })]],
  ['Raccoons', [
    p('ffcf7a 8f93a3 2c2a38 e9ebf2 5c5a6b ffe27a 2f8f83', { animal: 7, eyes: 1, mouth: 2 }), p('bfe0d2 7d7488 2a2433 e2dce9 4b4357 9ee6ff d6402f', { animal: 7, neck: 1, hat: 11, coat: 1 }),
    p('40305f b9b2c9 3a3150 f2eef8 6a5f80 b6ff6b ffc857', { animal: 7, hat: 1, eyes: 5, scene: 1 })]]
];
const any = a => a[Math.floor(Math.random() * a.length)], maybe = (n, k) => (Math.random() < k ? 1 + Math.floor(Math.random() * (n - 1)) : 0);
export function surprise() {
  const n = k => CHOICES[k][1].length;
  return { bg: any(['8fd3c0', 'ffe2a3', 'd7b8f5', '9ccdf0', 'f7b9c8', 'c6e6c9', '33285a', '20344f', 'ffb89a', 'b9c8ef']), fur: any(['8c8a99', 'ee9a3f', 'f4ead9', '2b2b35', 'fbf3e8', '7b4a63', 'a9abb8', '9a6236', '5b6f8f', 'd9b48a']), mark: any(['55526a', 'c56f1c', '5d4031', '1c1826', 'ffffff', 'e78b35', 'd0d4e0']),
    belly: any(['ffffff', 'dcdae3', 'fff0da', 'f4f5f9']), skin: any(['e8a6b4', 'ffc4b0', 'd98f9b', 'a7b4c6']), eye: any(['ffd45e', '6bbf6b', '5b9bd5', '7fe3c1', 'f0913a', 'b794f6']), extra: any(['e2543f', '3c7bd9', '1f8f63', '7a4bd0', 'ffc857', 'e5607f', '2b2b35']),
    animal: Math.floor(Math.random() * n('animal')), coat: maybe(2, 0.25), marks: maybe(n('marks'), 0.6), eyes: Math.floor(Math.random() * n('eyes')), mouth: Math.floor(Math.random() * n('mouth')), hat: maybe(n('hat'), 0.6), face: maybe(n('face'), 0.35), neck: maybe(n('neck'), 0.5), scene: maybe(n('scene'), 0.6), whiskers: 0 };
}
