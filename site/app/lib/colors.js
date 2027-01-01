// Small colour helpers, shared by boards, themes and tags. Colours are #rrggbb.
export const HEX = /^#[0-9a-f]{6}$/i;
export const PICTURE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const parts = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = parts(a), y = parts(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const lum = c => { const [r, g, b] = parts(c).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Push a colour towards black or white until it can be read on all of these
export function readable(color, on, need, to = lum(on[0]) > 0.2 ? '#000000' : '#ffffff') {
  for (let t = 0; t < 1; t += 0.05) { const c = mix(color, to, t); if (on.every(x => contrast(c, x) >= need)) return c; }
  return to;
}
