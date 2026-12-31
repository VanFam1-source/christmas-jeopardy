import { CATEGORIES, VALUES } from './clues.js';
import * as G from './state.js';
import { createScene } from './scene.js';
import { sfx, wake, setSound } from './sound.js';
const $ = s => document.querySelector(s), SAVE = 'christmas-jeopardy-1', wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, money = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US');
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, save = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* private window */ } };
const MODES = ['auto', 'plain', 'lite', 'medium', 'high'], mode = MODES.includes(read('cj-gfx')) ? read('cj-gfx') : 'auto';
let s = read(SAVE) || G.fresh(), scene, busy = false, open = null, shown = [0, 0], sound = true;

// ---- team plaques
document.querySelectorAll('.team').forEach(el => {
  const t = +el.dataset.t;
  el.innerHTML = `<input aria-label="Team ${t + 1} name" maxlength="18"><div class="pts"><button aria-label="Take 100 away" title="Take $100 away">−</button><output></output><button aria-label="Add 100" title="Add $100">+</button></div><p class="n"></p><button class="turn"></button>`;
  const [minus, plus] = el.querySelectorAll('.pts button'), name = el.querySelector('input');
  minus.onclick = () => { G.adjust(s, t, -100); draw(); }; plus.onclick = () => { G.adjust(s, t, 100); draw(); };
  name.onchange = () => { s.names[t] = name.value.trim() || `Team ${t + 1}`; draw(); }; name.onkeydown = e => { if (e.key === 'Enter') name.blur(); };
  el.querySelector('.turn').onclick = () => { G.setTurn(s, t); draw(); };
});
function draw() {
  document.querySelectorAll('.team').forEach(el => {
    const t = +el.dataset.t, mine = s.turn === t && !G.isOver(s); el.classList.toggle('playing', mine); el.querySelector('input').value = s.names[t];
    el.querySelector('.n').textContent = `${s.correct[t]} correct`; el.querySelector('.turn').textContent = mine ? 'Your pick' : 'Give them the turn'; count(el, t);
  });
  document.querySelectorAll('#grid button').forEach(b => { const used = b.dataset.k in s.cells; b.disabled = used; });
  $('[data-do=undo]').disabled = !s.history.length; $('[data-do=undo]').style.opacity = s.history.length ? '' : .4; scene?.scores(s); save();
}
function count(el, t) {
  const out = el.querySelector('output'), from = shown[t], to = s.scores[t]; shown[t] = to; out.classList.toggle('long', Math.abs(to) > 999); if (from === to) { out.textContent = money(to); return; }
  if (to > from) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  const t0 = performance.now(), step = () => { if (shown[t] !== to) return; const k = Math.min(1, (performance.now() - t0) / 700); out.textContent = money(Math.round((from + (to - from) * k) / 10) * 10); if (k < 1) requestAnimationFrame(step); else out.textContent = money(to); }; step();
}

