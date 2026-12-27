// A photo studio drawn in code: soft boxes, strip lights and small spots that metal and gems reflect.
import * as THREE from 'three';

let texture;
export function studioTexture() {
  if (texture) return texture;
  const W = 1024, H = 512, data = new Uint16Array(W * H * 4);
  const dir = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
  // [azimuth, elevation, half width, half height, brightness, r, g, b]; the camera sits at azimuth 90°
  const D = Math.PI / 180;
  const boxes = [
    [60, 62, 26, 10, 4.2, 1, 0.98, 0.95], [150, 38, 9, 24, 3.6, 0.94, 0.97, 1], [22, 25, 6, 28, 4.2, 1, 0.95, 0.9],
    [-80, 45, 38, 9, 3.4, 1, 0.93, 0.9], [205, 15, 6, 34, 3.5, 0.9, 0.95, 1], [-30, 8, 5, 30, 3, 1, 0.9, 0.86],
  ].map(([a, e, w, h, b, ...c]) => ({ a: a * D, e: e * D, w: w * D, h: h * D, b, c }));
  const spots = Array.from({ length: 22 }, (_, i) => ({ d: dir(i * 2.4, (18 + ((i * 37) % 62)) * D), b: 16 + ((i * 13) % 12) }));
  const soft = (x, edge) => Math.min(1, Math.max(0, (1 - x) / edge));
  for (let j = 0; j < H; j++) {
    const el = ((j + 0.5) / H - 0.5) * Math.PI;
    for (let i = 0; i < W; i++) {
      const az = ((i + 0.5) / W - 0.5) * Math.PI * 2, d = dir(az, el);
      const base = d[1] > 0 ? 0.05 + 0.2 * d[1] ** 2 : 0.05 + 0.13 * -d[1];
      const c = [base, base * 0.96, base * 0.97];
      for (const s of boxes) {
        let da = Math.abs(az - s.a) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
        const k = s.b * soft((da * Math.cos(el)) / s.w, 0.18) * soft(Math.abs(el - s.e) / s.h, 0.18);
        if (k) for (let q = 0; q < 3; q++) c[q] += k * s.c[q];
      }
      for (const s of spots) { const k = d[0] * s.d[0] + d[1] * s.d[1] + d[2] * s.d[2]; if (k > 0.997) for (let q = 0; q < 3; q++) c[q] += s.b * Math.min(1, (k - 0.997) / 0.0012); }
      const o = (j * W + i) * 4;
      for (let q = 0; q < 3; q++) data[o + q] = THREE.DataUtils.toHalfFloat(c[q]);
      data[o + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  texture = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
