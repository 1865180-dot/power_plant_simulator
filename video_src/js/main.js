// 九州の発電所フライオーバー：鳥の視点で発電所のまわりをぐるっと回る 10 秒の映像
// mg-styles-15 の決まりに合わせ、window.renderAt(t) で任意の時刻のコマを描く（t だけで決まる）。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { Kit, clamp, smooth, lerp } from './kit.js';
import { SCENES } from './scenes.js';

const W = 1280, H = 720, DUR = 10;
window.DEMO = { width: W, height: H, fps: 30, duration: DUR };
const Q = new URLSearchParams(location.search);
const id = Q.get('plant') || 'matsuura';
const S = SCENES[id];
// dark=1：闇にのまれた夜の発電所（オープニング用）／ui=0：文字を出さない
const DARK = Q.get('dark') === '1', NOUI = DARK || Q.get('ui') === '0';
if (DARK) Object.assign(S, { sky: ['#06030d', '#1d0e34', '#4a2466'], fog: '#2b1640', fogNear: 100, fogFar: 360, exposure: 0.85 });

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = S.exposure ?? 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
// 映り込み用の空（屋外らしい青空と地面の色）
{ const es = new THREE.Scene(), [za, zb, zc] = S.sky || ['#5d9bd6', '#a9cdea', '#e8eef0'];
  es.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(za) }, b: { value: new THREE.Color(zb) }, c: { value: new THREE.Color(zc) }, g: { value: new THREE.Color('#6f7a62') } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 a,b,c,g; varying vec3 vp; void main(){ float y = vp.y; vec3 col = y > 0.0 ? mix(c, mix(b, a, smoothstep(0.25, 1.0, y)), smoothstep(0.0, 0.25, y)) : mix(c, g, smoothstep(0.0, -0.2, y)); gl_FragColor = vec4(col * 1.15, 1.0); }' })));
  scene.environment = pm.fromScene(es, 0.02).texture; }
scene.environmentIntensity = DARK ? 0.3 : 0.75;

// 空（上は青、地平線は白っぽく）とかすみ
const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256;
{ const x = skyC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); const [a, b, c] = S.sky || ['#5d9bd6', '#a9cdea', '#e8eef0'];
  g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(0, 0, 4, 256); }
const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;
scene.fog = new THREE.Fog(S.fog || '#dfe8ec', S.fogNear ?? 140, S.fogFar ?? 420);

scene.add(new THREE.HemisphereLight(DARK ? '#8d66d6' : '#d7e8ff', DARK ? '#160c20' : '#6e7458', DARK ? 0.8 : 0.9));
const sun = new THREE.DirectionalLight(DARK ? '#c0a8ff' : '#fff3df', DARK ? 1.0 : 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3;
const sb = S.shadow ?? 80; Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb, near: 1, far: 600 });
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(S.fov ?? 38, W / H, 0.5, 2000);
const kit = new Kit(scene);
const built = S.build(kit, THREE);
const C = built.cam;
{ const d = new THREE.Vector3(...(S.sunDir || [-0.6, 1, 0.45])).normalize(); const c = new THREE.Vector3(...C.c);
  sun.position.copy(c).addScaledVector(d, 250); sun.target.position.copy(c); }

// 仕上げ：ミニチュアのようなティルトシフト＋周辺減光
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera));
const th = new ShaderPass(HorizontalTiltShiftShader), tv = new ShaderPass(VerticalTiltShiftShader);
th.uniforms.h.value = 3.2 / W; tv.uniforms.v.value = 3.2 / H; th.uniforms.r.value = tv.uniforms.r.value = 0.48;
composer.addPass(th); composer.addPass(tv);
const vig = new ShaderPass(VignetteShader); vig.uniforms.offset.value = 0.95; vig.uniforms.darkness.value = 0.9; composer.addPass(vig);
composer.addPass(new OutputPass());

// ---------- 文字（DOM を重ねる） ----------
const ui = document.getElementById('ui'), svg = document.getElementById('lines');
document.documentElement.style.setProperty('--pc', S.col);
ui.insertAdjacentHTML('beforeend', `
  <div class="title" id="title"><span class="kind">${S.kind}</span><b>${S.name}</b><span class="sub">${S.place}<i>｜</i>出力 ${S.out}</span></div>
  <div class="end" id="end"><b>外からは見えない「中」へ、入ってみよう！</b></div>`);
if (NOUI) { ui.style.display = 'none'; svg.style.display = 'none'; }
const LABS = built.labels.map((L, i) => {
  const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = L.text; ui.appendChild(el);
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  ln.innerHTML = '<line class="ls"/><line class="lf"/><circle class="ring" r="11"/><circle class="dot" r="6"/>'; svg.appendChild(ln);
  return { ...L, el, ln, v: new THREE.Vector3(...L.at) };
});

