// The 3D stage: a cabinet of wrapped gifts in the snow, with one tree per team.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { VALUES } from './clues.js';

const COLS = 4, ROWS = 5, PX = 2.72, PY = 1.5, NW = 2.58, NH = 1.37, BASE = .3, DEPTH = 1.5;
const W = COLS * PX + .14, TOP = BASE + ROWS * PY + .14;
const TEAM = [new THREE.Color('#ff2a3c'), new THREE.Color('#4fb4ff')];
const BULB = [new THREE.Color('#ff4a4a'), new THREE.Color('#5cb8ff')];
const TEAM_GLASS = ['#c20d22', '#1c78d4'];
const cx = c => (c - (COLS - 1) / 2) * PX, cy = r => BASE + .07 + (ROWS - 1 - r + .5) * PY;
const ease = { out: t => 1 - (1 - t) ** 3, inOut: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 };

function ribbonStrip(pts, width) { // a flat satin band that follows a curve, its width along Z
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = 26, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const p = curve.getPoint(i / n), w = width * (.55 + .45 * Math.sin(Math.PI * i / n)); pos.push(p.x, p.y, p.z - w / 2, p.x, p.y, p.z + w / 2); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bowGeometry() {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(ribbonStrip([[0, 0, 0], [s * .16, .17, .02], [s * .34, .2, .04], [s * .37, .08, .06], [s * .2, .01, .06], [0, .01, .04]], .17));
    const up = ribbonStrip([[0, .02, 0], [s * .08, .2, 0], [s * .2, .29, 0], [s * .25, .17, .02], [s * .1, .05, .03], [0, .02, .02]], .13); up.rotateY(s * .5); parts.push(up);
    parts.push(ribbonStrip([[0, 0, .05], [s * .12, .01, .13], [s * .2, -.09, .2], [s * .26, -.26, .21]], .15));
  }
  const g = mergeGeometries(parts), knot = new THREE.SphereGeometry(.075, 14, 10); knot.scale(1.1, .85, 1.2); knot.translate(0, .035, .05); knot.deleteAttribute('uv');
  return mergeGeometries([g, knot]);
}
function snowRidge(len, depth, h, seed) {
  const R = T.rng(seed), nx = 90, nv = 12, pos = [], idx = [], ph = [R() * 9, R() * 9, R() * 9];
  for (let i = 0; i <= nx; i++) { const u = i / nx, x = (u - .5) * len, cap = Math.min(1, Math.min(u, 1 - u) * 14) ** .5, H = h * cap * (1 + .22 * Math.sin(x * 1.7 + ph[0]) + .12 * Math.sin(x * 4.1 + ph[1]) + .06 * Math.sin(x * 9 + ph[2]));
    for (let j = 0; j <= nv; j++) { const a = Math.PI * j / nv; pos.push(x, Math.sin(a) ** .7 * H - (j === 0 ? .05 * (1 + Math.sin(x * 5 + ph[1])) : 0), Math.cos(a) * depth / 2 * (.96 + .04 * Math.sin(x * 6))); if (i < nx && j < nv) { const k = i * (nv + 1) + j; idx.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function starGeometry(r) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelThickness: .09, bevelSize: .05, bevelSegments: 3 }); g.center(); return g; }

// Graphics cost levels. 0 full: bloom, soft edges, shadows. 1: same at normal sharpness. 2: no bloom.
// Medium is the full look (level 1) drawn at 810 lines, for consoles and TVs that can't hold full size.
// 3: no shadows, 720 lines, simpler materials and trees. 4: 540 lines. TVs start at 3.
const CAP = [0, 0, 900, 720, 540];
export function createScene(el, { categories, calm, mode = 'auto', onlost }) {
  const ua = navigator.userAgent, TV = /Xbox|PlayStation|Nintendo|Tizen|SMART-TV|SmartTV|Web0S|WebOS|NetCast|HbbTV|BRAVIA|GoogleTV|Android TV|AFT[A-Z]|CrKey|Roku|VIDAA/i.test(ua), phone = /Android|iPhone|iPad|Mobile/i.test(ua);
  const q = new URLSearchParams(location.search).get('q');
  let level = q === 'low' ? 4 : mode === 'high' ? 0 : mode === 'medium' ? 1 : mode === 'lite' ? 3 : TV ? 3 : phone ? 1 : 0, locked = mode !== 'auto' || q === 'low';
  const low = level >= 3; // decided once: what gets built
  const Phys = low ? class extends THREE.MeshStandardMaterial { constructor(o) { const { clearcoat, clearcoatRoughness, sheen, sheenRoughness, ...r } = o; super(r); } } : THREE.MeshPhysicalMaterial;
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: !low, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  let dpr = 1;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#1b3059', 32, 74);
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 160);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .55, 1.05);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  // ---- light: warm on the cabinet, cold from the night
  { const e = new THREE.Scene(); e.background = new THREE.Color('#0a1530').multiplyScalar(.9);
    const box = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    box('#ffd9a0', 9, 5, 2.2, -3, 5, 6); box('#ffe8c8', 5, 2, 5, 7, 2, 5); box('#7fa8ff', 3, 6, 5, -8, 3, -2); box('#fff', 14, .5, .5, 2, 3, 7); box('#ffb765', 10, .4, .4, -1, 1, 8); box('#48639c', 1, 20, 20, 0, -8, 0);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .62; }
  const keyL = new THREE.DirectionalLight('#ffeedb', 2.1); keyL.position.set(-7, 15, 17); keyL.target.position.set(0, 4, 0); keyL.castShadow = level < 3; keyL.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); keyL.shadow.bias = -.0006; keyL.shadow.normalBias = .02; keyL.shadow.radius = 5;
  Object.assign(keyL.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 5, far: 45 }); scene.add(keyL, keyL.target);
  const moonL = new THREE.DirectionalLight('#6f97ff', 1.7); moonL.position.set(14, 12, -8); scene.add(moonL);
  scene.add(new THREE.HemisphereLight('#ffd9b0', '#6a4a3a', .55));

  // ---- night, moon, ground
  const skyM = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ map: T.sky(), fog: false, toneMapped: false })); skyM.position.set(0, 33, -62); scene.add(skyM);
  const glowT = T.glow();
  const sprite = (color, s, x, y, z, o = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(s); m.position.set(x, y, z); scene.add(m); return m; };
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fdf3dc').multiplyScalar(1.5), fog: false })); moon.position.set(19, 43, -60); scene.add(moon); sprite('#8fb0ff', 22, 19, 43, -59.5, .4);
  { const g = new THREE.PlaneGeometry(130, 140, 130, 120); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 30, far = THREE.MathUtils.smoothstep(-p.getZ(i) - 12, 22, 52); p.setY(i, Math.sin(x * .5 + z * .3) * .1 + Math.sin(x * 1.3 - z * .8) * .04 + far * (1.2 + Math.sin(x * .13) * 1.1)); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#c3d4f0', roughness: .92 })); m.position.set(0, 0, 12); m.receiveShadow = true; scene.add(m); }

  // ---- cabinet
  const lac = T.lacquer(); const green = new THREE.MeshStandardMaterial({ color: '#063a2e', roughness: .5, roughnessMap: lac, bumpMap: lac, bumpScale: .6, metalness: .05 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: 1, roughness: .28 }), snowMat = new THREE.MeshStandardMaterial({ color: '#e6effc', roughness: .85, emissive: '#5f7fb8', emissiveIntensity: .22 });
  const box = (w, h, d, x, y, z, m, cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  const zc = -DEPTH / 2 + .75, front = .78, HEAD = 1.02, FR = .62;
  for (let i = 0; i <= COLS; i++) { const x = -W / 2 + .07 + i * PX; box(.14, ROWS * PY + .14, DEPTH, x, BASE + (ROWS * PY + .14) / 2, zc, green); box(.05, ROWS * PY + .14, .03, x, BASE + (ROWS * PY + .14) / 2, front, brass, false); }
  for (let i = 0; i <= ROWS; i++) { const y = BASE + .07 + i * PY; box(W, .13, DEPTH, 0, y, zc, green); box(W, .045, .035, 0, y, front, brass, false); }
  for (const s of [-1, 1]) box(.3, TOP + HEAD + FR, DEPTH + .1, s * (W / 2 + .13), (TOP + HEAD + FR) / 2, zc, green);
  box(W + .9, .3, DEPTH + .5, 0, .15, zc, green); box(W, HEAD + FR, DEPTH, 0, TOP + (HEAD + FR) / 2, zc - .06, green);
  box(W + 1, .2, DEPTH + .55, 0, TOP + HEAD + FR + .1, zc, green); box(W + 1.02, .05, .04, 0, TOP + HEAD + FR + .03, front + .27, brass, false);
  { const r = new THREE.Mesh(snowRidge(W + 1.25, DEPTH + .8, .42, 3), snowMat); r.position.set(0, TOP + HEAD + FR + .19, zc); r.castShadow = r.receiveShadow = true; scene.add(r); }
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(7.4, .54), new THREE.MeshStandardMaterial({ map: T.frieze(), transparent: true, roughness: .4, emissive: '#fff', emissiveIntensity: .55 })); f.material.emissiveMap = f.material.map; f.position.set(0, TOP + HEAD + FR / 2 - .1, front - .05); scene.add(f); }
  categories.forEach((c, i) => { box(PX - .2, HEAD - .1, .1, cx(i), TOP + HEAD / 2, front - .08, brass); const m = new THREE.Mesh(new THREE.PlaneGeometry(PX - .28, HEAD - .18), new THREE.MeshStandardMaterial({ map: T.plaque(c.name), roughness: .6 })); m.position.set(cx(i), TOP + HEAD / 2, front - .025); m.receiveShadow = true; scene.add(m); });

  // ---- fairy lights on the cabinet
  const warm = new THREE.Color('#ffc36b'), bulbs = [];
  { const y0 = TOP + HEAD + FR + .13, z = front + .34, n = 7, span = (W + .8) / n, wire = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) { const u = k / 8, p = new THREE.Vector3(-(W + .8) / 2 + (i + u) * span, y0 - Math.sin(u * Math.PI) * .13, z); wire.push(p); bulbs.push(p.clone().add(new THREE.Vector3(0, -.06, 0))); }
    for (const s of [-1, 1]) for (let k = 0; k < 24; k++) bulbs.push(new THREE.Vector3(s * (W / 2 + .13) + Math.sin(k * 1.6) * .1, TOP + HEAD + .4 - k * .385, front + .1));
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 300, .013, 5), new THREE.MeshStandardMaterial({ color: '#10261d' })); scene.add(t); }
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length); const M = new THREE.Matrix4(), C = new THREE.Color();
  bulbs.forEach((p, i) => { bulbMesh.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)); bulbMesh.setColorAt(i, warm); }); scene.add(bulbMesh);

  // ---- gifts
  const giftG = new RoundedBoxGeometry(2.06, .98, .95, 3, .035), bowG = bowGeometry(), backT = T.nicheBack();
  const nums = { gold: VALUES.map(v => T.numeral(v, 'gold')), red: VALUES.map(v => T.numeral(v, 'red')) };
  const satin = T.PAPERS.map(p => new Phys({ color: p.ribbon, roughness: .34, sheen: .6, sheenRoughness: .4, side: 2, clearcoat: .3 }));
  const cells = [], R = T.rng(77);
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(NW, NH), new THREE.MeshBasicMaterial({ map: backT })); back.position.set(cx(c), cy(r), zc - DEPTH / 2 + .12); scene.add(back);
    const g = new THREE.Group(), pt = T.paper(c, r), p = T.PAPERS[c];
    const b = new THREE.Mesh(giftG, new Phys({ map: pt.map, roughnessMap: pt.rough, roughness: 1, clearcoat: .35, clearcoatRoughness: .3 }));
    const band = new THREE.Mesh(new RoundedBoxGeometry(.24, .995, .965, 2, .035), satin[c]); band.position.x = -.7;
    const bow = new THREE.Mesh(bowG, satin[c]); bow.position.set(-.7, .495, .16); bow.rotation.y = (R() - .5) * .5; bow.scale.setScalar(1.02);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(1.42, .71), new THREE.MeshStandardMaterial({ map: nums[p.num][r], transparent: true, roughness: .35, emissive: '#fff', emissiveMap: nums[p.num][r], emissiveIntensity: p.num === 'gold' ? .5 : .12 })); num.position.set(.23, 0, .482);
    for (const m of [b, band, bow]) { m.castShadow = true; m.receiveShadow = true; }
    g.add(b, band, bow, num); const home = { x: cx(c) + (R() - .5) * .08, y: cy(r) - NH / 2 + .5, z: .1, ry: (R() - .5) * .13 }; g.position.set(home.x, home.y, home.z); g.rotation.y = home.ry; scene.add(g);
    // the bauble left behind for the team that got it
    const ball = new THREE.Group(), glass = new THREE.Mesh(new THREE.SphereGeometry(.4, 40, 28), new Phys({ color: '#fff', metalness: .55, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.7 })); glass.position.y = -.72; glass.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.075, .09, .1, 16), brass); cap.position.y = -.29; const th = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .26, 5), brass); th.position.y = -.12; ball.add(glass, cap, th); ball.position.set(cx(c), cy(r) + NH / 2, .15); ball.visible = false; scene.add(ball);
    cells.push({ c, r, g, home, back, ball, glass, hover: 0, want: 0, swing: 0, lit: 1, litTo: 1 });
  }
  const at = (c, r) => cells[c * ROWS + r];

  // ---- trees
  const branchT = T.branch(), branchG = (() => { const mk = rx => { const g = new THREE.PlaneGeometry(1, .56, 4, 1); g.translate(.5, 0, 0); g.rotateX(rx); return g; }; const g = mergeGeometries([mk(-.35), mk(-1.35)]), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) - p.getX(i) ** 2 * .22); n.setXYZ(i, .62, .78, 0); } return g; })();
  const firMat = new THREE.MeshStandardMaterial({ map: branchT, alphaTest: .42, side: 2, roughness: .85 });
  // both faces of a branch card should catch light the same way
  firMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;'); };
  const far = [[-14, -9, 9], [13.5, -10, 10], [-20, -16, 11], [21, -17, 12], [-9, -17, 9.5], [9, -19, 10], [-28, -22, 12], [30, -24, 13], [2, -25, 10], [-15, -27, 12], [17, -29, 12]];
  const firs = [{ x: -8.05, z: -.9, h: 8.2, r: 2.15, n: low ? 620 : 1150 }, { x: 8.05, z: -.9, h: 8.2, r: 2.15, n: low ? 620 : 1150 }, ...far.map(([x, z, h]) => ({ x, z, h, r: h * .27, n: low ? 160 : 420, far: true }))];
  { const total = firs.reduce((a, f) => a + f.n, 0), im = new THREE.InstancedMesh(branchG, firMat, total), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), RR = T.rng(5); let k = 0;
    for (const f of firs) { for (let i = 0; i < f.n; i++) { const t = 1 - Math.sqrt(1 - i / f.n * .985), y = .35 + t * f.h, rad = f.r * (1 - t) ** .88 + .1, len = rad * (.8 + RR() * .4) + (f.far ? .25 : .14); e.set(0, i * 2.39996 + RR() * .4, -.12 - RR() * .3 + t * .75); q.setFromEuler(e); v.set(f.x, y, f.z); if (low && !f.far) s.set(len * 1.1, Math.max(.9, len * 1.15), Math.max(.95, len * 1.2)); else s.set(len, Math.max(.7, len * .9), Math.max(.75, len * .95)); im.setMatrixAt(k, M.compose(v, q, s)); const sh = f.far ? .5 + RR() * .25 : 1 + RR() * .4; im.setColorAt(k++, C.setRGB(sh, sh, sh * 1.04)); }
      const core = new THREE.Mesh(new THREE.ConeGeometry(f.r * .5, f.h * .93, 12), new THREE.MeshStandardMaterial({ color: '#1d4034', roughness: 1 })); core.position.set(f.x, .3 + f.h * .465, f.z); scene.add(core); }
    im.frustumCulled = false; im.receiveShadow = !low; scene.add(im); }
  const LIT = 130, trees = [0, 1].map(t => {
    const f = firs[t], at = [], m = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), LIT), RR = T.rng(11 + t);
    for (let i = 0; i < LIT; i++) { const k = .25 + .73 * (1 - Math.sqrt(1 - i / LIT)), y = .75 + k * (f.h - .7), a = Math.PI / 2 + Math.sin(i * 2.4) * 1.5 + (RR() - .5) * .3, rad = (f.r * (1 - k) ** .88 + .12) * 1.16; at.push([f.x + Math.cos(a) * rad, y - rad * .12, f.z + Math.sin(a) * rad]); m.setColorAt(i, C.set('#fff')); } m.frustumCulled = false; scene.add(m);
    const bm = [new Phys({ color: TEAM_GLASS[t], metalness: .6, roughness: .14, clearcoat: 1, envMapIntensity: 1.5 }), brass]; for (let i = 0; i < 26; i++) { const k = 1 - Math.sqrt(1 - (i + .4) / 26 * .93), a = Math.PI / 2 + Math.sin(i * 4.1 + t) * 1.5, rad = f.r * (1 - k) ** .88 + .08, b = new THREE.Mesh(new THREE.SphereGeometry(.13 + RR() * .06, 20, 14), bm[i % 3 === 2 ? 1 : 0]); b.position.set(f.x + Math.cos(a) * rad, .7 + k * (f.h - .7) - rad * .16, f.z + Math.sin(a) * rad); scene.add(b); }
    const star = new THREE.Mesh(starGeometry(.42), new THREE.MeshStandardMaterial({ color: '#e0ac4c', metalness: .9, roughness: .3, emissive: '#ffcf70', emissiveIntensity: .12 })); star.position.set(f.x, f.h - .1, f.z + .25); scene.add(star);
    const lamp = new THREE.PointLight(TEAM[t], 0, 9, 1.6); lamp.position.set(f.x, 3.2, 3.2); scene.add(lamp);
    return { m, at, star, lamp, halo: sprite(TEAM[t], 5, f.x, f.h - .1, f.z + .6, 0), frac: 0, to: 0, starTo: .12, pulse: 0 };
  });

  // ---- falling snow
  const SN = low ? 500 : 1500, snowU = { t: { value: 0 }, px: { value: 1 }, map: { value: glowT } };
  { const g = new THREE.BufferGeometry(), p = new Float32Array(SN * 3), a = new Float32Array(SN * 2), RR = T.rng(31); for (let i = 0; i < SN; i++) { p[i * 3] = (RR() - .5) * 44; p[i * 3 + 1] = RR() * 26; p[i * 3 + 2] = -26 + RR() ** 1.5 * 36; a[i * 2] = RR() * 6.28; a[i * 2 + 1] = .5 + RR(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: snowU, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 a; uniform float t, px; varying float o; void main(){ vec3 p=position; p.y=mod(p.y-t*(.55+a.y*.6),26.)-1.; p.x+=sin(t*.5*a.y+a.x)*.7; p.z+=cos(t*.4*a.y+a.x)*.4; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(px*(.05+a.y*.055)/-v.z, px*.0045); o=.45+.5*fract(a.y*7.); }',
      fragmentShader: 'uniform sampler2D map; varying float o; void main(){ float g=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vec3(.86,.92,1.)*.95, g*o); }' })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }

  // ---- unwrapping: dimmer, torn paper, gold sparks, flash
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshBasicMaterial({ color: '#040a1a', transparent: true, opacity: 0, depthWrite: false, fog: false })); dim.position.set(0, 5, 6.5); dim.renderOrder = 6; dim.visible = false; scene.add(dim);
  const flash = sprite('#ffd694', 1, 0, 5, 13.2, 0); flash.renderOrder = 8;
  const SH = 170, shreds = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .13), new THREE.MeshStandardMaterial({ side: 2, roughness: .5 }), SH), sp = []; shreds.visible = false; shreds.frustumCulled = false; for (let i = 0; i < SH; i++) { sp.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1 }); shreds.setColorAt(i, C.set('#fff')); } scene.add(shreds);
  const GO = 110, goldG = new THREE.BufferGeometry(); goldG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GO * 3), 3)); const goldM = new THREE.PointsMaterial({ map: glowT, color: new THREE.Color('#ffcb66').multiplyScalar(2.2), size: .2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), gold = new THREE.Points(goldG, goldM), gv = Array.from({ length: GO }, () => new THREE.Vector3()); gold.visible = false; gold.frustumCulled = false; gold.renderOrder = 9; scene.add(gold);
  let burstAge = 99;
  function burst(pos, colors, power = 1) {
    burstAge = 0; shreds.visible = gold.visible = true;
    sp.forEach((s, i) => { s.p.set(pos.x + (Math.random() - .5) * 2, pos.y + (Math.random() - .5), pos.z + (Math.random() - .5) * .6); const a = Math.random() * 6.28, q = (1.5 + Math.random() * 5) * power; s.v.set(Math.cos(a) * q, Math.sin(a) * q * .8 + 2, (Math.random() - .35) * 3); s.w.set(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4); s.s = .5 + Math.random() * 1.2; shreds.setColorAt(i, C.set(colors[i % colors.length])); }); shreds.instanceColor.needsUpdate = true;
    const g = goldG.attributes.position; gv.forEach((v, i) => { g.setXYZ(i, pos.x, pos.y, pos.z); const a = Math.random() * 6.28, q = (2 + Math.random() * 7) * power; v.set(Math.cos(a) * q, Math.sin(a) * q, Math.random() * 2); });
  }

  // ---- tweens and camera
  const tw = new Set(); const tween = (d, fn, e = ease.inOut) => new Promise(res => { if (calm) d = Math.min(d, .25); tw.add({ t0: performance.now(), d: d * 1000, fn, e, res }); fn(e(0)); });
  const view = { k: 0, half: 5.4, y: 5 }, mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let vw = 1, vh = 1; const DIST = h => h / Math.tan(12 * Math.PI / 180);
  function place(k = view.k, sway = true) { // k: 0 = title sky, 1 = board
    const lift = (1 - k) * 8.4, d = DIST(view.half); camera.position.set(sway ? mouse.sx * .55 : 0, view.y + lift * .55 + (sway ? mouse.sy * .25 : 0), d - (1 - k) * 1); camera.lookAt(sway ? mouse.sx * .1 : 0, view.y + lift, 0); camera.updateMatrixWorld();
  }
  function resize() {
    vw = innerWidth; vh = innerHeight; const a = vw / vh; view.wide = a >= 1.25; view.half = view.wide ? Math.max(5.32, 9.55 / a) : Math.max(5.6, 6.35 / a); view.y = view.wide ? 5.03 + (view.half - 5.32) * .25 : 5.1 - (view.half - 5.4) * .32;
    scene.fog.near = DIST(view.half) + 7; scene.fog.far = DIST(view.half) + 49; camera.aspect = a; camera.updateProjectionMatrix(); dpr = Math.min(devicePixelRatio || 1, level ? 1 : 2); const cap = mode === 'medium' ? 810 : CAP[level]; if (cap) dpr = Math.min(dpr, cap / vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); if (level < 2) { composer.setPixelRatio(dpr); composer.setSize(vw, vh); } snowU.px.value = vh * dpr / Math.tan(12 * Math.PI / 180) * .6; place();
  }
  addEventListener('resize', () => { resize(); api.onresize?.(); }); addEventListener('pointermove', e => { mouse.x = e.clientX / vw * 2 - 1; mouse.y = -(e.clientY / vh * 2 - 1); });

  // the device dropped the 3D picture (too heavy for it): hand over so the page can come back lighter
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; if (onlost) onlost(level); });
  let last = performance.now(), acc = 0, cnt = 0, skip = 2, running = true;
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame); const real = (now - last) / 1000, dt = Math.min(real, .05); last = now; snowU.t.value += dt * (calm ? .3 : 1); const t = snowU.t.value;
    // step quality down on slow machines instead of stuttering
    // too slow for a second or so: step down one level, and never back up
    if (!locked && !document.hidden && real < .5) { acc += real; if (++cnt >= 30) { if (skip) skip--; else if (acc / cnt > .04 && level < 4) { level++; skip = 2; keyL.castShadow = level < 3; resize(); } acc = cnt = 0; } }
    for (const w of [...tw]) { const k = Math.min(1, (now - w.t0) / w.d); w.fn(w.e(Math.max(0, k))); if (k >= 1) { tw.delete(w); w.res(); } }
    if (!calm) { mouse.sx += (mouse.x - mouse.sx) * .04; mouse.sy += (mouse.y - mouse.sy) * .04; } place();
    bulbs.forEach((p, i) => bulbMesh.setColorAt(i, C.copy(warm).multiplyScalar(1.6 + 1.1 * Math.sin(t * 1.7 + i * 2.4)))); bulbMesh.instanceColor.needsUpdate = true;
    for (const c of cells) {
      c.hover += (c.want - c.hover) * Math.min(1, dt * 11); if (!c.busy) { c.g.position.z = c.home.z + c.hover * .55; c.g.rotation.y = c.home.ry * (1 - c.hover) + c.hover * Math.sin(t * 3) * .035; c.g.rotation.x = -c.hover * .05; }
      c.lit += (c.litTo - c.lit) * Math.min(1, dt * 5); c.back.material.color.setScalar(c.lit + c.hover * .7); if (c.ball.visible) { c.swing *= Math.exp(-dt * .9); c.ball.rotation.z = Math.sin(t * 4.2) * (c.swing + .018); c.ball.rotation.y = t * .3; } }
    trees.forEach((q, n) => { q.frac += (q.to - q.frac) * Math.min(1, dt * 1.8); q.pulse *= Math.exp(-dt * 1.5); for (let i = 0; i < LIT; i++) { const on = THREE.MathUtils.clamp(q.frac * LIT - i, 0, 1); if (on) C.copy(i % 4 === 3 ? warm : BULB[n]).multiplyScalar(on * (i % 4 === 3 ? .7 : 1) * (3.2 + 1.3 * Math.sin(t * 2 + i * 1.9) + q.pulse * 4)); q.m.setColorAt(i, C); q.m.setMatrixAt(i, M.makeScale(on, on, on).setPosition(...q.at[i])); } q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor.needsUpdate = true; q.lamp.intensity = q.frac * 40 + q.pulse * 30; const e = q.star.material; e.emissiveIntensity += (q.starTo - e.emissiveIntensity) * Math.min(1, dt * 3); q.star.rotation.y = q.starTo > 1 ? t * .9 : 0; q.halo.material.opacity = Math.min(.9, e.emissiveIntensity * .28); });
    if (burstAge < 6) { burstAge += dt; const g = goldG.attributes.position; sp.forEach((s, i) => { s.v.multiplyScalar(Math.exp(-dt * 1.5)); s.v.y -= dt * 3.4; s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt; M.makeRotationFromEuler(s.r).scale(new THREE.Vector3(s.s, s.s, s.s)).setPosition(s.p); shreds.setMatrixAt(i, M); }); shreds.instanceMatrix.needsUpdate = true; gv.forEach((v, i) => { v.multiplyScalar(Math.exp(-dt * 2)); v.y -= dt * 1.2; g.setXYZ(i, g.getX(i) + v.x * dt, g.getY(i) + v.y * dt, g.getZ(i) + v.z * dt); }); g.needsUpdate = true; goldM.opacity = Math.max(0, 1 - burstAge / 1.8); if (burstAge >= 6) shreds.visible = gold.visible = false; }
    if (level < 2) composer.render(); else renderer.render(scene, camera);
  }

  const setBall = (c, winner) => { c.ball.visible = winner >= 0; if (winner >= 0) c.glass.material.color.set(TEAM_GLASS[winner]); };
  const api = {
    onresize: null, start() { resize(); requestAnimationFrame(frame); },
    toBoard: (d = 2.6) => tween(d, k => { view.k = k; }), toTitle: () => tween(1.6, k => { view.k = 1 - k; }),
    hover(c, r, on) { at(c, r).want = on ? 1 : 0; },
    sync(state) { for (const c of cells) { const k = `${c.c}-${c.r}`, used = k in state.cells; c.busy = false; c.g.visible = !used; c.g.position.set(c.home.x, c.home.y, c.home.z); c.g.rotation.set(0, c.home.ry, 0); c.g.scale.setScalar(1); setBall(c, used ? state.cells[k] : -1); c.litTo = used ? (state.cells[k] < 0 ? .1 : .42) : 1; } this.scores(state); if (!this.synced) { this.synced = true; trees.forEach(q => { q.frac = q.to; q.pulse = 0; }); } },
    scores(state) { trees.forEach((q, i) => { const to = THREE.MathUtils.clamp(state.scores[i] / 2500, 0, 1); if (to > q.to) q.pulse = 1; q.to = to; }); },
    stars(w) { trees.forEach((q, i) => { q.starTo = w === i ? 3.2 : .12; }); },
    rect(c, r) { place(1, false); const v = new THREE.Vector3(), p = (x, y) => { v.set(x, y, .6).project(camera); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh]; }, [x0, y0] = p(cx(c) - NW / 2, cy(r) + NH / 2), [x1, y1] = p(cx(c) + NW / 2, cy(r) - NH / 2); place(); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; },
    async open(c, r) {
      const q = at(c, r), g = q.g, a = g.position.clone(), ry = g.rotation.y, z = DIST(view.half) - 14, b = new THREE.Vector3(0, view.y - .1, z), s = Math.min(1.5, vw / vh * .95); q.busy = true; q.want = 0; dim.visible = true; dim.position.y = view.y; dim.position.z = Math.min(6.5, z - 2);
      await tween(.95, k => { g.position.lerpVectors(a, b, k); g.position.y += Math.sin(k * Math.PI) * .7; g.position.z = a.z + (b.z - a.z) * k; g.rotation.y = ry + k * Math.PI * 2 - ry * k; g.rotation.x = Math.sin(k * Math.PI) * .35; g.scale.setScalar(1 + (s - 1) * k); dim.material.opacity = k * .72; });
      await tween(.38, k => { g.rotation.z = Math.sin(k * 26) * .05 * k; g.scale.setScalar(s * (1 + k * .07)); }, x => x);
      g.visible = false; g.rotation.z = 0; if (!calm) burst(b, [...T.PAPERS[c].shred, '#f7d27c']); flash.position.set(0, b.y, b.z + .6); q.litTo = .1; q.lit = .1;
      tween(.7, k => { flash.scale.setScalar(3 + k * 13); flash.material.opacity = (1 - k) * (calm ? .3 : .95); }, ease.out);
    },
    async close(c, r, winner) { const q = at(c, r); setBall(q, winner); q.litTo = winner >= 0 ? .42 : .1; q.swing = .5; const y = cy(r) + NH / 2; await Promise.all([tween(.6, k => { dim.material.opacity = (1 - k) * .72; }), winner >= 0 && tween(.7, k => { q.ball.scale.setScalar(Math.max(.001, k)); q.ball.position.y = y; }, ease.back)]); dim.visible = false; q.busy = false; },
    cheer(w) { const f = firs[w]; burst(new THREE.Vector3(f.x * .8, 6, 4), [TEAM_GLASS[w], '#ffd27a', '#fff']); },
    get quality() { return { dpr, level, TV }; },
  };
  return api;
}
