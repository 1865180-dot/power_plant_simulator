// 7 つの発電所の外観。1 単位 = およそ 10 m。海面は y = 0。
// 実際の発電所の目立つ特徴（煙突・ドーム・湯けむり・パネル・LNG タンク・アーチダム・洋上風車）を模型のように表す。
// 配置や数は「見てわかる」ための模式で、実物の図面どおりではない。
import * as THREE from 'three';
import { fbm, noise, rng, smooth, lerp, clamp, mat } from './kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = (h) => new THREE.Color(h);
const GRASS = C('#86a65c'), FOREST = C('#4c7638'), SAND = C('#d8cfb0'), ROCK = C('#8c8777'), SITE = C('#adaea6'), SEABED = C('#5d8d8b');
const mix = (a, b, k) => a.clone().lerp(b, clamp(k));
function landColor(y, slope, site, x, z, o = {}) {
  if (y < -0.2) return mix(SEABED, SAND, (y + 3) / 3);
  if (y < 0.9 && !o.noSand) return SAND;
  let c = mix(o.grass || GRASS, o.forest || FOREST, smooth(o.f0 ?? 3, o.f1 ?? 10, y) + (noise(x * 0.08, z * 0.08) - 0.5) * 0.6);
  c = mix(c, ROCK, smooth(0.9, 1.8, slope) * 0.7);
  return mix(c, SITE, site);
}
// 岸から内陸へ：海 → 砂浜 → 平らな敷地 → 山
function coastal({ coast, site, siteY = 1.2, hills = 26, hillFrom = 55, hillW = 70 }) {
  const hf = (x, z) => {
    const d = z - coast(x);
    let y = lerp(-2.6, siteY, smooth(-4, 1.5, d));
    y += smooth(hillFrom, hillFrom + hillW, d) * hills * (0.45 + 0.9 * fbm(x * 0.012 + 3, z * 0.012));
    y += smooth(0, 1, d / 10) * (1 - site(x, z)) * 1.4 * fbm(x * 0.05, z * 0.05);
    return y;
  };
  const cf = (x, z, y, sl) => landColor(y, sl, site(x, z) * (y > 0.9 && y < siteY + 0.6 ? 1 : 0), x, z);
  return { hf, cf };
}
const boxSite = (x0, x1, z0, z1, f = 6) => (x, z) => smooth(x0 - f, x0, x) * (1 - smooth(x1, x1 + f, x)) * smooth(z0 - f, z0, z) * (1 - smooth(z1, z1 + f, z));
function island(k, x, z, r, h, seed, col = '#5a8249') {
  const g = new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i); const n = 0.75 + 0.5 * fbm(px * 0.05 + seed, pz * 0.05); p.setY(i, py / r * h * n); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(col, { r: 0.95 })); m.position.set(x, -0.5, z); m.receiveShadow = true; k.scene.add(m); return m;
}
// 壁＋屋根の建物
function hall(k, w, h, d, x, y, z, wall, roof, o = {}) {
  k.box(w, h, d, wall, x, y, z, { ry: o.ry, tex: o.tex ?? 'panel', tw: o.tw, th: o.th });
  k.box(w * 1.01, 0.35, d * 1.01, roof, x, y + h - 0.1, z, { ry: o.ry, r: 0.5 });
}
function road(k, pts, w = 1.4, hf = () => 1.2) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
    k.box(L + w, 0.08, w, '#6b6d6e', (x0 + x1) / 2, hf((x0 + x1) / 2, (z0 + z1) / 2) + 0.03, (z0 + z1) / 2, { sharp: true, ry: -Math.atan2(z1 - z0, x1 - x0), shadow: false, r: 0.9 });
  }
}
function switchyard(k, x, z, y, nx = 4, nz = 3) {
  k.box(nx * 5 + 2, 0.12, nz * 5 + 2, '#a3a59d', x + nx * 2.5 - 2.5, y + 0.01, z + nz * 2.5 - 2.5, { sharp: true, shadow: false });
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { k.box(0.35, 2.8, 0.35, '#b8bec4', x + i * 5, y, z + j * 5, { sharp: true }); k.box(0.9, 0.9, 0.9, '#8d969e', x + i * 5 + 1.5, y, z + j * 5, { r: 0.2 }); }
}
// コンクリートの防波堤（点の列）
function breakwater(k, pts) { k.pipe(pts.map(([x, z]) => [x, -0.2, z]), 1.1, '#d2cdc2', { r: 0.9 }); }

