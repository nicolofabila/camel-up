import { expect, it } from 'vitest';
import { arrange, geometry, headHidden, hidden } from '../components/pixels';
import type { Camel } from '../lib/engine';

const ALL: Camel[] = ['red', 'blue', 'yellow', 'green', 'pink', 'white', 'black'];
it('keeps every head in view behind a tall stack, without shrinking anyone on the sides', () => {
  let worst = 0, at = '', head = 0, headAt = '';
  for (const hh of [80, 95, 110, 140, 170]) {
    const g = geometry(hh);
    for (let s = 1; s <= 18; s++) for (let n = 1; n <= 7; n++) for (let back = 0; back <= Math.min(3, 7 - n); back++) for (const gap of [1, 2]) {
      const other = ((s - 1 + gap) % 18) + 1;
      const board: Camel[][] = Array.from({ length: 20 }, () => []);
      board[s] = ALL.slice(0, n); board[other] = ALL.slice(n, n + back);
      const spots = arrange(g, board, back ? [] : [other]);
      expect(spots.length).toBe(2);
      for (const q of spots) { expect(q.x).toBeGreaterThanOrEqual(18); expect(q.x).toBeLessThanOrEqual(177); if (q.pos >= 4 && q.pos <= 15 && q.stack.length < 5) expect(q.scale).toBe(1); }
      if (!spots[1].stack.length) continue;
      const tall = Math.max(24, 24 + (spots[0].stack.length - 1) * 11);
      const h = (hidden(spots[1], spots[0]) * 24) / tall;
      const k = headHidden(spots[1], spots[0]);
      if (k > head) { head = k; headAt = `hh ${hh}, ${n} on ${s}, ${back} on ${other}`; }
      if (h > worst) { worst = h; at = `hh ${hh}, ${n} on ${s}, ${back} on ${other}`; }
    }
  }
  console.log('worst cover', worst.toFixed(2), at, '| head', head.toFixed(2), headAt);
  // Overlapping is fine; losing sight of a camel is not.
  expect(worst).toBeLessThan(0.8);
  expect(head).toBeLessThan(0.5);
});
