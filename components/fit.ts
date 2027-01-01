/**
 * Everything is drawn in logical pixels (--u). Two layouts share one page: a tall column, and a wide one with
 * the track on the left and the rest on the right. Whichever can be drawn larger wins, so phones, foldables
 * (open, closed or turned), tablets and desktops all work without naming any device.
 */
export const TALL = { cols: 195, rows: 357 };
/** A closed foldable keeps a strip beside the page for its clock. The race's top row moves in below that. */
export const STRIP = { cols: 195, rows: 341 };
export const STRIP_MIN = 60;
export const WIDE = { cols: 384, rows: 194 };
/** With a mouse there is a third column too: the log and chat, always open. */
export const DESK = { cols: 555, rows: 230 };
const MAX = 4;

export function fit(width: number, height: number, mouse = false, beside = 0) {
  const size = (l: typeof TALL) => Math.min(width / l.cols, height / l.rows, MAX);
  const tall = beside >= STRIP_MIN ? STRIP : TALL;
  const desk = mouse && size(DESK) >= 1.8;   // below that the text gets too small
  const wide = desk || size(WIDE) > size(tall);
  const u = Math.max(0.5, size(desk ? DESK : wide ? WIDE : tall));
  return { desk, wide, strip: !wide && tall === STRIP, u, rows: height / u };
}

/** Half the height of the track's centre line: as tall as the room left over allows. */
export function trackHalf(rows: number, wide: boolean, twoRows: boolean, desk = false, strip = false) {
  const rest = desk ? 30 : wide ? 6 : (strip ? 2 : 18) + (twoRows ? 40 : 21) + 113;
  return Math.floor(Math.max(72, Math.min(116, (rows - rest - 40) / 2)));
}
