import { expect, it } from 'vitest';
import { fit, TALL, trackHalf, WIDE } from '../components/fit';

// Browser window sizes in CSS pixels, toolbars showing.
const SCREENS: [string, number, number, boolean][] = [
  ['foldable closed, upright', 382, 580, false], ['foldable closed, sideways', 594, 368, true],
  ['foldable open, upright', 669, 867, false], ['foldable open, sideways', 951, 585, true],
  ['phone', 390, 664, false], ['phone sideways', 734, 340, true], ['small phone', 320, 460, false],
  ['tablet', 820, 1106, false], ['tablet sideways', 1180, 746, true], ['desktop', 1440, 800, true],
];
it.each(SCREENS)('%s: everything fits', (_name, w, h, wide) => {
  const f = fit(w, h), box = wide ? WIDE : TALL;
  expect(f.wide).toBe(wide);
  expect(box.cols * f.u).toBeLessThanOrEqual(w + 0.01);
  for (const two of [true, false]) {
    const track = 2 * trackHalf(f.rows, wide, two) + 40;
    expect(track + (wide ? 0 : 136 + (two ? 19 : 0))).toBeLessThanOrEqual(f.rows + 0.01);
  }
});
