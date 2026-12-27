// The moving 3D scenes: the opening story on the home page and the viewer on product pages.
import * as THREE from 'three';
import { buildJewel } from './jewel.js';
import { setGemColor } from './gem.js';
import { dispose, studioScene } from './still.js';
import { studioTexture } from './studio.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;

// Draws only while visible, and lowers the resolution on slower devices.
function loop(canvas, draw, resize) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75), raf = 0, last = 0, time = 0, slow = 0, seen = true;
  const size = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); resize(w, h);
  };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const raw = last ? now - last : 16, dt = Math.min(raw, 50) / 1000;
    last = now; time += dt;
    slow = raw > 26 && raw < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.7) { ratio *= 0.78; slow = 0; size(); }
    draw(renderer, time, dt);
  };
  const play = () => {
    const on = seen && !document.hidden;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; play(); });
  const ro = new ResizeObserver(size);
  io.observe(canvas); ro.observe(canvas); document.addEventListener('visibilitychange', play);
  size(); play();
  return () => { cancelAnimationFrame(raf); raf = 0; seen = false; io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', play); renderer.dispose(); };
}

export function startViewer(canvas, look) {
  const s = studioScene(look), { cam, holder, dist, turn, scene } = s;
  scene.traverse((o) => { if (o.material?.isShadowMaterial) o.material.opacity = 0.32; });
  let spin = 0, tilt = s.tilt, vx = 0, drag = null, idle = 0, sway = 0;
  const base = holder.rotation.y, range = s.wall ? [-0.12, 0.5] : [0.12, 1.25];
  const down = (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  const move = (e) => {
    if (!drag) return;
    vx = (e.clientX - drag[0]) * 0.009; spin += vx;
    tilt = Math.min(range[1], Math.max(range[0], tilt + (e.clientY - drag[1]) * 0.006));
    drag = [e.clientX, e.clientY]; idle = 0;
  };
  const up = () => { drag = null; };
  const key = (e) => { const d = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]; if (d) { e.preventDefault(); vx = d / 4; idle = 0; } };
  const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, keydown: key };
  for (const k in on) canvas.addEventListener(k, on[k]);
  const stop = loop(canvas, (r, t, dt) => {
    idle += dt;
    if (!drag) { spin += vx; vx *= 0.94; }
    if (s.wall) { // pieces that hang sway gently and drift back to face you
      if (!drag && idle > 2) spin = lerp(spin, 0, dt * 0.8);
      sway = Math.sin(t * 0.8) * 0.22 * clamp(t / 2);
    } else if (!drag && idle > 0.4) spin += dt * 0.3;
    holder.rotation.y = base + spin + sway;
    cam.position.set(Math.sin(turn) * Math.cos(tilt) * dist, Math.sin(tilt) * dist, Math.cos(turn) * Math.cos(tilt) * dist);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
  }, (w, h) => { cam.aspect = w / h; cam.updateProjectionMatrix(); });
  return () => { for (const k in on) canvas.removeEventListener(k, on[k]); stop(); s.key.dispose(); dispose(scene); };
}

