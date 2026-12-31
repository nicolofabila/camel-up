'use client';
import { useEffect, useRef, useState } from 'react';
import { camelName, type Pile, type View } from '@/lib/engine';
import { BetCard, Btn, Coin, Face, Portrait, signed } from './bits';
import { play } from './sound';

export function LegSummary({ view, ready, busy, onOver }: { view: View; ready: () => void; busy: boolean; onOver: () => void }) {
  const s = view.summary!;
  const over = view.phase === 'over';
  const me = view.players.find((p) => p.id === view.you);
  const n = view.players.filter((p) => p.ready).length;
  return (
    <div className="results">
      <h1>Leg {s.leg} over</h1>
      <p className="gold">{camelName(s.first)} leads, then {camelName(s.second)}</p>
      <div className="stage"><Portrait c={s.first} big /><Portrait c={s.second} /></div>
      <div className="line"><span>Bets</span><span>Won / Coins</span></div>
      <ul className="scroll">{s.rows.map((r) => {
        const p = view.players.find((q) => q.id === r.id);
        return (
          <li key={r.id} className={r.id === view.you ? 'rowcard me' : 'rowcard'}>
            <Face p={p} /><span className="who">{r.id === view.you ? 'YOU' : p?.name}</span>
            <span className="bets">{!!r.bonus && <span className="bonus">Team +{r.bonus}</span>}{r.tickets.length ? r.tickets.map((t, i) => <BetCard key={i} c={t.camel} n={t.value} />) : !r.bonus && <i>No bet</i>}</span>
            <span className={r.total > 0 ? 'up' : r.total < 0 ? 'down' : 'same'}>{signed(r.total)}</span><span className="num"><Coin />{r.coins}</span>
          </li>
        );
      })}</ul>
      {over ? <Btn onClick={onOver}>Race bets</Btn>
        : <Btn disabled={busy || me?.ready} sub={`${n} of ${view.players.length} ready`} onClick={ready}>{me?.ready ? 'Waiting' : 'Ready'}</Btn>}
    </div>
  );
}

export function Results({ view, again, leave }: { view: View; again: () => void; leave: () => void }) {
  const f = view.final!;
  const all = (['winner', 'loser'] as Pile[]).flatMap((pile) => f.piles[pile].map((b, i) => ({ ...b, pile, i })));
  const [open, setOpen] = useState(0);
  const [done, setDone] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (open >= all.length) return;
    const t = setTimeout(() => { setOpen(open + 1); play(all[open].won > 0 ? 'coin' : 'step'); }, 900);
    return () => clearTimeout(t);
  }, [open, all.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { list.current?.querySelector('.next')?.scrollIntoView({ block: 'nearest' }); }, [open]);
  const name = (id: string) => (id === view.you ? 'YOU' : view.players.find((p) => p.id === id)?.name ?? '?');

  if (!done) return (
    <div className="results">
      <h1>Race over</h1>
      <p className="gold">{camelName(f.winner)} wins, {camelName(f.loser)} is last</p>
      <div className="stage"><Portrait c={f.winner} big /><Portrait c={f.loser} /></div>
      <ul className="scroll" ref={list}>
        {(['winner', 'loser'] as Pile[]).map((pile) => [
          <li key={pile} className={`pilehead ${pile}`}>{pile} pile</li>,
          !f.piles[pile].length && <li key={pile + '0'} className="rowcard"><i>No bets</i></li>,
          ...all.map((b, k) => b.pile === pile && (
            <li key={k} className={`rowcard tall ${k < open ? (b.won > 0 ? 'right' : 'wrong') : k === open ? 'next' : ''}`}>
              <b>{b.i + 1}</b><Face p={view.players.find((p) => p.id === b.owner)} /><span className="who">{name(b.owner)}</span>
              {k < open ? <><Portrait c={b.camel} /><b className={b.won > 0 ? 'up' : 'down'}>{signed(b.won)}</b></> : <><i className="back" /><span className="gold">{k === open ? 'Next' : ''}</span></>}
            </li>
          )),
        ])}
      </ul>
      <Btn tone={open >= all.length ? 'gold' : 'dark'} onClick={() => { setDone(true); play('end'); }}>{open >= all.length ? 'Final ranking' : 'Skip'}</Btn>
    </div>
  );

  const ranked = [...view.players].sort((a, b) => b.coins - a.coins);
  const place = (coins: number) => 1 + ranked.filter((p) => p.coins > coins).length;
  const top = ranked.filter((p) => p.coins === ranked[0].coins);
  return (
    <div className="results">
      <h1 className="gold">{top.length > 1 ? 'A tie!' : top[0].id === view.you ? 'You win!' : `${top[0].name} wins!`}</h1>
      <div className="podium">{[1, 0, 2].map((i) => ranked[i] && (
        <div key={i}><Face p={ranked[i]} /><span className={ranked[i].id === view.you ? 'gold' : ''}>{name(ranked[i].id)}</span><span className="num"><Coin />{ranked[i].coins}</span><div className={`step s${i + 1}`}>{place(ranked[i].coins)}</div></div>
      ))}</div>
      <ul className="scroll">{ranked.slice(3).map((p) => (
        <li key={p.id} className={p.id === view.you ? 'rowcard me' : 'rowcard'}><i>{place(p.coins)}</i><Face p={p} /><span className="who wide">{name(p.id)}</span><span className="num"><Coin />{p.coins}</span></li>
      ))}</ul>
      <Btn onClick={again}>Play again</Btn>
      <Btn tone="dark" onClick={leave}>Leave room</Btn>
    </div>
  );
}
