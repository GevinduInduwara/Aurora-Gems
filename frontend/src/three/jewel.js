// Builds rings, pendants, necklaces, earrings and bracelets around a gem.
import * as THREE from 'three';
import { outlinePoints } from '../lib/cuts.js';
import { makeGem } from './gem.js';

const METALS = { yellow: '#f0bd62', rose: '#eba98d', white: '#e6e4e0', silver: '#f3f3f2' };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function buildJewel({ kind, cut, color, metal, style }) {
  const group = new THREE.Group();
  if (kind === 'gem') {
    const stone = makeGem(cut, color, 1);
    group.add(stone);
    return { group, stone, metal: null };
  }
  const mat = new THREE.MeshStandardMaterial({ color: METALS[metal], metalness: 1, roughness: metal === 'silver' ? 0.2 : 0.14, envMapIntensity: 1.35 });
  const parts = new THREE.Group(); // everything except the main stone
  group.add(parts);
  const add = (geo, parent = parts) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tube = (pts, r, closed = false, parent = parts, seg = 80) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, 12, closed), parent);
  const ball = (p, r, parent = parts) => { const m = add(new THREE.SphereGeometry(r, 20, 14), parent); m.position.copy(p); return m; };
  const rim = (r, y, grow = 1) => outlinePoints(cut, 64).map(([x, z]) => V(x * r * grow, y, z * r * grow));

  // A stone in a claw or bezel setting, table facing +y
  const setting = (c, hex, r, claws = 4) => {
    const s = new THREE.Group(), gem = makeGem(c, hex, r);
    s.add(gem);
    const loop = (grow, y, w) => tube(outlinePoints(c, 48).map(([x, z]) => V(x * r * grow, y * r, z * r * grow)), w * r, true, s, 110);
    if (claws) {
      loop(0.74, -0.3, 0.05); loop(0.46, -0.56, 0.05);
      const pts = outlinePoints(c, 96), odd = c === 'pear' || c === 'heart' || c === 'marquise';
      const spots = c === 'emerald' ? [[0.63, -0.86], [0.63, 0.86], [-0.63, 0.86], [-0.63, -0.86]] : (odd ? [0, 18, 38, 58, 78] : [12, 36, 60, 84]).map((i) => pts[i]);
      for (const [x, z] of spots) {
        tube([V(x * 0.4, -0.6, z * 0.4), V(x * 0.8, -0.28, z * 0.8), V(x * 1.04, 0, z * 1.04), V(x * 0.97, 0.13, z * 0.97)].map((p) => p.multiplyScalar(r)), 0.05 * r, false, s, 24);
        ball(V(x * 0.95, 0.14, z * 0.95).multiplyScalar(r), 0.068 * r, s);
      }
    } else { loop(1.05, 0, 0.09); loop(0.98, -0.12, 0.1); }
    s.gem = gem;
    return s;
  };
  const small = (p, normal, r) => { // little diamond in a cup
    const s = new THREE.Group(), cup = add(new THREE.CylinderGeometry(1.1, 0.7, 0.7, 24).translate(0, -0.33, 0), s);
    const gem = makeGem('round', '#f8fbff', 1);
    gem.position.y = 0.06; cup.castShadow = false;
    s.add(gem); s.scale.setScalar(r); s.position.copy(p); s.quaternion.setFromUnitVectors(UP, normal.clone().normalize());
    parts.add(s);
  };
  const chain = (curve, link) => {
    const n = Math.round(curve.getLength() / (link * 1.45)), geo = new THREE.TorusGeometry(link * 0.62, link * 0.16, 8, 18).scale(1.45, 1, 1);
    const mesh = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, tan = curve.getTangentAt(u);
      q.setFromUnitVectors(V(1, 0, 0), tan); roll.setFromAxisAngle(V(1, 0, 0), i % 2 ? Math.PI / 2 : 0.25);
      mesh.setMatrixAt(i, m.compose(curve.getPointAt(u), q.multiply(roll), V(1, 1, 1)));
    }
    mesh.castShadow = true; parts.add(mesh);
  };
  const face = (o) => { o.rotation.x = Math.PI / 2; return o; }; // table towards the viewer
  let stone;

  if (kind === 'rings') {
    const r = style === 'halo' ? 0.42 : 0.5;
    const N = 160, M = 20, pos = [], idx = []; // band with a soft, tapered profile
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const a = (i / N) * Math.PI * 2, b = (j / M) * Math.PI * 2, top = (1 + Math.sin(a)) / 2;
      const w = 0.15 - 0.05 * top ** 3, h = 0.062, sq = (v) => Math.sign(v) * Math.abs(v) ** 0.8;
      const rad = 1 + h * sq(Math.cos(b)) * (Math.cos(b) > 0 ? 1.15 : 0.6);
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, w * sq(Math.sin(b)));
      if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g);
    const s = setting(cut, color, r), y = 1.04 + 0.6 * r;
    s.position.y = y; parts.add(s);
    if (style === 'halo') {
      const pts = outlinePoints(cut, 200), curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x * r + Math.sign(x) * 0.075 * Math.abs(x), 0, z * r * 1.18)), true);
      for (let i = 0; i < 20; i++) small(curve.getPointAt(i / 20).setY(y), UP, 0.066);
    }
    if (style !== 'solitaire') for (let i = 0; i < 7; i++) for (const k of [-1, 1]) { const a = Math.PI / 2 + k * (0.36 + i * 0.125); small(V(Math.cos(a) * 1.075, Math.sin(a) * 1.075, 0), V(Math.cos(a), Math.sin(a), 0), 0.056); }
    group.position.y = -0.35;
    stone = s.gem;
    group.attach(stone); // so it can move on its own
    stone.userData.seat = stone.position.clone();
  } else if (kind === 'pendants') {
    const s = face(setting(cut, color, 0.72, cut === 'heart' || cut === 'pear' ? 5 : 4));
    s.position.y = -0.55; parts.add(s); stone = s.gem;
    const top = -0.55 + 0.72 * Math.max(...outlinePoints(cut).filter(([x]) => Math.abs(x) < 0.12).map(([, y]) => -y));
    const loop = add(new THREE.TorusGeometry(0.1, 0.028, 12, 32)); loop.position.y = top + 0.12;
    const bail = add(new THREE.TorusGeometry(0.13, 0.045, 14, 36).scale(0.8, 1.25, 1.6)); bail.rotation.y = Math.PI / 2; bail.position.y = top + 0.32;
    small(V(0, top + 0.3, 0.12), V(0, 0, 1), 0.05);
    const y = top + 0.42;
    chain(new THREE.CatmullRomCurve3([V(-1.75, 2.5, -0.5), V(-0.85, 1.42, -0.14), V(0, y, 0), V(0.85, 1.42, -0.14), V(1.75, 2.5, -0.5)], false, 'catmullrom', 0.35), 0.042);
  } else if (kind === 'necklaces') {
    const at = (t) => { const a = Math.PI * t; return V(-Math.cos(a) * 1.6, 1.0 - Math.sin(a) ** 1.15 * 1.75, 0.35 * Math.sin(a) - 0.3); };
    chain(new THREE.CatmullRomCurve3([V(-1.4, 2.7, -0.42), V(-1.62, 1.75, -0.35), ...Array.from({ length: 25 }, (_, i) => at(0.02 + (0.96 * i) / 24)), V(1.62, 1.75, -0.35), V(1.4, 2.7, -0.42)]), 0.042);
    for (let i = 0; i < 9; i++) {
      const t = 0.14 + (0.72 * i) / 8, big = 0.11 + 0.125 * Math.sin((Math.PI * (i + 0.6)) / 9.2) ** 2;
      const s = face(setting(cut, color, big, 0)); s.position.copy(at(t)).add(V(0, 0, 0.05)); s.rotation.y = (t - 0.5) * 0.7; parts.add(s);
      if (i === 4) stone = s.gem;
    }
    group.position.y = -0.1;
  } else if (kind === 'earrings') {
    for (const k of [-1, 1]) {
      const e = new THREE.Group(); e.position.x = k * 0.78; e.rotation.y = -k * 0.12; parts.add(e);
      const stud = style === 'stud', s = face(setting(cut, color, stud ? 0.56 : 0.54, 4));
      s.position.y = stud ? 0 : -0.55; e.add(s); stone = s.gem;
      const post = add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 12).rotateX(Math.PI / 2).translate(0, stud ? 0 : 0.95, -0.55), e); post.castShadow = false;
      if (!stud) {
        const t = face(setting('round', '#f8fbff', 0.2, 4)); t.position.y = 0.95; e.add(t);
        for (const [y, r] of [[0.68, 0.055], [0.565, 0.055]]) { const l = add(new THREE.TorusGeometry(r, 0.016, 10, 24), e); l.position.y = y; l.rotation.y = y > 0.6 ? 0 : Math.PI / 2; }
        tube([V(0, 0.52, 0), V(0, 0.3, 0), V(0, 0.0, 0)], 0.02, false, e, 12);
      }
    }
  } else {
    const n = 34, R = 1.5, r = (Math.PI * R) / n / 1.02; // tennis bracelet lying in a loop
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, s = setting(cut, color, r * 0.93, 4), out = V(Math.cos(a), 0, Math.sin(a));
      s.position.copy(out).multiplyScalar(R); s.quaternion.setFromUnitVectors(UP, out); parts.add(s);
      if (i === 8) stone = s.gem;
      const b = add(new THREE.BoxGeometry(r * 1.3, r * 0.7, r * 0.5)); const c = a + Math.PI / n;
      b.position.set(Math.cos(c) * (R - 0.08), 0, Math.sin(c) * (R - 0.08)); b.rotation.y = -c + Math.PI / 2;
    }
    group.position.y = -0.1;
  }
  return { group, stone, metal: parts };
}

// Camera angle for each kind: [main view, second view] as [turn, tilt], and where the floor is
export const VIEWS = {
  gem: { views: [[0.35, 0.98], [-0.5, 0.42]], floor: -1.25, size: 1.32 },
  rings: { views: [[0.62, 0.34], [-0.35, 0.95]], floor: -1.42, size: 1.62 },
  pendants: { views: [[0.22, 0.04], [-0.5, 0.12]], floor: null, size: 1.62 },
  necklaces: { views: [[0.0, 0.05], [-0.5, 0.1]], floor: null, size: 1.75 },
  earrings: { views: [[0.18, 0.04], [-0.55, 0.14]], floor: null, size: 1.62 },
  bracelets: { views: [[0.3, 0.62], [-0.5, 0.3]], floor: -0.28, size: 1.85 },
};