export const SCENES = {
  // ───────── 松浦発電所（石炭火力） ─────────
  matsuura: {
    name: '松浦発電所', place: '長崎県松浦市', kind: '石炭火力発電所', out: '170万kW', col: '#f08a4b',
    build(k) {
      const coast = (x) => -30 + 3 * Math.sin(x * 0.035) + 2 * Math.sin(x * 0.011 + 1);
      const site = boxSite(-85, 70, -32, 30);
      const { hf, cf } = coastal({ coast, site, hillFrom: 48 });
      k.terrain(560, 200, hf, cf, { cz: 60 }); k.sea(1600, '#3f7f9c', 0.05);
      island(k, -170, -210, 45, 16, 1); island(k, 90, -270, 60, 22, 4); island(k, -40, -330, 30, 10, 7);
      // 岸壁と桟橋・石炭船・揚炭機
      k.box(62, 1.6, 5, '#cfcac0', -48, -0.4, -47, { sharp: true });
      k.box(5, 1.6, 16, '#cfcac0', -50, -0.4, -38, { sharp: true });
      k.ship(-48, -53, 28, 0, { hull: '#24466b', deck: '#9a4a35' });
      for (const x of [-60, -40]) {
        k.box(5, 6, 4, '#e7eef2', x, 1.2, -47, { r: 0.5, tex: 'panel', tw: 2 });
        k.box(1.3, 1.1, 13, '#4f86b8', x, 6.6, -52, { r: 0.4, m: 0.2 });
      }
      // 石炭を運ぶベルトコンベア
      const conv = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, z0, y0] = pts[i], [x1, z1, y1] = pts[i + 1]; const L = Math.hypot(x1 - x0, z1 - z0);
        const m = k.box(L, 0.9, 1.3, '#dfe3e6', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { ry: -Math.atan2(z1 - z0, x1 - x0), r: 0.5 });
        m.rotation.z = Math.atan2(y1 - y0, L);
        for (let s = 0; s <= L; s += 6) { const kk = s / L; k.box(0.5, lerp(y0, y1, kk) - 1.2, 0.5, '#9aa3aa', lerp(x0, x1, kk), 1.2, lerp(z0, z1, kk), { sharp: true }); } } };
      conv([[-50, -46, 3.5], [-50, -26, 4.5], [-50, 15, 4.5], [-8, 15, 8]]);
      // 貯炭場：石炭の山（3 列）と積み付け機
      const pileShape = new THREE.Shape(); pileShape.moveTo(-5.5, 0); pileShape.quadraticCurveTo(-2.5, 2.9, 0, 3.0); pileShape.quadraticCurveTo(2.5, 2.9, 5.5, 0); pileShape.lineTo(-5.5, 0);
      for (const z of [-19, -7, 5]) {
        const g = new THREE.ExtrudeGeometry(pileShape, { depth: 40, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 3, bevelSegments: 3, curveSegments: 10 });
        const m = new THREE.Mesh(g, mat('#303135', { r: 0.97 })); m.rotation.y = Math.PI / 2; m.position.set(-78, 1.2, z); k.add(m);
      }
      for (const [z, x] of [[-13, -62], [-1, -46]]) { k.box(46, 0.25, 1.0, '#7d7f80', -57, 1.2, z, { sharp: true }); k.box(3, 3.2, 3, '#f3c04a', x, 1.3, z, { r: 0.3 }); k.box(1, 0.7, 12, '#f3c04a', x, 3.6, z + 4.5, { r: 0.3 }); }
      // ボイラーの建物（1 号・2 号）とタービン建屋
      hall(k, 10, 8.5, 10, 2, 1.2, 0, '#eef1f3', '#7f97ad', { tex: 'win', tw: 3 });
      hall(k, 12, 11, 12, 22, 1.2, 0, '#f1f3f4', '#5f86ad', { tex: 'win', tw: 3 });
      hall(k, 36, 4.2, 8, 12, 1.2, -13, '#e3e8ec', '#3f6f9e', { tex: 'louver' });
      // 電気集じん機・排煙脱硫装置・煙突
      k.box(9, 5, 8, '#c9ced2', 2, 1.2, 13, { tex: 'panel' }); k.box(11, 6, 9, '#c9ced2', 22, 1.2, 14, { tex: 'panel' });
      k.box(26, 3, 5, '#b6bec5', 12, 1.2, 22, { tex: 'louver' });
      k.cyl(2.2, 21, '#d9d6cf', 14, 1.2, 30, { rt: 1.45, r: 0.7 });
      k.cyl(1.47, 1.2, '#5a5d62', 14, 21.4, 30, { rt: 1.42 });
      k.plume({ x: 14, y: 22.8, z: 30, n: 34, life: 7, rise: 1.6, drift: 1.4, wind: [0.8, 0.6], size: 2.4, grow: 2.4, op: 0.45, spread: 0.8 });
      for (const [x, z] of [[-24, 20], [-30, 20]]) k.cyl(2.4, 2.6, '#e9e6de', x, 1.2, z, { r: 0.6 });
      // 開閉所・送電線・事務所・道路
      switchyard(k, 42, 6, 1.2);
      k.line([[50, 22], [62, 46], [74, 72], [88, 100], [100, 130]], hf, 7);
      hall(k, 8, 3, 5, -10, 1.2, 23, '#f4efe6', '#c46a4a', { tex: 'win', tw: 2 }); road(k, [[-82, 27], [62, 27], [64, 36]]); road(k, [[-14, 27], [-14, -24], [40, -24]]);
      k.scatterTrees(2600, 11, [-230, 230, -25, 230], hf, (x, z, y) => y > 1.8 && site(x, z) < 0.04, { s: 1.5 });
      return {
        cam: { c: [-6, 0, -6], look: [[-14, 3, -6], [14, 6, 4]], az: [150, 300], r: [150, 80], h: [92, 40] },
        labels: [
          { at: [-48, 3.8, -53], text: '石炭船<small>海外から石炭を運んでくる</small>', t: [2.9, 5.4], dx: 60, dy: -80 },
          { at: [-56, 4, -7], text: '貯炭場<small>石炭をためておく場所</small>', t: [4.0, 6.6], dx: -60, dy: -70 },
          { at: [22, 12.5, 0], text: 'ボイラーの建物<small>中で石炭を燃やし、蒸気をつくる</small>', t: [5.2, 7.7], dx: 70, dy: -80 },
        ],
      };
    },
  },

  // ───────── 玄海原子力発電所 ─────────
  genkai: {
    name: '玄海原子力発電所', place: '佐賀県玄海町', kind: '原子力発電所', out: '236万kW', col: '#c79bff',
    build(k) {
      const coast = (x) => -46 + 0.0055 * x * x + 3 * Math.sin(x * 0.05);
      const site = boxSite(-66, 40, -44, 16);
      const { hf, cf } = coastal({ coast, site, hillFrom: 34, hills: 22 });
      k.terrain(560, 200, hf, cf, { cz: 60 }); k.sea(1600, '#3d7d9e', 0.05);
      island(k, -160, -170, 40, 13, 2); island(k, 70, -230, 55, 18, 5); island(k, -70, -300, 28, 9, 9);
      breakwater(k, [[-58, -40], [-62, -58], [-40, -70], [-10, -66]]);
      breakwater(k, [[38, -30], [44, -52], [24, -64]]);
      // 1 号・2 号（運転を終えた小さめの原子炉）と 3 号・4 号
      const unit = (x, r, h, big) => {
        k.cyl(r, h, '#e9e4d9', x, 1.2, -6, { r: 0.55 });
        k.sphere(r, '#ece7dc', x, 1.2 + h, -6, { half: true, r: 0.5 });
        k.box(r * 3.2, 3.2, r * 2, '#dcdcd6', x, 1.2, -6 + r * 2.2, { tex: 'panel', tw: 3 });
        hall(k, big ? 14 : 11, big ? 5 : 4.2, big ? 7 : 6, x, 1.2, -23, '#f1f2f0', big ? '#3f72a8' : '#6d8aa6', { tex: 'louver' });
      };
      unit(-50, 2.6, 4.4, false); unit(-36, 2.6, 4.4, false); unit(-12, 3.4, 5.6, true); unit(10, 3.4, 5.6, true);
      k.cyl(0.4, 9, '#d7d8d6', -1, 1.2, 6, { rt: 0.32 }); k.cyl(0.36, 7.5, '#d7d8d6', -43, 1.2, 4, { rt: 0.3 });
      hall(k, 10, 3, 6, 30, 1.2, 4, '#f3efe6', '#b5684b', { tex: 'win', tw: 2 });
      for (const x of [-50, -36, -12, 10]) k.box(3, 0.6, 7, '#c9c5bb', x, 0.1, -32, { sharp: true });
      switchyard(k, 34, 14, 1.2, 3, 2);
      k.line([[40, 24], [54, 48], [70, 74], [84, 104]], hf, 7);
      road(k, [[-60, 16], [48, 16], [56, 30], [66, 60]]);
      k.scatterTrees(2400, 21, [-230, 230, -30, 230], hf, (x, z, y) => y > 1.8 && site(x, z) < 0.04, { s: 1.5 });
      return {
        cam: { c: [-18, 0, -12], look: [[-20, 3, -10], [-2, 5, -8]], az: [140, 285], r: [128, 58], h: [82, 32] },
        labels: [
          { at: [-12, 10.2, -6], text: '原子炉格納容器<small>この中に原子炉がある</small>', t: [2.9, 5.4], dx: -70, dy: -90 },
          { at: [10, 6.6, -23], text: 'タービン建屋<small>蒸気でタービンを回す</small>', t: [4.0, 6.6], dx: 70, dy: -50 },
          { at: [6, 0.4, -46], text: '海<small>海水で蒸気を冷やして水にもどす</small>', t: [5.2, 7.7], dx: -60, dy: -50 },
        ],
      };
    },
  },

  // ───────── 八丁原発電所（地熱） ─────────
  hatchobaru: {
    name: '八丁原発電所', place: '大分県九重町', kind: '地熱発電所', out: '11万kW', col: '#ff7b93',
    sky: ['#6aa3d8', '#b3d3ec', '#eef1ee'], fog: '#e6ece9', fogNear: 120, fogFar: 380,
    build(k) {
      const SY = 8, site = boxSite(-48, 46, -30, 36, 10);
      const hf = (x, z) => {
        const r = Math.hypot(x * 0.9, z);
        let y = SY + smooth(40, 170, r) * 48 * (0.4 + 0.9 * fbm(x * 0.01 + 5, z * 0.01 + 2));
        y += 3.5 * (fbm(x * 0.03, z * 0.03) - 0.4) * (1 - site(x, z));
        return lerp(y, SY, site(x, z));
      };
      const tan = C('#b7a25e'), gr = C('#8aa35a');
      const cf = (x, z, y, sl) => { let c = landColor(y, sl, 0, x, z, { noSand: true, grass: gr, forest: C('#557a3c'), f0: 14, f1: 30 });
        c = mix(c, tan, smooth(0.45, 0.7, noise(x * 0.04 + 9, z * 0.04)) * 0.6 * smooth(10, 20, y)); return mix(c, SITE, site(x, z)); };
      k.terrain(600, 200, hf, cf);
      // 発電所の建物（1 号・2 号）と冷却塔
      hall(k, 24, 6, 11, 0, SY, 0, '#eef0ef', '#5d7f99', { tex: 'win', tw: 4 });
      k.box(6, 4, 6, '#d9dcdc', -16, SY, -2, { tex: 'panel' });
      const tower = (x, z) => {
        k.box(18, 4.4, 7, '#c7cdd0', x, SY, z, { tex: 'louver' });
        for (let i = 0; i < 4; i++) {
          const fx = x - 6.75 + i * 4.5; k.cyl(1.5, 1.6, '#aeb6bb', fx, SY + 4.4, z, { rt: 1.7 });
          k.plume({ x: fx, y: SY + 6.2, z, seed: 30 + i + x, n: 24, life: 5.5, rise: 2.6, drift: 0.9, wind: [0.7, 0.5], size: 2.6, grow: 2.6, op: 0.82, spread: 1.0 });
        }
      };
      tower(-4, 17); tower(18, 17);
      // 気水分離器・地下から蒸気を運ぶパイプ・井戸
      for (const [x, z] of [[-30, -16], [-26, -22], [26, -20]]) { k.cyl(1.2, 4.5, '#cdd2d6', x, SY, z, { r: 0.4, m: 0.5 }); k.sphere(1.2, '#cdd2d6', x, SY + 4.5, z, { half: true, r: 0.4, m: 0.5 }); }
      const wells = [[-62, -50], [-80, -10], [-58, 30], [48, -56], [74, -30], [64, 40]];
      wells.forEach(([wx, wz], i) => {
        const tx = wx < 0 ? -28 : 26, tz = -18;
        const pts = []; for (let s = 0; s <= 10; s++) { const kk = s / 10; let x = lerp(wx, tx, kk), z = lerp(wz, tz, kk); if (s === 4 || s === 5) x += 3; pts.push([x, hf(x, z) + 1.1, z]); }
        k.pipe(pts, 0.45, '#d3d8dc', { r: 0.35, m: 0.6, tension: 0.0 });
        const y = hf(wx, wz); k.box(2.2, 1.2, 2.2, '#9fa7ad', wx, y, wz); k.cyl(0.8, 2.6, '#c2c8cc', wx + 1.6, y, wz, { r: 0.5 });
        k.plume({ x: wx + 1.6, y: y + 2.8, z: wz, seed: 60 + i, n: 12, life: 4, rise: 1.8, drift: 0.6, size: 1.2, grow: 2.2, op: 0.55, spread: 0.6 });
      });
      k.pipe([[-28, SY + 1.2, -18], [-20, SY + 1.2, -8], [-12, SY + 1.2, -4]], 0.6, '#d3d8dc', { r: 0.35, m: 0.6, tension: 0 });
      k.pipe([[26, SY + 1.2, -18], [16, SY + 1.2, -8], [10, SY + 1.2, -4]], 0.6, '#d3d8dc', { r: 0.35, m: 0.6, tension: 0 });
      hall(k, 9, 3, 6, -30, SY, 22, '#f2ede2', '#b45c48', { tex: 'win', tw: 2 });
      road(k, [[-60, 40], [-34, 28], [0, 30], [30, 32], [60, 60], [90, 70]], 1.4, (x, z) => hf(x, z));
      k.line([[30, 4], [52, 14], [76, 28], [100, 44], [126, 60]], hf, 7);
      k.scatterTrees(1300, 31, [-260, 260, -260, 260], hf, (x, z, y) => site(x, z) < 0.05 && y > SY + 3 && noise(x * 0.03, z * 0.03) > 0.45, { s: 1.6, pal: ['#4f7a3c', '#5c8644', '#3f6a36'] });
      return {
        cam: { c: [0, SY, 0], look: [[-2, SY + 4, 2], [4, SY + 4, 6]], az: [200, 345], r: [140, 70], h: [80, 34] },
        labels: [
          { at: [5, SY + 12, 17], text: '冷却塔<small>白く見えるのは湯気（水蒸気）</small>', t: [2.9, 5.4], dx: 70, dy: -60 },
          { at: [-48, 12, -30], text: '蒸気を運ぶパイプ<small>地下深くの井戸から取り出す</small>', t: [4.0, 6.6], dx: -60, dy: -70 },
          { at: [0, SY + 6.4, -5.5], text: '発電所の建物<small>蒸気でタービンを回す</small>', t: [5.2, 7.7], dx: 70, dy: -80 },
        ],
      };
    },
  },

  // ───────── 鹿児島七ツ島メガソーラー発電所（太陽光） ─────────
  nanatsujima: {
    name: '鹿児島七ツ島メガソーラー発電所', place: '鹿児島県鹿児島市', kind: '太陽光発電所', out: '7万kW', col: '#ffe45c',
    fogNear: 320, fogFar: 1500, shadow: 90,
    build(k) {
      // 埋め立て地（四角い島）を西の陸とつなぐ
      const site = boxSite(-58, 58, -52, 52, 2);
      const land = (x) => smooth(80, 100, -x);
      const hf = (x, z) => {
        const s = site(x, z), w = land(x);
        let y = lerp(-2.6, 1.0, Math.max(s, w));
        y += w * smooth(110, 200, -x) * 30 * (0.4 + fbm(x * 0.012, z * 0.012));
        return y;
      };
      const cf = (x, z, y, sl) => (site(x, z) > 0.5 ? C('#b4b2a4') : landColor(y, sl, 0, x, z));
      k.terrain(700, 220, hf, cf); k.sea(2400, '#3f81a3', 0.05);
      // 桜島（錦江湾の向こう岸）
      const sg = new THREE.ConeGeometry(190, 110, 64, 8, true), sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), t = Math.min(1, Math.hypot(x, z) / 190); sp.setY(i, -55 + 110 * Math.pow(1 - t, 1.6) + 9 * (fbm(x * 0.03, z * 0.03) - 0.5) - (Math.hypot(x + 18, z) < 14 ? 6 : 0)); }
      sg.computeVertexNormals();
      const sak = new THREE.Mesh(sg, mat('#5d6656', { r: 0.95, flat: true })); sak.position.set(430, 52, -380); k.scene.add(sak);
      k.plume({ x: 430, y: 106, z: -380, seed: 90, n: 20, life: 9, rise: 3.2, drift: 2.6, wind: [1, 0.3], size: 10, grow: 2.2, op: 0.55, spread: 3 });
      island(k, -40, -300, 40, 8, 3);
      // パネル：区画ごとに南向きの列
      const blocks = [];
      for (let bx = 0; bx < 6; bx++) for (let bz = 0; bz < 6; bz++) blocks.push([-47 + bx * 18.8, -46 + bz * 18.5]);
      const rows = []; for (const [bx, bz] of blocks) for (let r = 0; r < 7; r++) for (let s = 0; s < 3; s++) rows.push([bx - 6 + s * 6, bz - 7 + r * 2.3]);
      const pg = new THREE.BoxGeometry(5.8, 0.08, 1.5);
      const pm = new THREE.MeshStandardMaterial({ color: '#1f3566', roughness: 0.22, metalness: 0.45, envMapIntensity: 1.2 });
      const im = new THREE.InstancedMesh(pg, pm, rows.length), M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.28, 0, 0)), sc = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      rows.forEach(([x, z], i) => { v.set(x, 1.55, z); M.compose(v, q, sc); im.setMatrixAt(i, M); });
      im.castShadow = true; im.receiveShadow = true; k.scene.add(im);
      // パワーコンディショナの小屋・変電所・送電線
      for (const [bx, bz] of blocks) k.box(1.6, 1.3, 1.2, '#f2f2ee', bx + 8.2, 1.0, bz + 8.6, { r: 0.2 });
      for (let i = 0; i <= 6; i++) { road(k, [[-57, -55.5 + i * 18.5], [57, -55.5 + i * 18.5]], 0.9, () => 1.02); road(k, [[-56.4 + i * 18.8, -56], [-56.4 + i * 18.8, 55]], 0.9, () => 1.02); }
      switchyard(k, -76, -8, 1.0, 3, 3);
      k.line([[-70, 8], [-92, 18], [-120, 26], [-150, 36], [-180, 44]], hf, 6);
      hall(k, 6, 2.6, 4, -70, 1.0, -24, '#f4f0e6', '#c06b4c', { tex: 'win', tw: 2 });
      k.scatterTrees(1400, 41, [-330, -86, -330, 330], hf, (x, z, y) => y > 3, { s: 1.6 });
      return {
        cam: { c: [0, 0, 0], look: [[-4, 2, 0], [34, 14, -34]], az: [200, 318], r: [140, 66], h: [100, 30] },
        labels: [
          { at: [8.6, 2.2, -2.2], text: '太陽光パネル<small>約29万枚がならぶ</small>', t: [2.9, 5.4], dx: 70, dy: -80 },
          { at: [-29.6, 2.4, -28.9], text: 'パワーコンディショナ<small>直流の電気を交流に変える</small>', t: [4.0, 6.6], dx: -60, dy: -70 },
          { at: [430, 106, -380], text: '桜島<small>錦江湾の向こう岸</small>', t: [5.2, 7.7], dx: -60, dy: -40 },
        ],
      };
    },
  },

  // ───────── 新大分発電所（LNG 火力） ─────────
  shinoita: {
    name: '新大分発電所', place: '大分県大分市', kind: 'LNG火力発電所', out: '287.5万kW', col: '#ffd166',
    build(k) {
      const coast = (x) => -32 + 1.5 * Math.sin(x * 0.02);
      const site = boxSite(-100, 90, -34, 40);
      const { hf, cf } = coastal({ coast, site, hillFrom: 120, hills: 30, hillW: 90 });
      k.terrain(640, 200, hf, cf, { cz: 100 }); k.sea(1800, '#3c7a96', 0.05);
      island(k, 160, -260, 70, 20, 6); island(k, -200, -330, 60, 16, 2);
      // LNG 基地：タンクと LNG 船
      for (const [x, z] of [[-86, -14], [-72, -14], [-86, 2], [-72, 2], [-58, 2]]) { k.cyl(5.6, 3.8, '#f3f3ef', x, 1.2, z, { r: 0.45, seg: 40 }); k.sphere(5.6, '#f6f6f2', x, 5.0, z, { half: true, sy: 0.22, r: 0.45, seg: 40 }); }
      k.box(40, 1.6, 5, '#cfcac0', -70, -0.4, -44, { sharp: true }); k.box(5, 1.6, 12, '#cfcac0', -72, -0.4, -37, { sharp: true });
      const lng = k.ship(-70, -51, 30, 0, { hull: '#1f3f5e', deck: '#7c3a30' });
      for (let i = 0; i < 4; i++) { const px = -9.5 + i * 5.9;
        const s = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 16), mat('#f0f0ea', { r: 0.4 })); s.position.set(px, 3.2, 0); s.castShadow = true; lng.add(s);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 1.0, 28), mat('#f0f0ea')); c.position.set(px, 2.1, 0); lng.add(c); }
      k.pipe([[-72, 2.2, -42], [-72, 2.2, -20], [-58, 2.2, -10], [-34, 2.2, -10]], 0.5, '#c9cdd1', { r: 0.4, m: 0.5, tension: 0 });
      // 発電所：ガスタービン建屋＋排熱回収ボイラー＋高い煙突（3 つの系列）
      const series = (x0, n, sx) => {
        hall(k, n * 5 + 2, 3.6, 7, x0 + (n - 1) * 2.5, 1.2, -14, '#eef1f2', '#4d7fae', { tex: 'louver' });
        for (let i = 0; i < n; i++) k.box(3, 5, 8, '#d6dade', x0 + i * 5, 1.2, -4, { tex: 'panel', tw: 2 });
        k.box(n * 5, 1.6, 2, '#bfc5ca', x0 + (n - 1) * 2.5, 4.4, 2.2, { r: 0.3 });
        k.cyl(1.5, 20, '#dad8d2', sx, 1.2, 5, { rt: 1.1, r: 0.6 }); k.cyl(1.12, 0.9, '#6a6d70', sx, 20.6, 5, { rt: 1.1 });
      };
      series(-32, 6, -18); series(4, 4, 12); series(30, 4, 38);
      switchyard(k, 52, 12, 1.2, 4, 3);
      k.line([[60, 26], [74, 52], [86, 80], [100, 110], [112, 140]], hf, 7);
      hall(k, 10, 3, 6, -44, 1.2, 26, '#f3efe6', '#b5684b', { tex: 'win', tw: 2 });
      road(k, [[-100, 32], [88, 32]]); road(k, [[-40, 32], [-40, -26], [60, -26]]);
      for (let i = 0; i < 18; i++) hall(k, 6 + (i % 3) * 3, 2.5 + (i % 4), 5 + (i % 2) * 3, -150 + (i % 6) * 22 + (i > 11 ? 250 : 0), 1.2, 50 + Math.floor(i / 6) * 14 - (i > 11 ? 40 : 0), '#e4e1d8', ['#8a9aa8', '#b07258', '#6f8f7a'][i % 3], { tex: 'win', tw: 2 });
      k.scatterTrees(1800, 51, [-280, 280, 20, 300], hf, (x, z, y) => y > 2.2 && site(x, z) < 0.04, { s: 1.5 });
      return {
        cam: { c: [-20, 0, -10], look: [[-30, 3, -12], [4, 6, -6]], az: [160, 300], r: [165, 84], h: [95, 40] },
        labels: [
          { at: [-79, 6.4, -6], text: 'LNGタンク<small>−162℃の液体の天然ガスをためる</small>', t: [2.9, 5.4], dx: 70, dy: -80 },
          { at: [-71, 5.6, -51], text: 'LNG船<small>海外から天然ガスを運んでくる</small>', t: [4.0, 6.6], dx: -60, dy: -60 },
          { at: [-18, 21.4, 5], text: 'ガスタービンと煙突<small>ガスと蒸気、2つのタービンで発電</small>', t: [5.2, 7.7], dx: 70, dy: -40 },
        ],
      };
    },
  },

  // ───────── 上椎葉発電所（水力） ─────────
  kamishiiba: {
    name: '上椎葉発電所', place: '宮崎県椎葉村', kind: '水力発電所', out: '9万3,200kW', col: '#58b9f5',
    sky: ['#6ea7d9', '#b5d4ea', '#eef2ef'], fog: '#e4ebe8', fogNear: 110, fogFar: 360,
    build(k) {
      const WL = 14.2, mean = (z) => 6 * Math.sin(z * 0.018) + (z > 0 ? z * 0.08 : 0);
      const bed = (z) => (z > 0 ? 2 : 2 + z * 0.025);
      const hf = (x, z) => {
        const dx = Math.abs(x - mean(z)), wide = z > 0 ? 1 + z * 0.012 : 1;
        const y = bed(z) + 48 * Math.pow(smooth(0, 46 * wide, dx), 1.1) + 9 * fbm(x * 0.03, z * 0.03) * smooth(4, 20, dx);
        return y - (dx < 3 ? 1.2 : 0);
      };
      const cf = (x, z, y, sl) => (y < WL + 0.6 && z > -2 ? C('#a49b80') : landColor(y, sl, 0, x, z, { noSand: true, grass: C('#5f8a45'), forest: C('#3e6a34'), f0: 6, f1: 30 }));
      k.terrain(520, 220, hf, cf, { cz: 40 });
      // ダム湖と川
      const lake = new THREE.Mesh(new THREE.PlaneGeometry(400, 320).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f7f86', roughness: 0.15, envMapIntensity: 0.9 }));
      lake.position.set(0, WL, 160 - 1.0); lake.receiveShadow = true; k.scene.add(lake);
      const rg = new THREE.PlaneGeometry(14, 300, 1, 60).rotateX(-Math.PI / 2), rp = rg.attributes.position;
      for (let i = 0; i < rp.count; i++) { const z = rp.getZ(i) - 152; rp.setX(i, rp.getX(i) + mean(z)); rp.setZ(i, z); rp.setY(i, bed(z) - 0.25); }
      rg.computeVertexNormals();
      const river = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#4d8d8e', roughness: 0.2, envMapIntensity: 0.8 })); k.scene.add(river);
      // アーチ式ダム（上流側にふくらんだ弧）
      const R = 34, A = 0.48, s = new THREE.Shape();
      s.absarc(0, 0, R + 1.8, Math.PI / 2 - A, Math.PI / 2 + A, false); s.absarc(0, 0, R - 0.2, Math.PI / 2 + A, Math.PI / 2 - A, true);
      const dg = new THREE.ExtrudeGeometry(s, { depth: WL + 2.4, bevelEnabled: false, curveSegments: 48 });
      dg.rotateX(Math.PI / 2); dg.translate(0, WL + 2.4, 0);
      const dam = new THREE.Mesh(dg, mat('#d6d2c7', { r: 0.8 })); dam.position.set(mean(0), 0, -R); k.add(dam);
      const base = new THREE.Shape(); base.absarc(0, 0, R + 4, Math.PI / 2 - A * 0.55, Math.PI / 2 + A * 0.55, false); base.absarc(0, 0, R - 0.2, Math.PI / 2 + A * 0.55, Math.PI / 2 - A * 0.55, true);
      const bg = new THREE.ExtrudeGeometry(base, { depth: 6, bevelEnabled: false, curveSegments: 32 }); bg.rotateX(Math.PI / 2); bg.translate(0, 6.5, 0);
      const bm = new THREE.Mesh(bg, mat('#cfcabe', { r: 0.85 })); bm.position.copy(dam.position); k.add(bm);
      for (let i = -2; i <= 2; i++) { const a = Math.PI / 2 + i * 0.06; k.box(1.6, 1.2, 2.4, '#8e9499', mean(0) + Math.cos(a) * (R + 0.8), WL + 2.4, -R + Math.sin(a) * (R + 0.8), { ry: -a + Math.PI / 2, r: 0.2 }); }
      // 取水口 → 山の中のトンネル → 水圧鉄管 → 発電所
      k.cyl(1.2, 6, '#d9d6cc', -20, WL - 3, 18, { r: 0.7 });
      const px = (z) => -34 + z * 0.1; const pen = []; for (let i = 0; i <= 10; i++) { const z = lerp(-30, -58, i / 10); const x = lerp(px(-30), -13, i / 10); pen.push([x, hf(x, z) + 0.6, z]); }
      k.cyl(1.3, 3, '#cfcbc0', pen[0][0], pen[0][1] - 0.5, pen[0][2], { r: 0.7 });
      k.pipe(pen, 0.7, '#8a5a3c', { r: 0.5, m: 0.3, tension: 0.2 });
      const ph = [-11, hf(-11, -60), -60]; hall(k, 9, 4, 6, ph[0], ph[1] - 0.6, ph[2], '#eeeeea', '#4f7fa8', { tex: 'win', tw: 3 });
      k.box(4, 0.6, 7, '#c9c5bb', ph[0] + 6, ph[1] - 1.2, ph[2] - 2, { sharp: true });
      k.line([[-4, -70], [8, -92], [22, -120], [34, -150]], hf, 6);
      road(k, [[mean(0) - 16, 0], [mean(0) + 16, 0]], 1.2, () => WL + 2.45);
      k.scatterTrees(4200, 61, [-260, 260, -240, 300], hf, (x, z, y) => y > WL + 1.5 && Math.abs(x - mean(z)) > 8, { s: 1.0, tall: 1.9, pal: ['#2f5a33', '#3b6a3a', '#466f3c', '#2a5030'] });
      k.scatterTrees(900, 62, [-200, 200, -240, -6], hf, (x, z, y) => y > bed(z) + 2 && y < WL + 1.5, { s: 0.95, tall: 1.9 });
      return {
        cam: { c: [0, 14, -14], look: [[2, 12, -6], [-4, 11, -18]], az: [200, 335], r: [118, 88], h: [106, 86] },
        labels: [
          { at: [mean(0), WL + 3.4, 0.5], text: 'アーチ式ダム<small>高さ110m（1955年完成）</small>', t: [2.9, 5.4], dx: 70, dy: -70 },
          { at: [10, WL + 0.4, 46], text: 'ダム湖<small>高い所に水をためておく</small>', t: [4.0, 6.6], dx: -60, dy: -60 },
          { at: [ph[0], ph[1] + 4, ph[2]], text: '発電所<small>落ちてきた水で水車を回す</small>', t: [5.2, 7.7], dx: 70, dy: -70 },
        ],
      };
    },
  },

  // ───────── 北九州響灘洋上ウインドファーム（洋上風力） ─────────
  hibiki: {
    name: '北九州響灘洋上ウインドファーム', place: '福岡県北九州市若松区沖', kind: '洋上風力発電所', out: '22万kW', col: '#7fe0c3',
    fogNear: 160, fogFar: 620, shadow: 110,
    build(k) {
      const coast = (x) => 150 + 8 * Math.sin(x * 0.01);
      const site = boxSite(-200, 200, 150, 220, 4);
      const { hf, cf } = coastal({ coast, site, hillFrom: 110, hills: 34 });
      k.terrain(900, 220, hf, cf, { cz: 300 }); k.sea(3000, '#3a7a9b', 0.05);
      // 陸側：港の工場・倉庫・クレーン・変電所
      for (let i = 0; i < 16; i++) hall(k, 10 + (i % 3) * 4, 3 + (i % 4), 7 + (i % 2) * 5, -150 + i * 20, 1.2, 168 + (i % 3) * 14, '#e3e0d8', ['#7d93a6', '#a7705a', '#6f8d78', '#9aa2a8'][i % 4], { tex: 'win', tw: 3 });
      for (const x of [-40, -24]) { k.box(1, 9, 1, '#d2533f', x, 1.2, 156, { sharp: true }); k.box(1, 9, 1, '#d2533f', x + 6, 1.2, 156, { sharp: true }); k.box(1.2, 1, 16, '#d2533f', x + 3, 10, 150, { sharp: true }); }
      switchyard(k, 40, 164, 1.2, 3, 2);
      // 風車：ジャケット式基礎＋塔＋ナセル＋3 枚の羽根（25 基）
      const R = rng(8), rotors = [];
      const bladeShape = new THREE.Shape(); bladeShape.moveTo(0, -0.28); bladeShape.quadraticCurveTo(1.8, -0.5, 8.6, -0.05); bladeShape.lineTo(8.6, 0.05); bladeShape.quadraticCurveTo(1.8, 0.35, 0, 0.28);
      const bg = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.12, bevelEnabled: false, curveSegments: 12 });
      const turbine = (x, z, ph) => {
        const w0 = 2.4, w1 = 1.2, yb = -6, yt = 2.2;
        for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; k.pipe([[x + Math.cos(a) * w0, yb, z + Math.sin(a) * w0], [x + Math.cos(a) * w1, yt, z + Math.sin(a) * w1]], 0.16, '#f2c84b', { r: 0.6, seg: 4 }); }
        for (const y of [-1.5, 0.9]) { const w = lerp(w0, w1, (y - yb) / (yt - yb)); for (let i = 0; i < 4; i++) { const a0 = Math.PI / 4 + i * Math.PI / 2, a1 = a0 + Math.PI / 2; k.pipe([[x + Math.cos(a0) * w, y, z + Math.sin(a0) * w], [x + Math.cos(a1) * w, y + 1.2, z + Math.sin(a1) * w]], 0.09, '#f2c84b', { seg: 3 }); } }
        k.box(3.4, 0.6, 3.4, '#f2c84b', x, yt, z, { r: 0.2 });
        k.cyl(0.42, 11, '#f4f5f3', x, yt + 0.6, z, { rt: 0.26, r: 0.45 });
        const hub = new THREE.Group(); hub.position.set(x, yt + 11.8, z); k.scene.add(hub);
        const nac = new THREE.Mesh(new RoundedBoxGeometry(1.2, 1.2, 3, 2, 0.25), mat('#f4f5f3', { r: 0.4 })); nac.position.set(0, 0, 0.6); nac.castShadow = true; hub.add(nac);
        const rot = new THREE.Group(); rot.position.set(0, 0, -1.1); hub.add(rot);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), mat('#f4f5f3', { r: 0.4 })); nose.scale.z = 1.4; rot.add(nose);
        for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(bg, mat('#f7f8f6', { r: 0.4 })); bl.rotation.z = b * Math.PI * 2 / 3; bl.position.z = -0.06; bl.castShadow = true; rot.add(bl); }
        rotors.push({ rot, ph });
      };
      const pos = [];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) pos.push([-80 + c * 40 + (r % 2) * 14 + (R() - 0.5) * 6, -r * 38 + (R() - 0.5) * 6]);
      pos.forEach(([x, z]) => turbine(x, z, R() * 6.28));
      const near = pos[2];
      k.pipe([[near[0], -0.5, near[1]], [near[0] + 10, -0.4, 60], [30, -0.4, 120], [42, 1.3, 160]], 0.15, '#2f3439', { r: 0.6 });
      k.ship(near[0] + 16, near[1] - 12, 7, 0.7, { hull: '#24466b', deck: '#e6e8ea' });
      return {
        update(t) { for (const r of rotors) r.rot.rotation.z = r.ph + t * 1.2; },
        cam: { c: [near[0], 6, near[1] - 8], look: [[near[0], 10, near[1] - 10], [near[0] + 2, 12, near[1]]], az: [125, 250], r: [118, 52], h: [58, 16] },
        labels: [
          { at: [near[0], 14, near[1]], text: '風車<small>高さ約200m・25基がならぶ</small>', t: [2.9, 5.4], dx: 70, dy: -60 },
          { at: [near[0] - 1.8, 0.4, near[1] + 1.8], text: 'ジャケット式基礎<small>鉄骨を組んだ土台で海底に固定</small>', t: [4.0, 6.6], dx: -60, dy: -40 },
          { at: [46, 2.6, 166], text: '陸の変電所へ<small>海底ケーブルで電気を送る</small>', t: [5.2, 7.7], dx: 60, dy: -50 },
        ],
      };
    },
  },
};
