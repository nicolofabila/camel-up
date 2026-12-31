import { isSleeper, SPACES, type Board, type Camel } from '@/lib/engine';

export const W = 195;            // the whole screen is 195 logical pixels wide
const HW = 74, R = 54, BAND = 18;
export const DENSITY = 4;        // canvas pixels per logical pixel, so shrunken stacks stay crisp
export const PITCH = 11;         // how much each extra camel adds to a stack
const OFF = 8;                   // sprite origin inside its sheet, see tools/make_sprites.py
const INK = '#201028';

export type Geo = ReturnType<typeof geometry>;
export function geometry(hh: number) {
  const cx = 97, cy = hh + BAND + 2, arc = (Math.PI * R) / 2, lw = 2 * (HW - R), lh = 2 * (hh - R);
  const total = 2 * (lw + lh) + 4 * arc;
  const segs: [number, (d: number) => number[]][] = [];
  const line = (x: number, y: number, dx: number, dy: number, l: number) => segs.push([l, (d) => [x + dx * d, y + dy * d, dx, dy]]);
  const bend = (x: number, y: number, a: number) => segs.push([arc, (d) => {
    const t = ((a + (d / arc) * 90) * Math.PI) / 180;
    return [x + R * Math.cos(t), y + R * Math.sin(t), -Math.sin(t), Math.cos(t)];
  }]);
  const l = cx - HW, r = cx + HW, t = cy - hh, b = cy + hh;
  line(l + R, t, 1, 0, lw); bend(r - R, t + R, -90); line(r, t + R, 0, 1, lh); bend(r - R, b - R, 0);
  line(r - R, b, -1, 0, lw); bend(l + R, b - R, 90); line(l, b - R, 0, -1, lh); bend(l + R, t + R, 180);
  const at = (d: number) => {
    d = ((d % total) + total) % total;
    for (const [len, f] of segs) { if (d <= len) return f(d); d -= len; }
    return segs[0][1](0);
  };
  const step = total / SPACES;
  return {
    hh, cx, cy, height: cy + hh + BAND + 2,
    /** Start edge of a space (whole numbers) or anywhere between. */
    edge: (i: number) => at((i - 1) * step),
    centre: (space: number) => at((space - 0.5) * step),
    dist: (x: number, y: number) => {
      const a = Math.abs(x - cx) - (HW - R), c = Math.abs(y - cy) - (hh - R);
      return Math.hypot(Math.max(a, 0), Math.max(c, 0)) + Math.min(Math.max(a, c), 0) - R;
    },
  };
}

export function drawTrack(ctx: CanvasRenderingContext2D, g: Geo) {
  for (let y = 0; y < g.height; y++) for (let x = 0; x < W; x++) {
    const v = g.dist(x, y);
    if (v > BAND) continue;
    let c = v > 16 ? INK : v > 14 ? '#d89050' : v > -14 ? '#f0c080' : v > -16 ? '#d89050' : v > -18 ? INK : '#382050';
    if (Math.abs(v) < 13 && (x * 7 + y * 13 + ((x * y) % 11)) % 61 === 0) c = '#d8a060';
    ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1);
  }
  for (let i = 2; i <= SPACES; i++) {
    const [x, y, a, b] = g.edge(i);
    ctx.fillStyle = '#c88848';
    for (let q = -14; q <= 14; q += 0.5) ctx.fillRect(Math.round(x - b * q), Math.round(y + a * q), 1, 1);
  }
  const [fx, fy] = g.edge(1);
  for (let q = 0; q < 7; q++) for (let w = 0; w < 2; w++) {
    ctx.fillStyle = (q + w) % 2 ? '#fff' : INK; ctx.fillRect(Math.round(fx) - 4 + w * 4, Math.round(fy) - 14 + q * 4, 4, 4);
  }
}

export type Sheets = Record<string, HTMLImageElement>;
export async function loadSheets(): Promise<Sheets> {
  const names = ['red', 'blue', 'yellow', 'green', 'pink', 'white', 'black', 'white-glow', 'black-glow'];
  const out: Sheets = {};
  await Promise.all(names.map((n) => new Promise<void>((ok) => {
    const im = new Image(); im.onload = im.onerror = () => ok(); im.src = `/sprites/${n}.png`; out[n] = im;
  })));
  return out;
}

/** Racers face right over the top and down the right side, then left along the bottom and up the left side. */
type Face = 1 | -1;
const facing = (dx: number, dy: number): Face => (Math.abs(dx) > 0.01 ? (dx > 0 ? 1 : -1) : dy > 0 ? 1 : -1);

/**
 * (x, y) is where the bottom camel's feet stand. Every camel in a stack shares one origin and the exact
 * PITCH, because that is what makes each hump slot between the legs above, whichever way they face.
 * The art itself is only ever mirrored, never bent or rotated.
 */
