// Outline of each gem cut: angle -> [x, y] within a circle of radius 1, y pointing down.
const superellipse = (a, b, n) => (t) => {
  const c = Math.cos(t), s = Math.sin(t);
  const r = (Math.abs(c / a) ** n + Math.abs(s / b) ** n) ** (-1 / n);
  return [r * c, r * s];
};
export const OUTLINES = {
  round: superellipse(0.96, 0.96, 2),
  oval: superellipse(0.78, 1, 2),
  cushion: superellipse(0.92, 0.92, 3),
  princess: superellipse(0.86, 0.86, 9),
  cabochon: superellipse(0.82, 1, 2),
  marquise: (t) => { const s = Math.sin(t); return [Math.cos(t) * 0.55 * (1 - 0.35 * s * s), s]; },
  pear: (t) => { const s = Math.sin(t); return [Math.cos(t) * (s < 0 ? 0.72 * (1 + 0.62 * s) : 0.72), s < 0 ? s : s * 0.8]; },
  heart: (t) => { const u = t + Math.PI / 2, s = Math.sin(u); return [-0.95 * s ** 3, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 17 - 0.06]; },
};
const OCT = [[-0.46, -1], [0.46, -1], [0.76, -0.7], [0.76, 0.7], [0.46, 1], [-0.46, 1], [-0.76, 0.7], [-0.76, -0.7]];
export const outlinePoints = (cut, n = 96) =>
  cut === 'emerald' ? OCT : Array.from({ length: n }, (_, i) => (OUTLINES[cut] ?? OUTLINES.round)((i / n) * Math.PI * 2 - Math.PI / 2));

// What a product looks like in 3D, and a name for its pre-rendered picture
export function lookOf(p) {
  const m = p.metal || '';
  return {
    kind: p.type === 'gem' ? 'gem' : p.category || 'rings',
    cut: p.cut || 'round',
    color: (p.stoneColor || '#8ea0b5').toLowerCase(),
    metal: /rose/i.test(m) ? 'rose' : /yellow/i.test(m) ? 'yellow' : /silver/i.test(m) ? 'silver' : 'white',
    style: /halo/i.test(p.name) ? 'halo' : /stud/i.test(p.name) ? 'stud' : /solitaire/i.test(p.name) ? 'solitaire' : 'classic',
  };
}
export const lookKey = (l) => (l.kind === 'gem' ? ['gem', l.cut] : [l.kind, l.style, l.cut, l.metal]).concat(l.color.slice(1)).join('-');
