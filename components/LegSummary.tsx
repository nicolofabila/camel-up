'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { camelName, partnerOf, ranking, type View } from '@/lib/engine';
import { BetCard, Btn, Coin, Face, Portrait, signed } from './bits';
import { flyCoins } from './coins';
import { celebrate, hush, play } from './sound';

/** 0 lined up, 1 running, 2 photo flash, 3 on the blocks, 4 paying out. */
const STAGES = [80, 1300, 450, 1100];
const PAY_MS = 340;

/** A photo finish, then every bet is settled one player at a time. A tap skips to the end. */
export function LegSummary({ view, ready, busy, onOver, chat }: { view: View; chat: ReactNode; ready: () => void; busy: boolean; onOver: () => void }) {
  const s = view.summary!, rows = s.rows, last = STAGES.length;
  const [step, setStep] = useState(0);
  const [paid, setPaid] = useState(0);
  const list = useRef<HTMLUListElement>(null), stage = useRef<HTMLButtonElement>(null);
  const done = step === last && paid >= rows.length;
  const me = view.players.find((p) => p.id === view.you);
  const mine = rows.find((r) => r.id === view.you);
  const name = (id: string) => (id === view.you ? 'You' : view.players.find((p) => p.id === id)?.name ?? '?');
  const skip = () => { if (!done) hush(); setStep(last); setPaid(rows.length); };
  useEffect(() => { if (view.phase === 'over') celebrate('finish'); return hush; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) skip(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (step === last) return;
    if (step === 1) play('gallop'); else if (step === 2) play('snap'); else if (step === 3) celebrate('leader');
    const t = setTimeout(() => setStep(step + 1), STAGES[step]);
    return () => clearTimeout(t);
  }, [step, last]);
  useEffect(() => {
    if (step !== last || paid >= rows.length) return;
    const t = setTimeout(() => {
      const row = list.current?.children[paid] as HTMLElement | undefined, won = rows[paid].total;
      row?.scrollIntoView({ block: 'nearest' });
      const purse = row?.querySelector<HTMLElement>('.num');
      if (won > 0 && purse && stage.current) flyCoins(stage.current, purse, won);
      play(won > 0 ? 'coin' : 'step');
      setPaid(paid + 1);
    }, PAY_MS);
    return () => clearTimeout(t);
  }, [step, paid, last, rows]);
  useEffect(() => {
    if (!done || !mine) return;
    const row = list.current?.querySelector('.me');
    row?.scrollIntoView({ block: 'nearest' });
    if (mine.total < 0) hush();
    if (mine.total) play(mine.total > 0 ? 'won' : 'lost');
    if (mine.total >= 5) celebrate('bigwin');
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  // Places before and after the leg's bets were settled.
  const place = (coins: number, all: number[]) => all.filter((c) => c > coins).length;
  const now = rows.map((r) => r.coins), then = rows.map((r) => r.coins - r.total);
  const top = Math.max(...now);
  const call = (n: number) => {
    const who = rows.filter((r) => r.total === n);
    return who.length > 2 ? `${who.length} players` : who.map((r) => name(r.id)).join(' & ');
  };
  const best = Math.max(...rows.map((r) => r.total)), worst = Math.min(...rows.map((r) => r.total));
  const tail = ranking(view.board).at(-1);
  const n = view.players.filter((p) => p.ready).length;
  const myMate = view.players.find((p) => p.id === partnerOf(view.teams, view.you));

  return (
    <div className="results leg">
      {chat}
      <h1 className={step > 2 ? 'gold bang' : ''} key={step > 2 ? 'b' : 'a'} aria-live="polite">{step > 2 ? `${camelName(s.first)} leads!` : `Leg ${s.leg} finish`}</h1>
      <button type="button" className={`finish at${step}`} ref={stage} onClick={skip} aria-label={`${camelName(s.first)} leads, ${camelName(s.second)} is second. Skip the animation`}>
        <i className="post" />
        <i className="rays" />
        <i className="block one" style={{ backgroundImage: `url(/sprites/leg1-${s.first}.png)` }}>1</i><i className="block two" style={{ backgroundImage: `url(/sprites/leg2-${s.second}.png)` }}>2</i>
        {tail && tail !== s.first && tail !== s.second && <span className="runner tail"><Portrait c={tail} /><em>Z</em></span>}
        <span className="runner second"><Portrait c={s.second} /></span>
        <span className="runner first"><Portrait c={s.first} /></span>
        {step === 3 && Array.from({ length: 16 }, (_, i) => <i key={i} className={`bit ${s.first}`} style={{ left: `${30 + (i * 23) % 42}%`, animationDelay: `${(i % 5) * 0.06}s` }} />)}
        <i className="flash" />
      </button>
      <div className="verdict" aria-live="polite">{done ? <>
        <b className={!mine?.total ? '' : mine.total > 0 ? 'up' : 'down'}>{!mine?.total ? 'You broke even' : `You ${mine.total > 0 ? 'won' : 'lost'} ${signed(mine.total)}`}</b>
        <span>{mine?.bonus && myMate ? <span className="teal">+{mine.bonus} from {myMate.name}</span>
          : best > 0 ? <>Best call: {call(best)} <span className="up">{signed(best)}</span></>
          : worst < 0 ? <>Ouch: {call(worst)} <span className="down">{signed(worst)}</span></> : 'Nobody won or lost'}</span>
      </> : step > 2 && <span className="gold">{camelName(s.second)} is second and pays 1</span>}</div>
      <div className="line"><span>Bets</span><span>Won / Coins</span></div>
      <ul className="scroll" ref={list}>{rows.map((r, k) => {
        const p = view.players.find((q) => q.id === r.id);
        const mate = view.players.find((q) => q.id === partnerOf(view.teams, r.id));
        const out = k < paid, moved = place(then[k], then) - place(now[k], now);
        return (
          <li key={r.id} className={`rowcard ${r.id === view.you ? 'me' : ''} ${out ? 'settled' : ''}`}>
            <Face p={p} /><span className="who">{r.id === view.you ? 'YOU' : p?.name}{mate && <em>+ {mate.id === view.you ? 'YOU' : mate.name}</em>}</span>
            <span className="bets">{mate && <span className="bonus" role="img" aria-label={`Partner ${mate.name}, bonus ${r.bonus ?? 0}`}><Face p={mate} />+{r.bonus ?? 0}</span>}
              {r.tickets.length ? r.tickets.map((t, i) => <span key={i} className={out ? (t.won > 0 ? 'hit' : 'miss') : ''}><BetCard c={t.camel} n={t.value} /></span>) : <i>No bet</i>}</span>
            <span className="tally">{out && <span className={r.total > 0 ? 'up' : r.total < 0 ? 'down' : 'same'} style={{ display: 'inline-block' }}>{signed(r.total)}</span>}</span>
            <span className="num"><Coin />{out ? r.coins : then[k]}</span>
            <span className="rank">{done && now[k] === top && <i className="crown" role="img" aria-label="Most coins" />}{done && moved !== 0 && <i className={moved > 0 ? 'climb' : 'drop'} role="img" aria-label={moved > 0 ? 'Moved up' : 'Moved down'} />}</span>
          </li>
        );
      })}</ul>
      {view.phase === 'over' ? <Btn onClick={onOver}>Race bets</Btn>
        : <Btn disabled={busy || me?.ready} sub={`${n} of ${view.players.length} ready`} onClick={ready}>{me?.ready ? 'Waiting' : 'Ready'}</Btn>}
    </div>
  );
}
