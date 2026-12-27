// Renders one still picture with soft shadows by averaging many slightly shifted frames.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildJewel, VIEWS } from './jewel.js';
import { studioTexture } from './studio.js';

let shared;
function setup() {
  if (shared) return shared;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(1);
  const blend = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, k: { value: 1 } }, transparent: true, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D map;uniform float k;varying vec2 u;void main(){gl_FragColor=min(texture2D(map,u),vec4(9.))*k;}',
  }));
  const out = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { map: { value: null } }, depthTest: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){gl_FragColor=texture2D(map,u);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  return (shared = { renderer, blend, out });
}

export function dispose(root) {
  root.traverse((o) => { if (o.isMesh) { if (o.isInstancedMesh) o.dispose(); o.material.dispose(); } });
}

// Everything around the jewel: backdrop, light and camera. Shared by the stills and the live viewer.
export function studioScene(look, { view = 0, cutout = false } = {}) {
  const V = VIEWS[look.kind], [turn, tilt] = V.views[view], wall = V.floor === null;
  const scene = new THREE.Scene();
  scene.environment = studioTexture();
  const holder = new THREE.Group();
  holder.add(buildJewel(look).group);
  if (look.kind === 'gem') holder.rotation.set(cutout ? 1.05 : 0.12, 0.25, 0);
  scene.add(holder);
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 90), dist = (V.size / Math.tan((11 * Math.PI) / 180)) * 1.12;
  const el = cutout ? 0.05 : tilt;
  cam.position.set(Math.sin(turn) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(turn) * Math.cos(el) * dist);
  cam.lookAt(0, 0, 0);
  const key = new THREE.DirectionalLight('#fff6ee', 2.6), at = wall ? [-3.4, 5, 10] : [-3, 9, 5];
  key.position.set(...at);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0008;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 28 });
  scene.add(key, key.target);
  if (!cutout) {
    const tint = new THREE.Color(look.color).lerp(new THREE.Color('#ffe6dc'), 0.66).multiplyScalar(1.55);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(45, 24, 16), new THREE.MeshBasicMaterial({ color: tint, side: THREE.BackSide })));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: tint.clone().multiplyScalar(0.1), opacity: 0.5 }));
    if (wall) { back.position.z = -0.6; } else { back.rotation.x = -Math.PI / 2; back.position.y = V.floor; }
    back.receiveShadow = true;
    scene.add(back);
  }
  return { scene, cam, key, at, holder, dist, turn, tilt: el, wall };
}

export async function renderStill(look, { size = 640, samples = 24, view = 0, cutout = false, quality = 0.9 } = {}) {
  const { renderer, blend, out } = setup();
  const { scene, cam, key, at } = studioScene(look, { view, cutout });
  const opts = { type: THREE.HalfFloatType, samples: 4 };
  const frame = new THREE.WebGLRenderTarget(size, size, opts), sum = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
  renderer.setSize(size, size, false); renderer.setClearColor(0, 0);
  renderer.setRenderTarget(sum); renderer.clear();
  renderer.toneMapping = THREE.NoToneMapping;
  for (let i = 0; i < samples; i++) {
    const a = i * 2.39996, r = Math.sqrt((i + 0.5) / samples);
    key.position.set(at[0] + Math.cos(a) * r * 1.9, at[1], at[2] + Math.sin(a) * r * 1.9);
    cam.setViewOffset(size, size, ((i * 0.618) % 1) - 0.5, ((i * 0.382) % 1) - 0.5, size, size);
    renderer.autoClear = true;
    renderer.setRenderTarget(frame); renderer.render(scene, cam);
    renderer.autoClear = false;
    blend.material.uniforms.map.value = frame.texture; blend.material.uniforms.k.value = 1 / samples;
    renderer.setRenderTarget(sum); blend.render(renderer);
  }
  renderer.setRenderTarget(null); renderer.autoClear = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  out.material.uniforms.map.value = sum.texture; out.render(renderer);
  const blob = await new Promise((ok) => renderer.domElement.toBlob(ok, 'image/webp', quality));
  frame.dispose(); sum.dispose(); key.dispose(); dispose(scene);
  return blob;
}
