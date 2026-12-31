// Every sound is made here with Web Audio, so there are no files to load.
let ctx, out, on = true;
export const setSound = v => { on = v; if (out) out.gain.value = v ? .5 : 0; };
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = on ? .5 : 0;
    const comp = ctx.createDynamicsCompressor(); out.connect(comp); comp.connect(ctx.destination);
    // a soft hall
    const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .28;
    out.connect(rev); rev.connect(wet); wet.connect(comp);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
function bell(f, t = 0, g = .3, d = 1.8) {
  if (!ctx) return; const T = ctx.currentTime + t;
  for (const [m, a, l] of [[1, 1, 1], [2.01, .5, .7], [3.02, .25, .45], [4.8, .18, .22], [6.7, .08, .12]]) {
    const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = f * m;
    v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g * a, T + .004); v.gain.exponentialRampToValueAtTime(.0001, T + d * l);
    o.connect(v); v.connect(out); o.start(T); o.stop(T + d * l + .05);
  }
}
function noise(t, d, g, type, f0, f1 = f0, q = 1) {
  if (!ctx) return; const T = ctx.currentTime + t, n = Math.ceil(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = b; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(f1, T + d);
  v.gain.setValueAtTime(.0001, T); v.gain.linearRampToValueAtTime(g, T + d * .15); v.gain.exponentialRampToValueAtTime(.0001, T + d);
  s.connect(f); f.connect(v); v.connect(out); s.start(T);
}
const sleigh = (t, n = 6) => { for (let i = 0; i < n; i++) noise(t + i * .11, .09, i % 2 ? .1 : .18, 'bandpass', 7800, 7000, 5); };
const N = n => 440 * 2 ** ((n - 69) / 12);
export const sfx = {
  tick: () => bell(N(96), 0, .03, .25),
  fly: () => { noise(0, .8, .16, 'bandpass', 300, 2600, 1.2); sleigh(.1, 5); },
  open: () => { for (let i = 0; i < 7; i++) noise(i * .035, .07, .22, 'highpass', 1800 + i * 500, 3500, .8); [84, 88, 91, 96].forEach((n, i) => bell(N(n), .05 + i * .05, .14, 1.6)); },
  flip: () => { noise(0, .3, .12, 'bandpass', 900, 3200, 1); bell(N(79), .1, .15); bell(N(86), .2, .15); },
  right: () => { [72, 76, 79, 84, 88].forEach((n, i) => bell(N(n), i * .08, .22, 2)); sleigh(.2, 9); },
  wrong: () => { bell(N(55), 0, .22, 1); bell(N(51), .22, .22, 1.4); },
  win: () => { // "We Wish You a Merry Christmas", first two lines
    const b = .3; let t = .2; for (const [n, l] of [[67, 1], [72, 1], [72, .5], [74, .5], [72, .5], [71, .5], [69, 1], [69, 1], [69, 1], [74, 1], [74, .5], [76, .5], [74, .5], [72, .5], [71, 1], [67, 1], [67, 1], [76, 1], [76, .5], [77, .5], [76, .5], [74, .5], [72, 1], [69, 1], [67, .5], [67, .5], [69, 1], [74, 1], [71, 1], [72, 2]]) { bell(N(n + 12), t, .2, 1.6); t += l * b; }
    for (let i = 0; i < 27; i += 3) sleigh(.2 + i * b, 3);
  },
};
