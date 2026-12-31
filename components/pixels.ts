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
  const feet = Math.min(Math.max(y + 10, tall), Math.max(y + 10, 57));
  return { x, y: feet, scale: Math.min(1, feet / tall), face: facing(dx, dy), dx, dy };
}

/** Something standing on the track: a stack, or a push tile (no camels). */
export type Spot = { pos: number; stack: Camel[]; x: number; y: number; scale: number; face: Face; dx: number; dy: number; moved: boolean };
type Box = { l: number; r: number; t: number; b: number };
const STEPS = [7, 10, 13], EDGE = 18; // how far neighbours step aside, and how close to the screen edge they may stand
const box = (q: Spot): Box => {
  const half = (q.stack.length ? 15 : 11) * q.scale, tall = (q.stack.length ? 24 + (q.stack.length - 1) * PITCH : 20) * q.scale;
  return { l: q.x - half, r: q.x + half, t: q.y - tall, b: q.y };
};
const heads = (q: Spot): Box[] => q.stack.map((c, j) => {
  const x = q.x + 13 * q.scale * q.face * (isSleeper(c) ? -1 : 1), t = q.y - (24 + j * PITCH) * q.scale;
  return { l: x - 4 * q.scale, r: x + 4 * q.scale, t, b: t + 11 * q.scale };
});
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
/** How much of `back` is behind `front`, from 0 to 1. */
export function hidden(front: Spot, back: Spot): number {
  const b = box(back);
  return shared(box(front), b) / ((b.r - b.l) * Math.min(b.b - b.t, 24));
}
/** The most covered head in `back`, from 0 to 1. */
export function headHidden(front: Spot, back: Spot): number {
  return Math.max(0, ...heads(back).map((h) => shared(box(front), h) / ((h.r - h.l) * (h.b - h.t))));
}
/**
 * Where everything stands, back to front. Neighbours may overlap, but when a stack would hide the camel or tile
 * behind it, the two step slightly apart sideways, whichever way round shows the most. Sizes never change here.
 */
export function arrange(g: Geo, board: Board, tiles: number[]): Spot[] {
  const spots: Spot[] = board.flatMap((stack, pos) => (stack.length ? [{ pos, stack, moved: false, ...layout(g, pos, stack.length) }] : []));
  for (const pos of tiles) {
    if (board[pos]?.length) continue;
    const [x, y, dx, dy] = g.centre(pos);
    spots.push({ pos, stack: [], x, y: y + 10, scale: 1, face: 1, dx, dy, moved: false });
  }
  spots.sort((a, b) => b.y - a.y);
  const clamp = (x: number) => Math.min(W - EDGE, Math.max(EDGE, x));
  const blocked = (front: Spot, back: Spot) => hidden(front, back) > 0.3 || headHidden(front, back) > 0.3;
  spots.forEach((back, i) => {
    for (let j = i - 1; j >= 0; j--) {
      const front = spots[j];
      if (!front.stack.length || back.moved || !blocked(front, back)) continue;
      const options = STEPS.flatMap((step) => [1, -1].map((side) => {
        // Whatever one cannot step because of the screen edge, the other steps instead.
        const want = front.moved ? front.x : front.x - side * step, fx = front.moved ? front.x : clamp(want);
        const bx = clamp(back.x + side * (step + Math.abs(want - fx)));
        const spare = Math.abs(back.x + side * step - bx) * (Math.abs(bx - back.x) < step ? 1 : 0);
        const f = { ...front, x: front.moved ? fx : clamp(fx - side * spare) }, b = { ...back, x: bx };
        const rest = spots.slice(0, i).filter((q) => q !== front && q.stack.length);
        return { fx: f.x, bx, cost: [f, ...rest].reduce((n, q) => n + 2 * headHidden(q, b) + 0.3 * hidden(q, b), step / 20) };
      }));
      // Longer steps cost more, so they are only taken where a short one would leave a head covered.
      const best = options.reduce((a, o) => (o.cost < a.cost ? o : a));
      front.x = best.fx; back.x = best.bx; front.moved = back.moved = true;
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
