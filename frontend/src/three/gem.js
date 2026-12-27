// Realistic faceted gems. A cut gem is a set of flat planes, so the shader can follow light
// exactly as it bends in, bounces between facets and splits into colours on the way out.
import * as THREE from 'three';
import { outlinePoints } from '../lib/cuts.js';
import { studioTexture } from './studio.js';

const MAX = 84;
const cache = new Map();

function planesFor(cut) {
  let pts = outlinePoints(cut);
  const heart = cut === 'heart';
  if (heart) pts = pts.filter(([x]) => x > -1e-3); // right half only; the shader mirrors it
  const support = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.max(...pts.map(([x, y]) => x * c + y * s)); };
  const half = Math.min(support(0), support(Math.PI / 2));
  const planes = [];
  const add = (a, out, up, r, y) => { // through radius r at height y, facing (out, up)
    const l = Math.hypot(out, up);
    planes.push([(Math.cos(a) * out) / l, up / l, (Math.sin(a) * out) / l, (r * out + y * up) / l]);
  };
  if (heart) planes.push([-1, 0, 0, 0]);
  const g = 0.022;

  if (cut === 'emerald') {
    const angles = [0, 1, 2, 3].flatMap((i) => [(i * Math.PI) / 2, Math.atan2(0.3, 0.3) + (i * Math.PI) / 2]);
    const crown = [[0, g], [0.09, 0.13], [0.19, 0.22], [0.31, 0.29]], pav = [[0, -g], [0.2, -0.3], [0.44, -0.55], [0.76, -0.77]];
    for (const a of angles) {
      const h = support(a);
      add(a, 1, 0, h, 0);
      for (const [steps, sign] of [[crown, 1], [pav, -1]]) for (let i = 0; i < 3; i++) {
        const [i0, y0] = steps[i], [i1, y1] = steps[i + 1];
        add(a, Math.abs(y1 - y0), sign * (i1 - i0), h - i0, y0);
      }
    }
    planes.push([0, 1, 0, 0.29]);
    return { planes, top: 0.29, depth: 0.77 };
  }

  const H = 0.36 * half, P = 0.93 * half, t = 0.57;
  planes.push([0, 1, 0, H + g]);
  const skip = (a) => heart && Math.cos(a) < -0.45;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8, b = a + Math.PI / 16;
    if (!skip(a)) {
      const h = support(a);
      if (i % 2 === 0) { add(a, H, (1 - t) * h, h, g); add(a, P, -h, h, -g); } // kites and pavilion mains
      else add(a, H * 0.62, (1 - t) * h, t * h * 0.95, H + g); // stars
    }
    if (!skip(b)) {
      const h = support(b);
      add(b, H * 1.22, (1 - t) * h, h * 0.988, g);
      add(b, P * 1.07, -h, h * 0.988, -g);
      add(b, 1, 0, h * 0.992, 0);
    }
  }
  return { planes, top: H + g, depth: P + g };
}

