// Glicko-2, one game at a time. http://www.glicko.net/glicko/glicko2.pdf
const SCALE = 173.7178, TAU = 0.5;

export function rate(me, opp, score) {
  const mu = (me.r - 1500) / SCALE, phi = me.rd / SCALE;
  const muO = (opp.r - 1500) / SCALE, phiO = opp.rd / SCALE;
  const g = 1 / Math.sqrt(1 + 3 * phiO ** 2 / Math.PI ** 2);
  const e = 1 / (1 + Math.exp(-g * (mu - muO)));
  const v = 1 / (g * g * e * (1 - e));
  const delta = v * g * (score - e);
  const a = Math.log(me.vol ** 2);
  const f = x => {
    const ex = Math.exp(x), d = phi ** 2 + v + ex;
    return ex * (delta ** 2 - d) / (2 * d * d) - (x - a) / TAU ** 2;
  };
  let A = a, B;
  if (delta ** 2 > phi ** 2 + v) B = Math.log(delta ** 2 - phi ** 2 - v);
  else { let k = 1; while (f(a - k * TAU) < 0) k++; B = a - k * TAU; }
  let fA = f(A), fB = f(B);
  for (let i = 0; i < 60 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + (A - B) * fA / (fB - fA), fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiS = Math.sqrt(phi ** 2 + vol ** 2);
  const phiN = 1 / Math.sqrt(1 / phiS ** 2 + 1 / v);
  const muN = mu + phiN ** 2 * g * (score - e);
  return { r: Math.round((muN * SCALE + 1500) * 10) / 10, rd: Math.max(45, Math.min(350, Math.round(phiN * SCALE * 10) / 10)), vol };
}
