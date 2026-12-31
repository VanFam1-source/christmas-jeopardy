// When the device drops the 3D picture, the game reloads one mode lighter and keeps the scores.
import { createRequire } from 'node:module'; import path from 'node:path'; import assert from 'node:assert';
const { chromium } = createRequire(process.env.PW || import.meta.url)('playwright');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(60000);
await p.goto('file://' + path.resolve('index.html')); await p.waitForFunction('window.__ready');
await p.evaluate(() => { localStorage.setItem('cj-gfx', '"high"'); localStorage.setItem('christmas-jeopardy-1', JSON.stringify({ names: ['A', 'B'], scores: [300, 0], correct: [1, 0], turn: 1, cells: { '0-2': 0 }, history: [], started: true })); }); await p.reload(); await p.waitForFunction('window.__ready');
const lose = () => p.evaluate(() => { window.__ready = false; document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
assert.equal(await p.evaluate('__game.scene.quality.level'), 0);
await p.evaluate(() => localStorage.setItem('cj-gfx', '"medium"')); await p.setViewportSize({ width: 1920, height: 1080 }); await p.reload(); await p.waitForFunction('window.__ready'); assert.equal(await p.evaluate('Math.round(__game.scene.quality.dpr * 1080)'), 810); if (process.argv[2]) { await p.waitForTimeout(3000); await p.screenshot({ path: process.argv[2] }); }
await lose(); await p.waitForFunction('window.__ready && __game.scene && __game.scene.quality.level === 3');
assert.equal(await p.textContent('[data-do=gfx]'), 'Graphics: lite'); await lose(); await p.waitForFunction("window.__ready && document.body.classList.contains('flat')");
assert.deepEqual(await p.evaluate('__game.s.scores'), [300, 0]); console.log('recovers from a lost 3D picture'); await b.close();
