import { settings } from './store.js';

let ctx;
function tone(freq, to, len, type, gain, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(gain * settings().volume / 100, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + len + 0.02);
}
const sounds = {
  move: ['soundMoves', () => tone(300, 140, 0.07, 'sine', 0.3)],
  capture: ['soundMoves', () => { tone(210, 70, 0.1, 'triangle', 0.4); tone(900, 300, 0.03, 'square', 0.04); }],
  check: ['soundMoves', () => { tone(420, 430, 0.07, 'triangle', 0.25); tone(560, 570, 0.1, 'triangle', 0.25, 0.07); }],
  premove: ['soundMoves', () => tone(500, 420, 0.04, 'sine', 0.14)],
  tick: ['soundClock', () => tone(1100, 900, 0.03, 'square', 0.06)],
  start: ['soundEnd', () => { tone(392, 392, 0.12, 'sine', 0.2); tone(523, 523, 0.16, 'sine', 0.2, 0.1); }],
  win: ['soundEnd', () => [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.22, i * 0.09))],
  lose: ['soundEnd', () => [392, 349, 294].forEach((f, i) => tone(f, f * 0.98, 0.2, 'triangle', 0.2, i * 0.12))],
  right: ['soundEnd', () => { tone(660, 660, 0.08, 'sine', 0.2); tone(880, 880, 0.14, 'sine', 0.2, 0.07); }],
  wrong: ['soundEnd', () => tone(200, 130, 0.2, 'triangle', 0.3)]
};
export function play(name) {
  const s = settings(), [flag, run] = sounds[name];
  if (!s.sound || !s[flag]) return;
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); run(); } catch { /* no audio here */ }
}
export function moveSound(m, check) {
  play(check ? 'check' : m.captured ? 'capture' : 'move');
  if (settings().haptics && matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(m.captured ? 18 : 8);
}
