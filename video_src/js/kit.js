// 九州の発電所フライオーバー：共通の部品（地形・海・建物・木・煙・送電塔・船）
// すべて時間 t の関数で決まる（乱数は種つき）。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function hash(x, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, z * f); a *= 0.5; f *= 2.03; } return s; };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;

const MATS = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.75, metalness: o.m ?? 0, flatShading: !!o.flat, envMapIntensity: o.env ?? 0.6, ...(o.extra || {}) }));
  return MATS.get(key);
}

export class Kit {
  constructor(scene) { this.scene = scene; this.updates = []; }
  add(m, shadow = true) { if (shadow) { m.castShadow = true; m.receiveShadow = true; } this.scene.add(m); return m; }
  // 直方体（y は底の高さ）。角を少し丸めて「模型」らしく
  box(w, h, d, col, x, y, z, o = {}) {
    const g = o.sharp ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * (o.round ?? 0.06));
    const m = new THREE.Mesh(g, o.tex ? facadeMat(col, o.tex, Math.max(1, Math.round(Math.max(w, d) / (o.tw ?? 4))), Math.max(1, Math.round(h / (o.th ?? 2.2)))) : mat(col, o));
    m.position.set(x, y + h / 2, z); if (o.ry) m.rotation.y = o.ry;
    return this.add(m, o.shadow !== false);
  }
  cyl(r, h, col, x, y, z, o = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(o.rt ?? r, r, h, o.seg ?? 28, 1, !!o.open), mat(col, o));
    m.position.set(x, y + h / 2, z); if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; if (o.ry) m.rotation.y = o.ry;
    return this.add(m, o.shadow !== false);
  }
  sphere(r, col, x, y, z, o = {}) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg ?? 32, (o.seg ?? 32) / 2, 0, Math.PI * 2, 0, o.half ? Math.PI / 2 : Math.PI), mat(col, o));
    m.position.set(x, y, z); if (o.sy) m.scale.y = o.sy;
    return this.add(m, o.shadow !== false);
  }
  // 管（点の列をなめらかにつなぐ）
  pipe(pts, r, col, o = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.tension ?? 0.1);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, o.seg ?? Math.max(16, pts.length * 12), r, 10, false), mat(col, o));
    return this.add(m, o.shadow !== false);
  }
  // 地形：高さ関数と色関数から
  terrain(size, seg, hf, cf, o = {}) {
    const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const cx = o.cx ?? 0, cz = o.cz ?? 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = hf(x, z);
      p.setXYZ(i, x, y, z);
      const e = 0.6, slope = Math.hypot(hf(x + e, z) - hf(x - e, z), hf(x, z + e) - hf(x, z - e)) / (2 * e);
      c.set(cf(x, z, y, slope)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.35 }));
    m.receiveShadow = true; m.castShadow = !!o.cast; this.scene.add(m); return m;
  }
  sea(size, col, y = 0, o = {}) {
    const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: o.r ?? 0.3, metalness: 0.05, envMapIntensity: 0.8 }));
    m.position.set(o.x ?? 0, y, o.z ?? 0); m.receiveShadow = true; this.scene.add(m); return m;
  }
  // 木（森）：インスタンスで多数
  trees(list, o = {}) {
    if (!list.length) return;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, envMapIntensity: 0.3 }), list.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
    const pal = o.pal || ['#3f6b3a', '#4d7a40', '#35603a', '#5a8a48', '#2f5534'];
    list.forEach((t, i) => {
      s.set(t.s, t.s * (t.tall ?? 1.25), t.s); v.set(t.x, t.y + t.s * 0.8, t.z);
      M.compose(v, q, s); im.setMatrixAt(i, M); im.setColorAt(i, c.set(pal[i % pal.length]));
    });
    im.castShadow = true; im.receiveShadow = true; this.scene.add(im); return im;
  }
  scatterTrees(n, seed, area, hf, ok, o = {}) {
    const R = rng(seed), out = [];
    for (let k = 0; k < n * 4 && out.length < n; k++) {
      const x = lerp(area[0], area[1], R()), z = lerp(area[2], area[3], R()), y = hf(x, z);
      if (!ok(x, z, y)) continue;
      out.push({ x, y: y - 0.3, z, s: (o.s ?? 1.1) * (0.7 + 0.6 * R()), tall: o.tall });
    }
    return this.trees(out, o);
  }
  // 送電塔と電線
  tower(x, y, z, h = 6, ry = 0, col = '#c9ced4') {
    const g = new THREE.Group(); const m = mat(col, { r: 0.5, m: 0.4 });
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.7, h, 4, 1, true), new THREE.MeshStandardMaterial({ color: col, wireframe: true }));
    legs.position.y = h / 2; legs.rotation.y = Math.PI / 4; g.add(legs);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.35, h, 4), m); core.position.y = h / 2; core.rotation.y = Math.PI / 4; g.add(core);
    for (const [hy, w] of [[0.62, 1.6], [0.78, 1.4], [0.93, 1.2]]) { const a = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.1, 0.12), m); a.position.y = h * hy; g.add(a); }
    g.position.set(x, y, z); g.rotation.y = ry; g.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    this.scene.add(g); return g;
  }
  wires(a, b, sag = 0.8, col = '#3b4048') {
    const pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16; pts.push(new THREE.Vector3(lerp(a[0], b[0], k), lerp(a[1], b[1], k) - sag * 4 * k * (1 - k), lerp(a[2], b[2], k))); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 4), mat(col)); this.scene.add(m); return m;
  }
  line(towers, hf, h = 6, col) { // towers: [[x,z],...]
    const top = []; towers.forEach(([x, z], i) => {
      const nx = towers[Math.min(i + 1, towers.length - 1)], pv = towers[Math.max(i - 1, 0)];
      const ry = Math.atan2(nx[0] - pv[0], nx[1] - pv[1]); const y = hf(x, z);
      this.tower(x, y, z, h, ry + Math.PI / 2, col); top.push([x, y, z, ry]);
    });
    for (let i = 0; i < top.length - 1; i++) for (const s of [-1.3, 1.3]) {
      const [x0, y0, z0, r0] = top[i], [x1, y1, z1, r1] = top[i + 1];
      this.wires([x0 + Math.cos(r0) * s, y0 + h * 0.78, z0 - Math.sin(r0) * s], [x1 + Math.cos(r1) * s, y1 + h * 0.78, z1 - Math.sin(r1) * s], 0.7);
    }
  }
  // 船（船体・甲板・ブリッジ）
  ship(x, z, len, ry, o = {}) {
    const g = new THREE.Group(), w = len * 0.16;
    const s = new THREE.Shape(); s.moveTo(-len / 2, -w / 2); s.lineTo(len * 0.36, -w / 2); s.quadraticCurveTo(len / 2, -w / 2, len / 2, 0); s.quadraticCurveTo(len / 2, w / 2, len * 0.36, w / 2); s.lineTo(-len / 2, w / 2); s.lineTo(-len / 2, -w / 2);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: len * 0.07, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 }), mat(o.hull || '#2f4c6e', { r: 0.55 }));
    hull.rotation.x = -Math.PI / 2; hull.position.y = -len * 0.02; g.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len * 0.8, 0.12, w * 0.92), mat(o.deck || '#8e3b2f', { r: 0.8 })); deck.position.set(-len * 0.02, len * 0.05 + 0.02, 0); g.add(deck);
    const br = new THREE.Mesh(new RoundedBoxGeometry(len * 0.1, len * 0.12, w * 0.85, 2, 0.12), mat('#f1f2ee')); br.position.set(-len * 0.42, len * 0.11, 0); g.add(br);
    const fun = new THREE.Mesh(new THREE.CylinderGeometry(len * 0.018, len * 0.022, len * 0.07, 12), mat('#d24a3a')); fun.position.set(-len * 0.45, len * 0.2, 0); g.add(fun);
    g.position.set(x, 0, z); g.rotation.y = ry; g.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    this.scene.add(g); return g;
  }
  // 煙・湯気：スプライトの粒。位置は t だけで決まる
  plume(o) {
    const tex = Kit.puffTex || (Kit.puffTex = puffTexture());
    const R = rng(o.seed ?? 7), N = o.n ?? 36, ps = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: o.col ?? '#ffffff', transparent: true, depthWrite: false, fog: true });
      const s = new THREE.Sprite(m); s.renderOrder = 5; this.scene.add(s);
      ps.push({ s, ph: i / N + R() * 0.02, j: [R() - 0.5, R() - 0.5], rot: R() * 6.28 });
      m.rotation = ps[i].rot;
    }
    const life = o.life ?? 6;
    const fn = (t) => {
      for (const p of ps) {
        const a = ((t / life + p.ph) % 1 + 1) % 1, age = a * life;
        const rise = (o.rise ?? 2.2) * age * (1 - 0.18 * a), drift = (o.drift ?? 0.6) * Math.pow(age, 1.3);
        p.s.position.set(o.x + (o.wind?.[0] ?? 1) * drift + p.j[0] * (o.spread ?? 1) * (0.4 + a * 2), o.y + rise, o.z + (o.wind?.[1] ?? 0) * drift + p.j[1] * (o.spread ?? 1) * (0.4 + a * 2));
        const sz = (o.size ?? 1.6) * (0.5 + a * (o.grow ?? 2.2)); p.s.scale.set(sz, sz, 1);
        p.s.material.opacity = (o.op ?? 0.85) * smooth(0, 0.08, a) * (1 - smooth(0.55, 1, a));
        p.s.material.rotation = p.rot + age * 0.1;
      }
    };
    this.updates.push(fn); return fn;
  }
}

