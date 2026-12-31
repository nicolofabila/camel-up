'use client';
import { useEffect, useState } from 'react';
import { camelName, diceLeft, isSleeper, SLEEPERS, type Rolled, type RollEvent } from '@/lib/engine';
import { play } from './sound';

const COLOUR_MS = 850, NUMBER_MS = 1450;
export const SHOW_MS = 2000;
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8] };

export function DieFace({ d, fresh }: { d?: Rolled; fresh: boolean }) {
  if (!d) return <span className="die" aria-label="Not rolled yet" />;
  return (
    <span className={`die ${d.camel} ${fresh ? 'fresh' : ''}`} role="img" aria-label={`${camelName(d.camel)} ${d.n}`}>
      {Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[d.n].includes(i) ? 'pip' : ''} />)}
    </span>
  );
}


const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * One big die: it tumbles through every colour still in, settles on a colour, then on a number.
 * With no event yet (you tapped, the server has not answered) it just keeps tumbling.
 */
export function DiceShow({ ev, who, before }: { ev: RollEvent | null; who: string; before: Rolled[] }) {
  const [stage, setStage] = useState<'tumble' | 'colour' | 'number'>('tumble');
  const [face, setFace] = useState<Rolled>({ camel: 'red', n: 1 });
  const [turn, setTurn] = useState(0);
  const pool = diceLeft(before).join();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const t0 = performance.now();
    const step = () => {
      const t = performance.now() - t0;
      if (ev && t >= NUMBER_MS) {
        setFace({ camel: ev.camel, n: ev.n }); setStage('number'); setTurn(0); play('land');
        return;
      }
      const settled = !!ev && t >= COLOUR_MS;
      if (ev && settled) setStage((s) => { if (s === 'tumble') play(isSleeper(ev.camel) ? 'sleepy' : 'colour'); return 'colour'; });
      else play('tick');
      setFace((f) => {
        const die = any(pool.split(',') as ReturnType<typeof diceLeft>);
        return { camel: ev && settled ? ev.camel : die === 'sleep' ? any(SLEEPERS) : die, n: (f.n % 3) + 1 };
      });
      setTurn((q) => q + 1);
      // Slows down as it is about to settle.
      timer = setTimeout(step, !ev ? 70 : settled ? 110 : 60 + 90 * (t / COLOUR_MS) ** 2);
    };
    step();
    return () => clearTimeout(timer);
  }, [ev, pool]);

  const known = ev && stage !== 'tumble';
  return (
    <div className={`show ${stage}`}>
      <span>{who} {who === 'YOU' ? 'roll' : 'rolls'}</span>
      <div className={`bigdie t${turn % 4}`}>
        <DieFace d={face} fresh={stage === 'number'} />
        {stage === 'number' && ev && <span className={`burst ${ev.camel}`} aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>}
      </div>
      <b className="gold" aria-live="polite">{!known ? '...' : isSleeper(ev.camel) && stage === 'colour' ? 'Wrong way!' : `${camelName(ev.camel)} ${stage === 'number' ? ev.n : '?'}`}</b>
    </div>
  );
}