// ---- the board
CATEGORIES.forEach((cat, c) => cat.clues.forEach((_, r) => {
  const b = document.createElement('button'); b.dataset.k = G.key(c, r); b.setAttribute('aria-label', `${cat.name} for $${VALUES[r]}`); b.onclick = () => pick(c, r);
  b.onpointerenter = b.onfocus = () => { if (!b.disabled && !busy) { scene?.hover(c, r, true); } }; b.onpointerleave = b.onblur = () => scene?.hover(c, r, false);
  $('#grid').append(b);
}));
function layout() {
  document.querySelectorAll('#grid button').forEach(b => { const [c, r] = b.dataset.k.split('-').map(Number), q = scene ? scene.rect(c, r) : { x: innerWidth * (.2 + c * .15), y: innerHeight * (.2 + r * .13), w: innerWidth * .145, h: innerHeight * .12 }; Object.assign(b.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' }); });
}
async function pick(c, r) {
  if (busy || open || G.key(c, r) in s.cells) return; busy = true; wake(); sfx.fly(); document.activeElement?.blur();
  const cat = CATEGORIES[c], q = cat.clues[r]; $('#game').inert = true;
  document.querySelectorAll('#clue .cat').forEach(e => { e.textContent = cat.name; }); document.querySelectorAll('#clue .val').forEach(e => { e.textContent = '$' + VALUES[r]; });
  $('#q').textContent = q.q; $('#q').style.setProperty('--s', q.q.length > 85 ? 4 : q.q.length > 60 ? 4.6 : 5.4); $('.small-q').textContent = q.q; $('#a').textContent = q.a; $('#a').style.setProperty('--s', q.a.length > 14 ? 6 : 8); $('.note').textContent = q.note || '';
  $('#ask').textContent = `Did ${s.names[s.turn]} get it right?`; $('.yes').textContent = `Yes, add $${VALUES[r]}`; $('.steal').textContent = `${s.names[1 - s.turn]} got it instead`;
  await scene?.open(c, r); sfx.open(); open = { c, r, flipped: false }; face(false); $('#clue').classList.remove('out'); $('#clue').hidden = false; $('.reveal').focus({ preventScroll: true }); busy = false;
}
function face(back) { $('.card').classList.toggle('flip', back); $('.front').inert = back; $('.back').inert = !back; }
function reveal() { if (!open || open.flipped) return; open.flipped = true; sfx.flip(); face(true); $('#live').textContent = `Answer: ${$('#a').textContent}`; setTimeout(() => $('.yes').focus({ preventScroll: true }), 400); }
async function judge(who) { // who: 0 or 1, or -1 for nobody
  if (!open?.flipped || busy) return; busy = true; const { c, r } = open; open = null; if (who >= 0) sfx.right(); else sfx.wrong();
  $('#clue').classList.add('out'); await wait(280); $('#clue').hidden = true; $('.card').classList.remove('flip'); G.settle(s, c, r, who); draw(); await scene?.close(c, r, who); $('#game').inert = false; busy = false;
  if (keys && !G.isOver(s)) nearest(c, r)?.focus({ preventScroll: true });
  if (G.isOver(s)) { await wait(900); finish(); } else document.querySelector('#grid button:not(:disabled)') && $('#live').append(` ${s.names[s.turn]} to pick.`);
}
$('.front').onclick = reveal; $('.yes').onclick = () => judge(s.turn); $('.no').onclick = () => judge(-1); $('.steal').onclick = () => judge(1 - s.turn);
addEventListener('keydown', e => { if (!open) return; if (!open.flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) reveal(); } else if (open.flipped && /^[yn]$/i.test(e.key)) judge(e.key.toLowerCase() === 'y' ? s.turn : -1); });

// ---- remote and keyboard: the direction keys walk to the nearest button that way, Enter presses it
let keys = false;
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], 37: [-1, 0], 39: [1, 0], 38: [0, -1], 40: [0, 1] };
const layer = () => !$('#end').hidden ? $('#end') : !$('#clue').hidden ? $('#clue') : !$('#intro').hidden && !$('#intro').classList.contains('off') ? $('#intro') : $('#game');
const mid = el => { const q = el.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
const reach = () => [...layer().querySelectorAll('button, input')].filter(el => !el.disabled && !el.closest('[inert]') && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden');
function nearest(c, r) { let best, bd = 1e9; document.querySelectorAll('#grid button:not(:disabled)').forEach(b => { const [x, y] = b.dataset.k.split('-').map(Number), d = Math.abs(x - c) * 1.1 + Math.abs(y - r); if (d < bd) { bd = d; best = b; } }); return best; }
addEventListener('keydown', e => {
  const d = DIRS[e.key] || DIRS[e.keyCode]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; keys = true;
  const all = reach(), cur = document.activeElement; if (!all.length) return;
  if (cur && cur.tagName === 'INPUT' && d[0] && cur.value) return; // let the caret move inside a name
  e.preventDefault(); if (busy) return;
  if (!all.includes(cur)) { (layer().querySelector('.go, #grid button:not(:disabled)') || all[0]).focus({ preventScroll: true }); return; }
  const A = cur.getBoundingClientRect(), [x0, y0] = mid(cur); let best, bs = 1e9;
  for (const el of all) { // only what lies wholly that way; nearest edge first, then least sideways
    if (el === cur) continue; const B = el.getBoundingClientRect(), [x, y] = mid(el);
    const along = d[0] > 0 ? B.left - A.right : d[0] < 0 ? A.left - B.right : d[1] > 0 ? B.top - A.bottom : A.top - B.bottom; if (along < -3) continue;
    const gap = d[0] ? Math.max(0, B.top - A.bottom, A.top - B.bottom) : Math.max(0, B.left - A.right, A.left - B.right), sc = along + gap * 2.5 + (d[0] ? Math.abs(y - y0) : Math.abs(x - x0)) * .05;
    if (sc < bs) { bs = sc; best = el; } }
  if (best) { best.focus({ preventScroll: true }); if (sound) sfx.tick(); }
});
addEventListener('pointermove', () => { keys = false; });

// ---- the end
let party;
function finish() {
  const w = G.winner(s), t = w < 0 ? 0 : w; $('#won').textContent = w < 0 ? 'It’s a tie!' : `${s.names[w]} wins!`; $('#final').textContent = `${s.names[t]} ${money(s.scores[t])}, ${s.names[1 - t]} ${money(s.scores[1 - t])}`; $('#end').hidden = false; $('#game').inert = true; sfx.win(); scene?.stars(w); $('#again').focus({ preventScroll: true });
  if (!calm && scene) { let i = 0; scene.cheer(t); party = setInterval(() => { scene.cheer(w < 0 ? ++i % 2 : w); if (i++ > 6) clearInterval(party); }, 2600); }
}
$('#again').onclick = () => restart();
async function restart() { clearInterval(party); s = G.fresh(s.names, 1 - (s.turn || 0)); s.started = true; shown = [...s.scores]; $('#end').hidden = true; $('#game').inert = false; scene?.stars(-1); scene?.sync(s); draw(); }

// ---- corner controls
let sure;
$('#tools').onclick = e => {
  const b = e.target.closest('button'); if (!b || busy) return; const d = b.dataset.do;
  if (d === 'undo' && G.undo(s)) { scene?.sync(s); draw(); }
  if (d === 'sound') { sound = !sound; setSound(sound); b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', sound); }
  if (d === 'gfx') { try { localStorage.setItem('cj-gfx', JSON.stringify(MODES[(MODES.indexOf(mode) + 1) % MODES.length])); } catch { return; } location.reload(); }
  if (d === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  if (d === 'new') { if (b.dataset.sure) { clearTimeout(sure); delete b.dataset.sure; b.textContent = 'New game'; restart(); } else { b.dataset.sure = 1; b.textContent = 'Erase scores?'; sure = setTimeout(() => { delete b.dataset.sure; b.textContent = 'New game'; }, 3500); } }
};

// ---- opening
async function enter(slow) { document.body.classList.remove('title'); $('#intro').classList.add('off'); $('#game').hidden = false; $('#game').inert = false; draw(); await scene?.toBoard(slow ? 2.8 : .01); layout(); $('#intro').hidden = true; $('#game').classList.add('on'); if (keys && !G.isOver(s)) nearest(0, 0)?.focus({ preventScroll: true }); }
$('#intro').onsubmit = e => { e.preventDefault(); if (s.started) return; wake(); sfx.right(); s.names = [0, 1].map(i => $('#n' + i).value.trim() || `Team ${i + 1}`); s.started = true; enter(true); };
(async () => {
  await Promise.all([document.fonts.load('40px "Rozha One"'), document.fonts.load('20px "Instrument Sans"')]).catch(() => {});
  $('[data-do=gfx]').textContent = 'Graphics: ' + mode;
  try { if (mode === 'plain') throw new Error('plain board chosen'); scene = createScene($('#stage'), { categories: CATEGORIES, calm, mode, onlost: lvl => { try { localStorage.setItem('cj-gfx', JSON.stringify(lvl < 3 ? 'lite' : 'plain')); } catch { return; } location.reload(); } }); scene.onresize = layout; scene.start(); scene.sync(s); } catch (err) {
    console.warn('No 3D here, using the plain board.', err); scene = null; document.body.classList.add('flat'); const P = ['#a81524', '#0f6a4b', '#1d3a86', '#8a6420'];
    document.querySelectorAll('#grid button').forEach(b => { const [c, r] = b.dataset.k.split('-'); b.textContent = '$' + VALUES[r]; b.style.setProperty('--p', P[c]); });
    CATEGORIES.forEach((k, c) => { const h = document.createElement('div'); h.className = 'h'; h.textContent = k.name; h.style.cssText = `left:${20 + c * 15}vw;top:6vh;width:14.5vw;height:12vh`; $('#grid').append(h); }); addEventListener('resize', layout);
  }
  shown = [...s.scores]; layout(); if (s.started) { await enter(false); if (G.isOver(s)) finish(); }
  window.__ready = true;
})();
window.__game = { get s() { return s; }, get busy() { return busy; }, get scene() { return scene; } };