// 壁の模様（パネルの目地・窓の列）を描いたテクスチャ
const FT = new Map();
export function facadeMat(col, kind, rx, ry) {
  const key = col + kind;
  if (!FT.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = col; x.fillRect(0, 0, 128, 128);
    if (kind === 'panel') {
      x.fillStyle = 'rgba(40,55,70,.10)'; for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 1.5, 128);
      x.fillStyle = 'rgba(40,55,70,.16)'; x.fillRect(0, 126, 128, 2);
    } else if (kind === 'win') {
      x.fillStyle = 'rgba(40,55,70,.10)'; for (let i = 0; i < 128; i += 32) x.fillRect(i, 0, 1.5, 128);
      x.fillStyle = '#5e7f9c'; x.fillRect(0, 44, 128, 20); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 46, 128, 3);
      x.fillStyle = 'rgba(40,55,70,.5)'; for (let i = 0; i < 128; i += 16) x.fillRect(i, 44, 2, 20);
    } else if (kind === 'louver') {
      for (let i = 0; i < 128; i += 8) { x.fillStyle = 'rgba(30,45,60,.22)'; x.fillRect(0, i, 128, 3); }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; FT.set(key, t);
  }
  const t = FT.get(key).clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, envMapIntensity: 0.55 });
}

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const R = rng(3);
  for (let i = 0; i < 14; i++) {
    const px = 64 + (R() - 0.5) * 50, py = 64 + (R() - 0.5) * 50, r = 22 + R() * 22;
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  // 下側を少し暗く（立体感）
  const sh = x.createLinearGradient(0, 30, 0, 128); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,70,90,0.18)');
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = sh; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
