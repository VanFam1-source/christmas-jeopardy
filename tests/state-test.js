import assert from 'node:assert'; import * as G from '../src/state.js'; import { CATEGORIES, VALUES } from '../src/clues.js';
assert.equal(G.TOTAL, 20); CATEGORIES.forEach(c => { assert.equal(c.clues.length, 5); c.clues.forEach(q => assert(q.q && q.a)); });
const s = G.fresh(); G.settle(s, 0, 0, 0); assert.deepEqual([s.scores, s.correct, s.turn], [[100, 0], [1, 0], 1]);
G.settle(s, 0, 0, 1); assert.deepEqual(s.scores, [100, 0], 'a used gift cannot score twice');
G.settle(s, 1, 4, -1); assert.deepEqual([s.scores, s.turn], [[100, 0], 0]); G.settle(s, 2, 2, 1); assert.deepEqual(s.scores, [100, 300]);
G.undo(s); assert.deepEqual([s.scores, s.correct, '2-2' in s.cells], [[100, 0], [1, 0], false]); G.adjust(s, 1, -100); assert.equal(s.scores[1], -100); G.undo(s);
for (let c = 0; c < 4; c++) for (let r = 0; r < 5; r++) G.settle(s, c, r, 0); assert(G.isOver(s)); assert.equal(G.winner(s), 0); assert.equal(s.scores[0], 5500); assert.equal(G.winner(G.fresh()), -1); console.log('rules ok');
