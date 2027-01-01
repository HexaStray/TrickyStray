// Site themes. The ready-made ones have their colours at the top of app.css.
// One you made is three colours (and maybe a picture); the rest is worked out here.
import { HEX, lum, mix, contrast, PICTURE, readable } from './colors.js';
import { store } from './store.js';

// id: name, light or dark
export const THEMES = {
  night: ['TrickyStray', 'dark'], midnight: ['Midnight', 'dark'], ocean: ['Deep sea', 'dark'], forest: ['Forest', 'dark'],
  ember: ['Ember', 'dark'], coffee: ['Coffee', 'dark'], graphite: ['Graphite', 'dark'], black: ['Pitch black', 'dark'], arcade: ['Arcade', 'dark'],
  day: ['Daylight', 'light'], rose: ['Rose', 'light'], mint: ['Mint', 'light'], sky: ['Sky', 'light'], sand: ['Sand', 'light'], chalk: ['Chalk', 'light'],
  contrast: ['High contrast', 'dark']
};
const myTheme = key => (String(key).startsWith('my:') ? store.get('workshop').themes.find(t => t.id === key.slice(3)) : null);

// Whatever somebody picks, text has to stay readable, so colours get nudged until it is
export function themeVars(t) {
  const ok = (c, or) => (HEX.test(c) ? c : or);
  let bg = ok(t.bg, '#241838');
  const light = lum(bg) > 0.3, end = light ? '#ffffff' : '#000000', far = light ? '#000000' : '#ffffff';
  while (contrast(bg, far) < 11) bg = mix(bg, end, 0.08); // middling greys go one way or the other
  const panel = mix(bg, '#ffffff', light ? 0.62 : 0.07), raise = light ? mix(bg, far, 0.09) : mix(bg, far, 0.15), all = [bg, panel, raise];
  const ink = mix(far, bg, 0.07), accent = readable(ok(t.accent, '#ffc857'), [bg, panel], 3.1, far);
  const vars = {
    '--bg': bg, '--panel': panel, '--raise': raise, '--line': mix(bg, far, light ? 0.24 : 0.27), '--ink': ink, '--soft': readable(mix(bg, far, 0.45), all, 4.7, far),
    '--amber': accent, '--on-amber': contrast(accent, '#ffffff') > contrast(accent, '#1a102b') ? '#ffffff' : '#1a102b', '--lav': readable(ok(t.link, accent), [bg, panel], 4.6, far),
    '--mint': readable(light ? '#11724a' : '#7fdcab', all, 4.6, far), '--rose': readable(light ? '#b3243f' : '#ff909f', all, 4.6, far), '--shade': light ? mix(bg, far, 0.07) : mix(bg, '#000000', 0.32)
  };
  const pic = PICTURE.test(t.pic) ? t.pic : null, cover = Math.round(Math.max(60, Math.min(96, +t.cover || 82)) * 2.55).toString(16).padStart(2, '0');
  vars['--wall'] = pic ? `linear-gradient(${bg}${cover}, ${bg}${cover}), url("${pic}")` : 'none';
  return { vars, tone: light ? 'light' : 'dark' };
}

const device = matchMedia('(prefers-color-scheme: light)');
let set = [];
export function applyTheme(pick) {
  const root = document.documentElement, own = myTheme(pick);
  for (const k of set) root.style.removeProperty(k);
  set = [];
  if (own) {
    const { vars, tone } = themeVars(own);
    Object.assign(root.dataset, { theme: 'custom', tone });
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    root.style.colorScheme = tone;
    set = [...Object.keys(vars), 'color-scheme'];
    return;
  }
  const id = pick === 'auto' ? (device.matches ? 'day' : 'night') : THEMES[pick] ? pick : 'night';
  Object.assign(root.dataset, { theme: id, tone: THEMES[id][1] });
}
export const onDevice = fn => device.addEventListener('change', fn);
