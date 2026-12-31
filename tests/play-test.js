// Plays a game in headless Chrome. FLAT=1 plays all 20 clues on the plain (no 3D) board; ROUNDS=n stops early in 3D.
// Usage: node tests/play-test.js [screenshot folder]
import { createRequire } from 'node:module'; import path from 'node:path'; import assert from 'node:assert';
const { chromium } = createRequire(process.env.PW || import.meta.url)('playwright'), out = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.CHROME, args: process.env.FLAT ? ['--disable-3d-apis'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: out ? 1280 : 960, height: out ? 720 : 540 } }), errs = []; p.setDefaultTimeout(90000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/WebGL/i.test(m.text()) && errs.push(m.text()));
const shot = n => out && p.screenshot({ path: `${out}/${n}.png` }), idle = () => p.waitForFunction('!__game.busy');
await p.goto((process.env.URL || 'file://' + path.resolve('index.html')) + (out ? '' : '?q=low')); await p.waitForFunction('window.__ready'); await p.fill('#n0', 'Naughty'); await p.fill('#n1', 'Nice'); await p.click('#start'); await p.waitForSelector('#game.on', { state: 'attached' });
const N = +process.env.ROUNDS || 20; let turn = 0, want = [0, 0], i = 0;
for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++, i++) {
  if (i >= N) break;
  await p.locator(`[data-k="${c}-${r}"]`).click();
  if (i === 0) { await p.waitForTimeout(450); await shot('fly'); }
  await p.waitForSelector('#clue:not([hidden])'); await p.waitForTimeout(i ? 100 : 900); if (i === 0 || i === 16) await shot('clue' + i);
  await p.locator('.reveal').click(); await p.waitForFunction("document.querySelector('.card.flip')"); if (i === 0 || i === 14) { await p.waitForTimeout(1200); await shot('answer' + i); }
  const v = (r + 1) * 100, how = i % 5; if (how === 3) await p.click('.no'); else if (how === 4) { await p.click('.steal'); want[1 - turn] += v; } else { await p.click('.yes'); want[turn] += v; } turn = 1 - turn; await idle();
  assert.deepEqual(await p.evaluate('__game.s.scores'), want);
  if (i === 1) { await p.click('[data-do=undo]'); assert.equal((await p.evaluate('__game.s.scores'))[1], 0); await p.locator('[data-k="1-0"]').click(); await p.waitForSelector('#clue:not([hidden])'); await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(900); await p.keyboard.press('y'); await idle(); assert.deepEqual(await p.evaluate('__game.s.scores'), want); }
  if (i === 11) { await p.reload(); await p.waitForFunction('window.__ready'); assert.deepEqual(await p.evaluate('__game.s.scores'), want, 'a refresh keeps the game'); await p.waitForTimeout(3500); await shot('mid'); }
}
if (N < 20) { console.log('3D rounds ok', N); await b.close(); process.exit(errs.length ? (console.log(errs), 1) : 0); }
await p.waitForSelector('#end:not([hidden])'); await p.waitForTimeout(2500); await shot('end'); await p.click('#again'); assert.deepEqual(await p.evaluate('[__game.s.scores,Object.keys(__game.s.cells).length]'), [[0, 0], 0]);
if (out) { await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(3000); await shot('phone'); }
assert.deepEqual(errs, []); console.log('played 20 clues, final', want); await b.close();
