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

/** How a stack stands: which way it faces, and how far it drops for each pixel towards the head. */
export type Pose = { face: 1 | -1; slope: number };
const FLAT: Pose = { face: 1, slope: 0 };
/** Follow the track: right along the top, downhill on the right, left along the bottom, uphill on the left. */
function pose(dx: number, dy: number): Pose {
  return { face: Math.abs(dx) > 0.01 ? (dx > 0 ? 1 : -1) : dy > 0 ? 1 : -1, slope: dy * 0.5 };
}

/**
 * (x, y) is where the bottom camel's feet stand. Every camel in a stack shares one origin, pose and the exact
 * PITCH, because that is what makes each hump slot between the legs above, whichever way they face.
 * Slopes move whole pixel columns up or down, so the art stays crisp and the stack stays locked.
 */
export function drawStack(ctx: CanvasRenderingContext2D, s: Sheets, stack: Camel[], x: number, y: number, scale = 1, { face, slope }: Pose = FLAT) {
  const left = -(stack.every(isSleeper) ? 10 : 15) - OFF;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y)); ctx.scale(scale * face, scale);
  const put = (name: string, j: number) => {
    const im = s[name], top = -17 - j * PITCH - OFF;
    if (!slope) { ctx.drawImage(im, left, top); return; }
    for (let a = 0; a < im.width;) {
      const drop = Math.round((left + a) * slope);
      let b = a + 1;
      while (b < im.width && Math.round((left + b) * slope) === drop) b++;
      ctx.drawImage(im, a, 0, b - a, im.height, left + a, top + drop, b - a, im.height);
      a = b;
    }
  };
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
  const stance = pose(dx, dy);
  const tall = 24 + (n - 1) * PITCH + Math.round(Math.abs(stance.slope) * 15);
  const feet = Math.min(Math.max(y + 10, tall), Math.max(y + 10, 50));
  return { x, y: feet, scale: Math.min(1, feet / tall), pose: stance, dx, dy };
}

export type Hop = { group: Camel[]; pos: number; lift: number };
export function drawCamels(ctx: CanvasRenderingContext2D, s: Sheets, g: Geo, board: Board, hop: Hop | null) {
  const spots = board.map((stack, i) => ({ stack, pos: i })).filter((q) => q.stack.length)
    .map((q) => ({ ...q, ...layout(g, q.pos, q.stack.length) })).sort((a, b) => a.y - b.y);
  for (const q of spots) {
    drawStack(ctx, s, q.stack, q.x, q.y, q.scale, q.pose);
    if (isSleeper(q.stack[0]) && q.y <= g.centre(q.pos)[1] + 12) arrow(ctx, Math.round(q.x), Math.round(q.y) + 4 + Math.round(Math.abs(q.dy) * 4), -q.dx, -q.dy);
  }
  if (hop) { const q = layout(g, hop.pos, hop.group.length); drawStack(ctx, s, hop.group, q.x, q.y - hop.lift, q.scale, q.pose); }
}