// Turns the planes into a mesh by cutting each facet out of a large square
function meshOf(planes, mirrored) {
  const pos = [], nor = [];
  planes.forEach((pl, i) => {
    if (mirrored && i === 0) return;
    const n = new THREE.Vector3(...pl);
    const u = new THREE.Vector3(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(), v = n.clone().cross(u);
    let poly = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([a, b]) => n.clone().multiplyScalar(pl[3]).addScaledVector(u, a).addScaledVector(v, b));
    planes.forEach((q, j) => {
      if (j === i || poly.length < 3) return;
      const side = poly.map((p) => q[0] * p.x + q[1] * p.y + q[2] * p.z - q[3]);
      poly = poly.flatMap((p, k) => {
        const m = (k + 1) % poly.length, out = side[k] <= 1e-6 ? [p] : [];
        if ((side[k] <= 1e-6) !== (side[m] <= 1e-6)) out.push(p.clone().lerp(poly[m], side[k] / (side[k] - side[m])));
        return out;
      });
    });
    for (let k = 1; k + 1 < poly.length; k++) {
      const tri = [poly[0], poly[k], poly[k + 1]];
      tri.forEach((p) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); });
      if (mirrored) [tri[0], tri[2], tri[1]].forEach((p) => { pos.push(-p.x, p.y, p.z); nor.push(-n.x, n.y, n.z); });
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function cutShape(cut) {
  if (!cache.has(cut)) {
    const s = planesFor(cut);
    s.geometry = meshOf(s.planes, cut === 'heart');
    s.uniform = Array.from({ length: MAX }, (_, i) => new THREE.Vector4(...(s.planes[i] ?? [0, 0, 0, 1])));
    cache.set(cut, s);
  }
  return cache.get(cut);
}

const vertex = /* glsl */ `
varying vec3 vP; varying vec3 vO; flat varying vec3 vN;
void main() {
  vP = position; vN = normal;
  vO = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragment = /* glsl */ `
uniform vec4 planes[${MAX}]; uniform int count; uniform bool mirrored; uniform vec3 absorb; uniform sampler2D studio; uniform mat4 modelMatrix; uniform float glow; uniform float fire;
varying vec3 vP; varying vec3 vO; flat varying vec3 vN;
const float IOR = 1.9;
mat3 toWorld;
vec3 env(vec3 d) {
  d = normalize(toWorld * d);
  return textureLod(studio, vec2(atan(d.z, d.x) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5), 0.0).rgb;
}
float fresnel(float c, float n1, float n2) {
  float r = (n1 - n2) / (n1 + n2); r *= r;
  return r + (1.0 - r) * pow(1.0 - c, 5.0);
}
void main() {
  toWorld = mat3(modelMatrix);
  vec3 d = normalize(vP - vO), n = normalize(vN);
  float F = fresnel(clamp(-dot(d, n), 0.0, 1.0), 1.0, 1.7);
  vec3 col = env(reflect(d, n)) * F;
  vec3 p = vP, r = refract(d, n, 1.0 / IOR);
  float side = 1.0, dist = 0.0, power = 1.0 - F;
  if (mirrored && p.x < 0.0) { p.x = -p.x; r.x = -r.x; side = -1.0; }
  for (int b = 0; b < 11; b++) {
    float t = 1e5; int hit = 0;
    for (int i = 0; i < count; i++) {
      float k = dot(planes[i].xyz, r);
      if (k > 1e-5) { float q = (planes[i].w - dot(planes[i].xyz, p)) / k; if (q < t) { t = max(q, 0.0); hit = i; } }
    }
    p += r * t; dist += t;
    if (mirrored && hit == 0) { p.x = 0.0; r.x = -r.x; side = -side; continue; }
    vec3 m = planes[hit].xyz;
    vec3 tint = exp(-absorb * dist) * power;
    vec3 g = refract(r, -m, IOR);
    if (dot(g, g) > 0.0) {
      float f = fresnel(dot(g, m), IOR, 1.0);
      vec3 a = refract(r, -m, IOR - fire), c = refract(r, -m, IOR + fire);
      if (dot(a, a) == 0.0) a = g; if (dot(c, c) == 0.0) c = g;
      vec3 s = vec3(side, 1.0, 1.0);
      col += tint * (1.0 - f) * vec3(env(a * s).r, env(g * s).g, env(c * s).b);
      power *= f;
      if (power < 0.02) break;
    } else if (b == 10) col += tint * 0.3;
    r = reflect(r, m);
  }
  gl_FragColor = vec4(col * glow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const absorption = (hex, density) => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(...[c.r, c.g, c.b].map((v) => -Math.log(Math.min(0.97, Math.max(0.004, v))) * density));
};
export function setGemColor(mesh, hex, amount = 1) {
  const u = mesh.material.uniforms;
  if (u) u.absorb.value.lerp(absorption(hex, 0.36), amount);
}
export function makeGem(cut, hex, radius = 1) {
  let mesh;
  if (cut === 'cabochon') {
    const g = new THREE.SphereGeometry(1, 64, 40).scale(0.82, 0.55, 1);
    mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hex).multiplyScalar(0.5), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.6, emissive: '#5b8ff0', emissiveIntensity: 0.16, envMapIntensity: 1.6 }));
    mesh.userData = { top: 0.5, depth: 0.5 };
  } else {
    const s = cutShape(cut);
    mesh = new THREE.Mesh(s.geometry, new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment,
      uniforms: { planes: { value: s.uniform }, count: { value: s.planes.length }, mirrored: { value: cut === 'heart' }, absorb: { value: absorption(hex, 0.36) }, studio: { value: studioTexture() }, glow: { value: 1.7 }, fire: { value: 0.016 } },
    }));
    mesh.userData = { top: s.top, depth: s.depth };
  }
  mesh.scale.setScalar(radius);
  mesh.castShadow = true;
  return mesh;
}
