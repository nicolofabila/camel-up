import { expect, it } from 'vitest';
import { DESK, fit, TALL, STRIP, trackHalf, WIDE } from '../components/fit';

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
    expect(track + (wide ? 0 : 142 + (two ? 19 : 0))).toBeLessThanOrEqual(f.rows + 0.01);
  }
});

it.each([[1280, 632], [1440, 800], [1920, 960], [2560, 1300]])('computer %dx%d gets the third column', (w, h) => {
  const f = fit(w, h, true);
  expect(f.desk && f.wide).toBe(true);
  expect(DESK.cols * f.u).toBeLessThanOrEqual(w + 0.01);
  expect(2 * trackHalf(f.rows, true, true, true) + 40 + 30).toBeLessThanOrEqual(f.rows + 0.01);
});
it('a small window, or a touch screen, does not', () => {
  expect(fit(700, 800, true).desk).toBe(false);
  expect(fit(1180, 746, false).desk).toBe(false);
});

it('a closed foldable uses nearly all of its width, with the top row in the side strip', () => {
  const f = fit(382, 658, false, 84);
  expect([f.strip, f.wide]).toEqual([true, false]);
  expect(STRIP.cols * f.u).toBeGreaterThan(382 * 0.97);
  for (const two of [true, false]) expect(2 * trackHalf(f.rows, false, two, false, true) + 40 + 126 + (two ? 19 : 0)).toBeLessThanOrEqual(f.rows + 0.01);
  expect(fit(734, 340, false, 62).strip).toBe(false);   // an ordinary phone on its side also has margins
});
