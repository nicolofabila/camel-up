import { play } from './sound';

const still = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sends up to six coins from one element to another. */
export function flyCoins(from: Element, to: HTMLElement, n: number, landed?: () => void) {
  if (still()) { landed?.(); return; }
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), coins = Math.min(n, 6);
  const x = a.left + a.width / 2, y = a.top + a.height / 2, X = b.left + b.width / 2, Y = b.top + b.height / 2;
  for (let i = 0; i < coins; i++) {
    const c = document.createElement('i');
    c.className = 'coin flying'; document.body.append(c);
    const fly = c.animate([
      { transform: `translate(${x}px, ${y}px)` },
      { transform: `translate(${(x + X) / 2 + (i % 2 ? 24 : -24)}px, ${(y + Y) / 2}px) scale(1.7)` },
      { transform: `translate(${X}px, ${Y}px)` },
    ], { duration: 520, delay: i * 70, easing: 'steps(14)', fill: 'both' });
    fly.onfinish = () => {
      c.remove();
      if (i === coins - 1) { landed?.(); to.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' }); }
    };
  }
}

/** Pays whoever earned coins from the middle of the track, and marks what anyone lost. */
export function payOut(before: Record<string, number>, after: Record<string, number>, from: Element | null) {
  if (!from || still()) return;
  let paid = false;
  for (const id of Object.keys(after)) {
    const n = after[id] - (before[id] ?? after[id]);
    const chip = n && document.querySelector<HTMLElement>(`.chip[data-id="${id}"]`);
    if (!chip) continue;
    const b = chip.getBoundingClientRect();
    const say = () => {
      const s = document.createElement('span');
      s.className = `gain ${n > 0 ? '' : 'loss'}`; s.textContent = n > 0 ? `+${n}` : String(n);
      s.style.left = `${b.right}px`; s.style.top = `${b.bottom}px`;
      document.body.append(s); setTimeout(() => s.remove(), 1000);
    };
    if (n < 0) say(); else { paid = true; flyCoins(from, chip, n, say); }
  }
  if (paid) setTimeout(() => play('coin'), 480);
}
