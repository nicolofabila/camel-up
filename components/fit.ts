/**
 * Everything is drawn in logical pixels (--u). Two layouts share one page: a tall column, and a wide one with
 * the track on the left and the rest on the right. Whichever can be drawn larger wins, so phones, foldables
 * (open, closed or turned), tablets and desktops all work without naming any device.
 */
export const TALL = { cols: 195, rows: 351 };
export const WIDE = { cols: 384, rows: 192 };
const MAX = 4;

export function fit(width: number, height: number) {
  const size = (l: typeof TALL) => Math.min(width / l.cols, height / l.rows, MAX);
  const wide = size(WIDE) > size(TALL);
  const u = Math.max(0.5, size(wide ? WIDE : TALL));
  return { wide, u, rows: height / u };
}

/** Half the height of the track's centre line: as tall as the room left over allows. */
export function trackHalf(rows: number, wide: boolean, twoRows: boolean) {
  const rest = wide ? 6 : 18 + (twoRows ? 40 : 21) + 107;
  return Math.round(Math.max(72, Math.min(116, (rows - rest - 40) / 2)));
}