export function drawStack(ctx: CanvasRenderingContext2D, s: Sheets, stack: Camel[], x: number, y: number, scale = 1, face: Face = 1) {
  const left = -(stack.every(isSleeper) ? 10 : 15) - OFF;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y)); ctx.scale(scale * face, scale);
  const put = (name: string, j: number) => ctx.drawImage(s[name], left, -17 - j * PITCH - OFF);
  stack.forEach((c, j) => { if (isSleeper(c)) put(`${c}-glow`, j); });
  stack.forEach((c, j) => put(c, j));
  ctx.restore();
}

/** A small arrow centred on (x, y), pointing along whichever axis is stronger. */
const arrow = (ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) => {
  ctx.fillStyle = '#d02840';
  const flat = Math.abs(dx) >= Math.abs(dy), way = (flat ? dx : dy) > 0 ? 1 : -1;
  for (let q = -5; q <= 5; q++) {
    const half = q >= 2 ? 5 - q : 1;
    if (flat) ctx.fillRect(x + q * way, y - half, 1, 2 * half + 1); else ctx.fillRect(x - half, y + q * way, 2 * half + 1, 1);
  }
};

/** Near the top edge a stack stands a little lower; if it is still too tall there, the whole stack shrinks. */
function layout(g: Geo, pos: number, n: number) {
  const [x, y, dx, dy] = g.centre(pos);
  const tall = 24 + (n - 1) * PITCH;
  const feet = Math.min(Math.max(y + 10, tall), Math.max(y + 10, 50));
  return { x, y: feet, scale: Math.min(1, feet / tall), face: facing(dx, dy), dx, dy };
}

/** Something standing on the track: a stack, or a push tile (no camels). */
export type Spot = { pos: number; stack: Camel[]; x: number; y: number; scale: number; face: Face; dx: number; dy: number; lane: -1 | 0 | 1 };
const LANE = 10, NARROW = 0.625;
const box = (q: Spot) => {
  const half = (q.stack.length ? 15 : 11) * q.scale, tall = (q.stack.length ? 24 + (q.stack.length - 1) * PITCH : 20) * q.scale;
  return { l: q.x - half, r: q.x + half, t: q.y - tall, b: q.y };
};
/** How much of `back` is hidden by `front`, from 0 to 1. */
export function hidden(front: Spot, back: Spot): number {
  const f = box(front), b = box(back);
  const w = Math.min(f.r, b.r) - Math.max(f.l, b.l), h = Math.min(f.b, b.b) - Math.max(f.t, b.t);
  return w > 0 && h > 0 ? (w * h) / ((b.r - b.l) * Math.min(b.b - b.t, 24)) : 0;
}
/**
 * Where everything stands, back to front. A stack tall enough to hide its neighbour shares the track with it:
 * both get smaller and take a lane each, so every camel and tile can still be seen.
 */
export function arrange(g: Geo, board: Board, tiles: number[]): Spot[] {
  const spots: Spot[] = board.flatMap((stack, pos) => (stack.length ? [{ pos, stack, lane: 0 as const, ...layout(g, pos, stack.length) }] : []));
  for (const pos of tiles) {
    if (board[pos]?.length) continue;
    const [x, y, dx, dy] = g.centre(pos);
    spots.push({ pos, stack: [], x, y: y + 10, scale: 1, face: 1, dx, dy, lane: 0 });
  }
  spots.sort((a, b) => b.y - a.y);
  const move = (q: Spot, lane: 1 | -1) => { q.lane = lane; q.x += lane * LANE; q.scale = Math.min(q.scale, NARROW); };
  spots.forEach((back, i) => {
    // The nearest thing in front decides, so three in a row zigzag.
    for (let j = i - 1; j >= 0; j--) {
      const front = spots[j];
      if (!front.stack.length) continue;
      // Covering only the feet is fine. Covering a head, even slightly, is not.
      const cover = hidden(front, back), head = box(front).t < box(back).t;
      if (cover <= (head ? 0.1 : 0.3)) continue;
      if (!front.lane) {
        const apart = front.x - back.x;
        move(front, Math.abs(apart) > 4 ? (apart > 0 ? 1 : -1) : front.x > g.cx ? 1 : -1);
      }
      if (!back.lane && hidden(front, back) > 0.1) move(back, front.lane > 0 ? -1 : 1);
    }
  });
  return spots.reverse();
}

export type Hop = { group: Camel[]; pos: number; lift: number };
export function drawCamels(ctx: CanvasRenderingContext2D, s: Sheets, g: Geo, spots: Spot[], hop: Hop | null) {
  for (const q of spots) {
    if (!q.stack.length) continue;
    drawStack(ctx, s, q.stack, q.x, q.y, q.scale, q.face);
    if (isSleeper(q.stack[0]) && q.y <= g.centre(q.pos)[1] + 12) arrow(ctx, Math.round(q.x), Math.round(q.y) + 4 + Math.round(Math.abs(q.dy) * 3), -q.dx, -q.dy);
  }
  if (hop) { const q = layout(g, hop.pos, hop.group.length); drawStack(ctx, s, hop.group, q.x, q.y - hop.lift, q.scale, q.face); }
}