const easeOutBack = (x) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

function drawUI(t) {
  // 題名カード：左からすべりこみ、3 秒ほど見せる
  const ti = document.getElementById('title'), a = easeOut((t - 0.15) / 0.55), b = smooth(3.0, 3.45, t);
  ti.style.opacity = String(clamp(a * 1.4) * (1 - b)); ti.style.transform = `translateX(${(1 - a) * -60 - b * 40}px)`;
  // 終わりの一言
  const en = document.getElementById('end'), e = clamp((t - 7.55) / 0.5);
  en.style.opacity = String(clamp(e * 1.6)); en.style.transform = `translate(-50%, ${(1 - easeOut(e)) * 30}px) scale(${0.92 + 0.08 * easeOutBack(e)})`;
  // 説明のラベル：点から線をのばして箱を出す（重なったら下へずらす）
  const placed = [];
  for (const L of LABS) {
    const p = L.v.clone().project(camera);
    const sx = (p.x * 0.5 + 0.5) * W, sy = (-p.y * 0.5 + 0.5) * H;
    const k = clamp((t - L.t[0]) / 0.42), out = smooth(L.t[1] - 0.3, L.t[1], t);
    const vis = k > 0 && out < 1 && p.z < 1;
    L.el.style.display = L.ln.style.display = vis ? '' : 'none'; if (!vis) continue;
    const s = easeOutBack(k), al = clamp(k * 2) * (1 - out);
    const bw = L.el.offsetWidth, bh = L.el.offsetHeight;
    let bx = sx + L.dx - (L.dx < 0 ? bw : 0), by = sy + L.dy - bh;
    bx = clamp(bx, 40, W - 40 - bw); by = clamp(by, 30, H - 40 - bh);
    for (let it = 0; it < 4; it++) { const hit = placed.find((r) => bx < r[0] + r[2] + 12 && bx + bw + 12 > r[0] && by < r[1] + r[3] + 10 && by + bh + 10 > r[1]); if (!hit) break; by = hit[1] + hit[3] + 12; if (by + bh > H - 40) by = hit[1] - bh - 12; }
    placed.push([bx, by, bw, bh]);
    const ex = L.dx < 0 ? bx + bw : bx, ey = by + bh;
    L.el.style.opacity = String(al); L.el.style.transform = `translate(${bx}px, ${by}px) scale(${0.7 + 0.3 * s})`;
    L.el.style.transformOrigin = L.dx < 0 ? '100% 100%' : '0 100%';
    const lk = smooth(0, 0.6, k), lx = lerp(sx, ex, lk), ly = lerp(sy, ey, lk);
    for (const c of L.ln.querySelectorAll('line')) { c.setAttribute('x1', sx); c.setAttribute('y1', sy); c.setAttribute('x2', lx); c.setAttribute('y2', ly); }
    const [ring, dot] = L.ln.querySelectorAll('circle');
    dot.setAttribute('cx', sx); dot.setAttribute('cy', sy); ring.setAttribute('cx', sx); ring.setAttribute('cy', sy);
    const pu = ((t - L.t[0]) % 1.1) / 1.1; ring.setAttribute('r', String(8 + pu * 14)); ring.style.opacity = String((1 - pu) * al);
    L.ln.style.opacity = String(al);
  }
}

// ---------- カメラ：はじめは速く、だんだんゆっくり（ロングテールのイーズ） ----------
const cc = new THREE.Vector3(...C.c), t0 = new THREE.Vector3(...C.look[0]), t1 = new THREE.Vector3(...C.look[1]);
function cameraAt(t) {
  const p = clamp(t / DUR), e = 1 - Math.pow(1 - p, C.ease ?? 1.8);
  const az = THREE.MathUtils.degToRad(lerp(C.az[0], C.az[1], e));
  const r = lerp(C.r[0], C.r[1], smooth(0.05, 1, p)), h = lerp(C.h[0], C.h[1], smooth(0.0, 1, e));
  camera.position.set(cc.x + Math.sin(az) * r, cc.y + h, cc.z + Math.cos(az) * r);
  camera.lookAt(t0.clone().lerp(t1, smooth(0.35, 1, e)));
}

window.renderAt = async (t) => {
  for (const f of kit.updates) f(t);
  built.update?.(t);
  cameraAt(t);
  camera.updateMatrixWorld();
  composer.render();
  drawUI(t);
};
await document.fonts.ready;
window.renderAt(0);
window.__ready = true;