const auroraFragment = /* glsl */ `
varying vec2 u; uniform float time; uniform float aspect; uniform vec3 tint; uniform float story;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 p = vec2(u.x * aspect, u.y);
  vec3 col = mix(vec3(0.030,0.008,0.028), vec3(0.008,0.008,0.034), u.y);
  for (int i = 0; i < 3; i++) {
    float k = float(i), t = time * (0.05 + 0.02 * k);
    float bend = noise(vec2(p.x * 0.9 + k * 7.3 + t, t * 1.4 + k)) + 0.45 * noise(vec2(p.x * 2.3 - t * 2.0, k * 3.0 + t));
    float h = u.y - (0.02 + 0.2 * k + 0.34 * bend) + story * 0.12;
    float rays = pow(noise(vec2(p.x * 9.0 + bend * 6.0 + k * 9.0, time * 0.16)), 1.6) * 1.1 + 0.4 * pow(noise(vec2(p.x * 34.0 + bend * 16.0, time * 0.3 + k)), 2.0);
    float glow = smoothstep(-0.015, 0.05, h) * exp(-max(h, 0.0) * (5.4 - k * 0.7)) * rays;
    vec3 c = i == 0 ? vec3(0.95, 0.30, 0.20) : i == 1 ? tint * 1.1 + 0.03 : vec3(0.55, 0.12, 0.36);
    col += c * glow * (0.62 - 0.1 * k);
  }
  vec2 g = p * 210.0; float star = step(0.9975, hash(floor(g))) * smoothstep(0.5, 0.0, length(fract(g) - 0.5));
  col += star * (0.25 + 0.35 * sin(time * 1.5 + hash(floor(g) + 3.0) * 40.0)) * u.y;
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.006;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// getProgress returns 0 (loose stone) to 1 (finished ring)
export function startHero(canvas, { getProgress, getColor }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  cam.position.z = 11;
  scene.environment = studioTexture();
  const { group, stone, metal } = buildJewel({ kind: 'rings', cut: 'oval', color: getColor(), metal: 'yellow', style: 'classic' });
  group.position.set(0, 0, 0);
  const seat = stone.userData.seat, seatScale = stone.scale.x, upright = new THREE.Quaternion(), loose = new THREE.Quaternion(), eu = new THREE.Euler();
  const outer = new THREE.Group(); outer.add(group); scene.add(outer);
  const key = new THREE.DirectionalLight('#fff1e6', 2); key.position.set(-3, 6, 6); scene.add(key);

  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, aspect: { value: 1 }, tint: { value: new THREE.Color(getColor()) }, story: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: auroraFragment,
  }));
  bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);

  // Drifting sparkles
  const n = 90, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5], i * 3); seed[i] = Math.random(); }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dustGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seed; uniform float time, px; varying float a; void main(){ vec3 p = position; p.y = mod(p.y + time * (0.06 + seed * 0.1) + 3.0, 6.0) - 3.0; p.x += sin(time * 0.3 + seed * 30.0) * 0.2; a = pow(0.5 + 0.5 * sin(time * (0.8 + seed * 2.0) + seed * 50.0), 6.0); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_PointSize = px * (5.0 + seed * 15.0) * 11.0 / -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying float a; void main(){ vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float s = max(0.0, 1.0 - length(q)); float star = s * s * s + max(0.0, 1.0 - q.x * 14.0) * s * s + max(0.0, 1.0 - q.y * 14.0) * s * s; gl_FragColor = vec4(vec3(1.0, 0.86, 0.78) * star, star * a * 0.85); }',
  }));
  scene.add(dust);

  let p = getProgress(), mx = 0, my = 0, tx = 0, ty = 0, wide = true, color = '';
  const target = new THREE.Color();
  const point = (e) => { if (e.pointerType === 'mouse') { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; } };
  window.addEventListener('pointermove', point, { passive: true });
  const stop = loop(canvas, (r, t, dt) => {
    p = lerp(p, getProgress(), 1 - Math.exp(-dt * 7));
    mx = lerp(mx, tx, dt * 3); my = lerp(my, ty, dt * 3);
    if (color !== getColor()) { color = getColor(); target.set(color); }
    setGemColor(stone, color, 1 - Math.exp(-dt * 4));
    bg.material.uniforms.tint.value.lerp(target, dt * 2);
    bg.material.uniforms.time.value = dust.material.uniforms.time.value = t;
    bg.material.uniforms.story.value = p;

    const rise = ease(p, 0.1, 0.42), sit = ease(p, 0.2, 0.5), final = ease(p, 0.6, 0.95), intro = 1 - (1 - clamp(t / 1.8)) ** 4;
    const x = wide ? lerp(lerp(1.75, -1.55, ease(p, 0.12, 0.5)), 1.5, final) : 0;
    outer.position.set(x, (wide ? -0.05 : -0.95) + Math.sin(t * 0.7) * 0.05 + (wide ? 0 : 0.1 * final), 0);
    outer.scale.setScalar(wide ? lerp(1, 1.22, final) : 0.62);
    outer.rotation.set(0.22 + my * 0.35 + final * 0.3, mx * 0.7, 0);
    group.rotation.y = sit * (0.55 + Math.sin(t * 0.35) * 0.35 + final * Math.PI * 2);
    metal.position.y = lerp(-6.5, -0.45, rise); metal.rotation.y = (1 - rise) * 3; metal.visible = rise > 0.001;

    // Loose: large, tilted to show its face and slowly turning. Seated: exactly in its claws.
    eu.set(1.12 + Math.sin(t * 0.5) * 0.2, Math.sin(t * 0.33) * 0.25, t * 0.22 + (1 - intro) * 5, 'XYZ');
    loose.setFromEuler(eu);
    const free = lerp(1.62, 0.9, ease(p, 0.05, 0.3)) * intro, hop = Math.sin(Math.PI * sit) * 0.7;
    stone.position.set(0, lerp(0, seat.y - 0.45, sit) + hop, 0);
    stone.scale.setScalar(Math.max(0.001, lerp(free, seatScale, sit)));
    stone.quaternion.slerpQuaternions(loose, upright, sit);
    r.render(scene, cam);
  }, (w, h) => {
    wide = w / h > 1.05; cam.aspect = w / h; cam.position.z = wide ? 11 * Math.max(1, 1.5 / (w / h)) : 11; cam.updateProjectionMatrix();
    bg.material.uniforms.aspect.value = w / h; dust.material.uniforms.px.value = Math.min(window.devicePixelRatio || 1, 1.75);
  });
  return () => { window.removeEventListener('pointermove', point); stop(); dispose(scene); };
}
