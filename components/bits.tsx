'use client';
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { camelName, type Camel, type Racer } from '@/lib/engine';
import { DENSITY, drawStack, loadSheets, PITCH } from './pixels';

type Tone = 'gold' | 'cream' | 'dark' | 'teal' | 'red';
export function Btn({ tone = 'gold', sub, children, className = '', ...rest }: { tone?: Tone; sub?: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${tone} ${className}`} {...rest}><b>{children}</b>{sub && <span>{sub}</span>}</button>;
}
export const Coin = () => <i className="coin" aria-label="coins" />;
/* eslint-disable @next/next/no-img-element */
export const Portrait = ({ c, big }: { c: Racer; big?: boolean }) => <img className={big ? 'portrait big' : 'portrait'} src={`/sprites/${c}-card.png`} alt={camelName(c)} />;
/** The player's character. Rooms opened before characters existed fall back to the first one. */
export const Face = ({ p }: { p?: { face?: number } }) => <img className="face" src={`/sprites/face-${p?.face ?? 0}.png`} alt="" />;
export const BetCard = ({ c, n }: { c: Racer; n: number }) => (
  <span className={`held ${c}`} role="img" aria-label={`${camelName(c)}, pays ${n}`}><b>{n}</b><Portrait c={c} /></span>
);
export const Head = ({ c }: { c: Camel }) => <img className="head" src={`/sprites/${c}-head.png`} alt={camelName(c)} />;
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function StackPicture({ stack, scale }: { stack: Camel[]; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = 28 + (stack.length - 1) * PITCH, key = stack.join();
  useEffect(() => {
    let live = true;
    void loadSheets().then((s) => {
      const ctx = live && ref.current?.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0); ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 44, h);
      drawStack(ctx, s, key.split(',') as Camel[], 24, h - 3);
    });
    return () => { live = false; };
  }, [key, h]);
  return <canvas ref={ref} width={44 * DENSITY} height={h * DENSITY} className="pix" style={{ width: `calc(var(--u) * ${44 * scale})` }} role="img" aria-label={`From the top: ${[...stack].reverse().map(camelName).join(', ')}`} />;
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [close]);
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <h2>{title}</h2>
      <div className="scroll">{children}</div>
      <Btn onClick={close} autoFocus>Close</Btn>
    </div>
  );
}

export function Rules() {
  return (
    <div className="rules">
      <p>Win coins by guessing how the camels will finish. Most coins at the end wins.</p>
      <h3>Your turn: do one thing</h3>
      <p><b>Roll.</b> Earn 1 coin. A camel walks 1 to 3 spaces and carries everyone on its back. The top camel of the front stack is leading.</p>
      <p><b>Leg bet.</b> Tap a camel card. If it leads when the leg ends you win the number shown. Second place pays 1. Anything else costs 1.</p>
      <p><b>Winner or Loser.</b> Secretly pick who will be first or last in the whole race. Early correct bets pay 8, 5, 3, 2, then 1. Wrong ones cost 1. Each camel can be used once.</p>
      <p><b>Tile.</b> Put it on an empty space, not beside another tile. A stack that lands there gives you 1 coin and moves 1 ahead, or 1 back and underneath. Tiles are picked up after each leg.</p>
      <p><b>Team.</b> With four or more players, pick a partner for the rest of the leg. When it ends you each also earn the other&apos;s best winning leg bet. Losses are not shared.</p>
      <h3>Legs</h3>
      <p>There are six dice, one for each racer and one shared by the sleepwalkers. A leg ends after five rolls, so one die always stays in.</p>
      <h3>Sleepwalkers</h3>
      <p>The white and black camels walk backwards and take riders with them. If one crosses the start line, its riders get off on space 1.</p>
      <h3>The end</h3>
      <p>The race stops as soon as a racer crosses the line.</p>
    </div>
  );
}
