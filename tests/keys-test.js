// Plays with direction keys and Enter only, like a TV remote. Plain board, so it is fast.
import { createRequire } from 'node:module'; import path from 'node:path'; import assert from 'node:assert';
const { chromium } = createRequire(process.env.PW || import.meta.url)('playwright');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-3d-apis'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), k = p.keyboard; p.setDefaultTimeout(20000);
const focus = () => p.evaluate("document.activeElement.dataset.k || document.activeElement.className || document.activeElement.id"), idle = () => p.waitForFunction('!__game.busy'), s = () => p.evaluate('__game.s');
await p.goto('file://' + path.resolve('index.html')); await p.waitForFunction('window.__ready');
await k.press('ArrowDown'); assert.equal(await focus(), 'go'); await k.press('Enter'); await p.waitForSelector('#game.on', { state: 'attached' }); await idle();
assert.equal(await focus(), '0-0', 'board takes focus'); await k.press('ArrowRight'); await k.press('ArrowDown'); assert.equal(await focus(), '1-1');
await k.press('Enter'); await p.waitForSelector('#clue:not([hidden])'); await p.waitForTimeout(300); await k.press('Enter'); await p.waitForTimeout(700); assert.equal(await focus(), 'yes');
await k.press('ArrowRight'); assert.equal(await focus(), 'no'); await k.press('ArrowLeft'); await k.press('Enter'); await idle(); assert.deepEqual((await s()).scores, [200, 0]);
assert.notEqual(await focus(), '1-1'); assert.match(await focus(), /^\d-\d$/, 'focus returns to a gift');
for (let i = 0; i < 6; i++) await k.press('ArrowDown'); for (let i = 0; i < 6; i++) await k.press('ArrowRight'); assert(await p.evaluate("!!document.activeElement.closest('.team.t1')"), 'can reach the team plaque');
for (let i = 0; i < 9; i++) await k.press('ArrowUp'); await k.press('ArrowRight'); const top = await p.evaluate("document.activeElement.dataset.do"); assert(top, 'can reach the corner buttons');
await k.press('ArrowLeft'); assert.match(await focus(), /^\d-\d$/, 'and back to the gifts'); await k.press('ArrowDown');
await k.press('Enter'); await p.waitForSelector('#clue:not([hidden])'); await p.waitForTimeout(300); await k.press('Enter'); await p.waitForTimeout(700); await k.press('ArrowDown'); assert.equal(await focus(), 'steal'); await k.press('Enter'); await idle(); assert.equal((await s()).scores[0] > 200, true);
console.log('remote keys ok'); await b.close();
