// Game rules only. No page, no 3D.
import { CATEGORIES, VALUES } from './clues.js';
export const TOTAL = CATEGORIES.length * VALUES.length;
export const fresh = (names = ['Team 1', 'Team 2'], turn = 0) =>
  ({ names: [...names], scores: [0, 0], correct: [0, 0], turn, cells: {}, history: [], started: false });
export const key = (c, r) => `${c}-${r}`;
const snap = s => ({ scores: [...s.scores], correct: [...s.correct], turn: s.turn, cells: { ...s.cells } });
// winner: 0, 1, or -1 when nobody got it. The turn always passes to the other team.
export function settle(s, c, r, winner) {
  if (key(c, r) in s.cells) return s;
  s.history.push(snap(s));
  if (winner >= 0) { s.scores[winner] += VALUES[r]; s.correct[winner]++; }
  s.cells[key(c, r)] = winner;
  s.turn = 1 - s.turn;
  return s;
}
export function adjust(s, team, by) { s.history.push(snap(s)); s.scores[team] += by; return s; }
export function setTurn(s, team) { s.turn = team; return s; }
export function undo(s) { const h = s.history.pop(); if (h) Object.assign(s, h); return !!h; }
export const isOver = s => Object.keys(s.cells).length >= TOTAL;
export const winner = s => s.scores[0] === s.scores[1] ? -1 : s.scores[0] > s.scores[1] ? 0 : 1;
