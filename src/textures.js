// Every texture is painted here on a canvas, so nothing has to be downloaded.
import * as THREE from 'three';
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export const PAPERS = [ // one paper per category
  { base: '#a30d20', ink: '#cf3a3f', num: 'gold', ribbon: '#f0dcae', shred: ['#c01c2c', '#e2545a', '#f0dcae'] },
  { base: '#04644a', ink: '#1a8e69', num: 'gold', ribbon: '#d8283a', shred: ['#0f7552', '#39a77c', '#d8283a'] },
  { base: '#0f3aa8', ink: '#2f62dc', num: 'gold', ribbon: '#dfe6f2', shred: ['#2347a0', '#5b7fd6', '#dfe6f2'] },
  { base: '#efe2c6', ink: '#dcc290', num: 'red', ribbon: '#b01526', shred: ['#f3e8d0', '#dcb765', '#b01526'] },
];
function star(g, x, y, r, n = 5, k = .42) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
function flake(g, x, y, r) { g.lineWidth = r * .13; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const q of [.45, .72]) { g.moveTo(0, -r * q); g.lineTo(r * .24, -r * (q + .22)); g.moveTo(0, -r * q); g.lineTo(-r * .24, -r * (q + .22)); } g.stroke(); g.restore(); } }
export function paper(col, row) {
  const p = PAPERS[col], W = 640, H = 360, [c, g] = canvas(W, H), [rc, rg] = canvas(W, H);
  g.fillStyle = p.base; g.fillRect(0, 0, W, H); rg.fillStyle = '#909090'; rg.fillRect(0, 0, W, H);
  for (const [k, ink] of [[g, p.ink], [rg, '#383838']]) {
    k.fillStyle = k.strokeStyle = ink;
    const kind = (row + col * 2) % 5;
    if (kind === 0) for (let x = -H; x < W + H; x += 64) { k.save(); k.translate(x, 0); k.transform(1, 0, -.6, 1, 0, 0); k.fillRect(0, 0, 22, H); k.fillRect(32, 0, 5, H); k.restore(); }
    if (kind === 1) for (let y = 0, j = 0; y < H + 40; y += 60, j++) for (let x = j % 2 * 45; x < W + 40; x += 90) star(k, x, y, j % 2 ? 11 : 18);
    if (kind === 2) for (let y = 0, j = 0; y < H + 40; y += 72, j++) for (let x = j % 2 * 52; x < W + 60; x += 104) flake(k, x, y, j % 2 ? 20 : 30);
    if (kind === 3) { k.globalAlpha = .55; for (let x = 0; x < W; x += 80) { k.fillRect(x, 0, 28, H); k.fillRect(x + 38, 0, 4, H); } for (let y = 0; y < H; y += 80) { k.fillRect(0, y, W, 28); k.fillRect(0, y + 38, W, 4); } k.globalAlpha = 1; }
    if (kind === 4) for (let y = 0, j = 0; y < H + 30; y += 38, j++) for (let x = j % 2 * 24; x < W + 30; x += 48) { k.beginPath(); k.arc(x, y, j % 2 ? 5 : 9, 0, 7); k.fill(); }
  }
  return { map: tex(c), rough: tex(rc, false) };
}
export function numeral(value, style) {
  const [c, g] = canvas(640, 320); g.font = '230px "Rozha One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const t = '$' + value, w = g.measureText(t).width, s = Math.min(1, 600 / w);
  g.translate(320, 172); g.scale(s, s); g.lineJoin = 'round';
  if (style === 'gold') {
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 14; g.shadowOffsetY = 7; g.fillStyle = '#7a4e12'; g.fillText(t, 0, 5); g.shadowColor = 'transparent';
    const l = g.createLinearGradient(0, -90, 0, 95); l.addColorStop(0, '#fff6d6'); l.addColorStop(.42, '#f6cf73'); l.addColorStop(.52, '#d79a34'); l.addColorStop(.62, '#f3c667'); l.addColorStop(1, '#ffe9ad'); g.fillStyle = l; g.fillText(t, 0, 0);
  } else {
    g.fillStyle = '#5a0710'; g.fillText(t, 0, 4); const l = g.createLinearGradient(0, -90, 0, 95); l.addColorStop(0, '#d2293a'); l.addColorStop(.5, '#a01020'); l.addColorStop(1, '#c21f30'); g.fillStyle = l; g.fillText(t, 0, 0);
  }
  return tex(c);
}
export function plaque(text) {
  const [c, g] = canvas(1024, 380);
  const l = g.createLinearGradient(0, 0, 0, 380); l.addColorStop(0, '#fbf1d9'); l.addColorStop(1, '#e9d6ab'); g.fillStyle = l; g.fillRect(0, 0, 1024, 380);
  g.strokeStyle = '#a87a2c'; g.lineWidth = 6; g.strokeRect(22, 22, 980, 336);
  const words = text.split(' '), mid = Math.ceil(words.length / 2);
  const lines = words.length > 2 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : words;
  let size = 158; g.font = `${size}px "Rozha One"`; const w = Math.max(...lines.map(x => g.measureText(x).width)); size = Math.min(size, size * 900 / w);
  g.font = `${size}px "Rozha One"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7d0d1a';
  lines.forEach((x, i) => g.fillText(x, 512, 200 + (i - (lines.length - 1) / 2) * 148)); return tex(c);
}
export function frieze() {
  const [c, g] = canvas(2048, 150); g.font = '118px "Rozha One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#5e3c0c'; g.fillText('Christmas Jeopardy', 1024, 86); const l = g.createLinearGradient(0, 25, 0, 125); l.addColorStop(0, '#fff3cc'); l.addColorStop(.5, '#e2ac48'); l.addColorStop(1, '#ffe2a0');
  g.fillStyle = l; g.fillText('Christmas Jeopardy', 1024, 81);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) star(g, 1024 + s * (620 + i * 70), 80, 22 - i * 5); return tex(c);
}
export function nicheBack() {
  const [c, g] = canvas(512, 288); g.fillStyle = '#1a0d06'; g.fillRect(0, 0, 512, 288);
  const l = g.createRadialGradient(256, 20, 10, 256, 120, 330); l.addColorStop(0, '#ffcf86'); l.addColorStop(.35, '#c9772c'); l.addColorStop(.75, '#5c2a10'); l.addColorStop(1, '#241006'); g.fillStyle = l; g.fillRect(0, 0, 512, 288); return tex(c);
}
export function lacquer() {
  const R = rng(4), [c, g] = canvas(512, 512); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .13})`; g.lineWidth = R() * 2.2; const y = R() * 512, x = R() * 512; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60, y + R() * 5, x + 140, y - R() * 5, x + 80 + R() * 220, y); g.stroke(); }
  const t = tex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function branch(snowy = true) {
  const R = rng(9), W = 512, H = 256, [c, g] = canvas(W, H); g.lineCap = 'round';
  const twig = (x0, y0, len, ang, w) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len; g.strokeStyle = '#3a2917'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const n = Math.floor(len / 2.1); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const a = ang + s * (.55 + R() * .5), l = (19 + R() * 9) * (1 - t * .45); g.strokeStyle = `hsl(${150 + R() * 18},${38 + R() * 16}%,${15 + R() * 19}%)`; g.lineWidth = 2 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
    if (snowy) for (let i = 0; i < len / 11; i++) { const t = .15 + R() * .85; g.fillStyle = `rgba(226,238,252,${.55 + R() * .4})`; g.beginPath(); g.ellipse(x0 + (x1 - x0) * t + R() * 6, y0 + (y1 - y0) * t - 6 - R() * 7, 6 + R() * 9, 3 + R() * 4, ang, 0, 7); g.fill(); }
  };
  for (const [x, s, l, a] of [[60, -1, 120, .62], [60, 1, 120, .62], [150, -1, 120, .6], [150, 1, 120, .6], [250, -1, 105, .56], [250, 1, 105, .56], [345, -1, 80, .5], [345, 1, 80, .5]]) twig(x, 128, l, s * a, 4);
  twig(0, 128, 485, 0, 7); return tex(c);
}
export function sky() {
  const R = rng(21), [c, g] = canvas(2048, 2048), l = g.createLinearGradient(0, 0, 0, 2048);
  l.addColorStop(0, '#050a1e'); l.addColorStop(.45, '#0c1a42'); l.addColorStop(.72, '#1d3568'); l.addColorStop(.86, '#3f5a8c'); l.addColorStop(1, '#5e7197'); g.fillStyle = l; g.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 1500; i++) { const y = R() ** 1.4 * 1650, r = R() ** 6 * 2.4 + .5; g.fillStyle = `rgba(${R() < .2 ? '255,226,190' : '222,234,255'},${(.25 + R() * .75) * (1 - y / 1900)})`; g.beginPath(); g.arc(R() * 2048, y, r, 0, 7); g.fill(); }
  // two far tree lines in the haze
  for (const [base, amp, col, n] of [[1800, 80, '#2c4473', 260], [1870, 130, '#16294f', 190]]) { g.fillStyle = col; g.fillRect(0, base, 2048, 300); for (let i = 0; i < n; i++) { const x = R() * 2048, h = amp * (.5 + R()), w = h * .24; for (let k = 0; k < 5; k++) { const y = base + 20 - h + k * h / 5; g.beginPath(); g.moveTo(x, y - h * .1); g.lineTo(x - w * (k + 1) / 5, y + h / 4.2); g.lineTo(x + w * (k + 1) / 5, y + h / 4.2); g.fill(); } } }
  return tex(c);
}
export function glow(inner = 'rgba(255,255,255,1)') { const [c, g] = canvas(128, 128), l = g.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, inner); l.addColorStop(.25, 'rgba(255,255,255,.45)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); return tex(c); }
