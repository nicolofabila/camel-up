import { expect, it } from 'vitest';
import { notes, SONGS } from '../components/band';

it.each(Object.entries(SONGS))('%s: every bar is four beats of playable notes', (_name, bars) => {
  for (const { tune } of bars) {
    const n = notes(tune);
    expect(n.reduce((a, x) => a + x.beats, 0)).toBe(4);
    for (const x of n) if (x.pitch !== null) { expect(x.pitch).toBeGreaterThanOrEqual(69); expect(x.pitch).toBeLessThanOrEqual(88); }
  }
});
