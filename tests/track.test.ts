import { expect, it } from 'vitest';
import { arrange, geometry, hidden } from '../components/pixels';
import type { Camel } from '../lib/engine';

const ALL: Camel[] = ['red', 'blue', 'yellow', 'green', 'pink', 'white', 'black'];
it('never lets a tall stack hide what is behind it', () => {
  let worst = 0, at = '';
  for (const hh of [80, 95, 110, 140, 170]) {
    const g = geometry(hh);
    for (let s = 1; s <= 18; s++) for (let n = 1; n <= 7; n++) for (let back = 0; back <= Math.min(3, 7 - n); back++) for (const gap of [1, 2]) {
      const other = ((s - 1 + gap) % 18) + 1;
      const board: Camel[][] = Array.from({ length: 20 }, () => []);
      board[s] = ALL.slice(0, n); board[other] = ALL.slice(n, n + back);
      const spots = arrange(g, board, back ? [] : [other]);
      expect(spots.length).toBe(2);
      for (const q of spots) { expect(q.x).toBeGreaterThan(8); expect(q.x).toBeLessThan(187); }
      const h = hidden(spots[1], spots[0]);
      if (h > worst) { worst = h; at = `hh ${hh}, ${n} on ${s}, ${back} on ${other}`; }
    }
  }
  console.log('worst cover', worst.toFixed(2), at);
  expect(worst).toBeLessThan(0.35);
});
