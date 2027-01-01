'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { camelName, type Pile, type View } from '@/lib/engine';
import { Btn, Coin, Face, Portrait, signed } from './bits';
import { flyCoins } from './coins';
import { celebrate, hush, play } from './sound';

/** The finale: the winner under the finish gate, last place in the rain, and the players watching as each race bet flips. */
export function Results({ view, again, leave, chat }: { view: View; chat: ReactNode; again: () => void; leave: () => void }) {
  const f = view.final!;
  const all = (['winner', 'loser'] as Pile[]).flatMap((pile) => f.piles[pile].map((b, i) => ({ ...b, pile, i })));
  const [open, setOpen] = useState(-1);              // -1 while the winner arrives, then how many bets are face up
  const [done, setDone] = useState(false);
  const list = useRef<HTMLUListElement>(null), scene = useRef<HTMLDivElement>(null);
  const settled = open >= all.length;
  const mine = all.filter((b) => b.owner === view.you);
  const sum = all.slice(0, Math.max(0, open)).reduce((n, b) => n + (b.owner === view.you ? b.won : 0), 0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setOpen(all.length); return; }
    play('gate');
    const t = setTimeout(() => celebrate('crowned'), 1000);     // as the winner lands on the block
    return () => { clearTimeout(t); hush(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (settled) return;
    const t = setTimeout(() => {
      const b = all[open], prize = b && list.current?.querySelector<HTMLElement>('.next > :last-child');
      if (b && prize && scene.current && b.won > 0) flyCoins(scene.current, prize, b.won);
      if (b) play(b.won > 0 ? 'coin' : 'step');
      if (b && b.won > 0) celebrate('hit');
      setOpen(open + 1);
    }, open < 0 ? 1700 : Math.max(500, 950 - all.length * 25));
    return () => clearTimeout(t);
  }, [open, settled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (settled) { if (sum) play(sum > 0 ? 'won' : 'lost'); if (sum >= 5) celebrate('bigwin'); return; }
    list.current?.querySelector('.next')?.scrollIntoView({ block: 'nearest' });
  }, [open, settled]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = (id: string) => (id === view.you ? 'YOU' : view.players.find((p) => p.id === id)?.name ?? '?');
  if (done) return <Ranking view={view} again={again} leave={leave} chat={chat} name={name} />;

  const flipped = open > 0 && !settled ? all[open - 1] : undefined;
  const net = (id: string) => all.reduce((n, b) => n + (b.owner === id ? b.won : 0), 0);
  const hits = all.filter((b) => b.won > 0).length;
  return (
    <div className="results finale">
      {chat}
      <h1 className="gold bang" aria-live="polite">{camelName(f.winner)} wins!</h1>
      <div className="gala" ref={scene} role="img" aria-label={`${camelName(f.winner)} wins the race, ${camelName(f.loser)} is last`}>
        <i className="rays" />
        {[0, 1, 2, 3].map((i) => <i key={i} className={`spark k${i}`} />)}
        <i className="gate" />
        <i className="plinth" style={{ backgroundImage: `url(/sprites/leg1-${f.winner}.png)` }}>1</i>
        <span className="champ"><i className="crown" /><Portrait c={f.winner} /></span>
        <span className="soggy"><i className="cloud" /><i className="rain" /><Portrait c={f.loser} /></span>
        <div className="crowd">{view.players.map((p, i) => {
          // Each bet gets a reaction; at the end everyone who came out ahead cheers.
          const mood = settled ? (net(p.id) > 0 ? 'joy' : '') : flipped?.owner === p.id ? (flipped.won > 0 ? 'joy' : 'sulk') : '';
          return <span key={mood ? `${p.id}${open}` : p.id} data-id={p.id} className={`fan ${mood}`} style={{ animationDelay: mood ? '0s' : `${(i * 0.17) % 0.7}s` }}><Face p={p} /></span>;
        })}</div>
      </div>
      <div className="verdict" aria-live="polite">
        <b className={sum > 0 ? 'up' : sum < 0 ? 'down' : ''} key={sum}>{mine.length ? `Your race bets ${signed(sum)}` : 'You made no race bets'}</b>
        <span className="gold">{!settled ? `${camelName(f.loser)} came last` : all.length ? `${hits} of ${all.length} bets came true` : 'Nobody bet on the race'}</span>
      </div>
      <ul className="scroll" ref={list}>
        {(['winner', 'loser'] as Pile[]).map((pile) => [
          <li key={pile} className={`pilehead ${pile}`}><span>Race {pile}</span><Portrait c={f[pile]} /><span>{camelName(f[pile])}</span></li>,
          !f.piles[pile].length && <li key={pile + '0'} className="rowcard"><i>No bets</i></li>,
          ...all.map((b, k) => b.pile === pile && (
            <li key={k} className={`rowcard tall ${b.owner === view.you ? 'own' : ''} ${k < open ? (b.won > 0 ? 'right' : 'wrong') : k === open ? 'next' : ''}`}>
              <b>{b.i + 1}</b><Face p={view.players.find((p) => p.id === b.owner)} /><span className="who">{name(b.owner)}</span>
              {k < open ? <><span className="turned"><Portrait c={b.camel} /></span><b className={b.won > 0 ? 'up' : 'down'}>{signed(b.won)}</b></> : <><i className="back" /><span className="gold">{k === open ? '?' : ''}</span></>}
            </li>
          )),
        ])}
      </ul>
      <Btn tone={settled ? 'gold' : 'dark'} onClick={() => { hush(); if (settled) setDone(true); else setOpen(all.length); }}>{settled ? 'Final ranking' : 'Skip'}</Btn>
    </div>
  );
}

/** Counts up from last place. The podium rises third, second, then the winner after a drum roll. */
function Ranking({ view, again, leave, chat, name }: { view: View; again: () => void; leave: () => void; chat: ReactNode; name: (id: string) => string }) {
  const ranked = [...view.players].sort((a, b) => b.coins - a.coins);
  const total = ranked.length;
  const [out, setOut] = useState(0);
  const win = () => { play('champion'); celebrate(view.players.find((p) => p.id === view.you)?.coins === ranked[0].coins ? 'victory' : 'champion'); };
  const next = total - 1 - out;             // index in `ranked` of whoever is revealed next
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setOut(99); win(); }
    return hush;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (next < 0) return;
    if (next === 0) play('drum');
    const t = setTimeout(() => {
      setOut((n) => n + 1);
      if (next === 0) { win(); return; }
      play(next === 1 ? 'second' : next === 2 ? 'third' : 'step');
      if (next < 3) celebrate('place');
    }, next === 0 ? 1500 : next < 3 ? 1000 : 450);
    return () => clearTimeout(t);
  }, [next]); // eslint-disable-line react-hooks/exhaustive-deps
  const isOut = (i: number) => i > next;
  const finished = next < 0;
  const place = (coins: number) => 1 + ranked.filter((p) => p.coins > coins).length;
  const top = ranked.filter((p) => p.coins === ranked[0].coins);
  return (
    <div className="results">
      {chat}
      {finished && <div className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.13) % 1.4}s`, animationDuration: `${1.8 + ((i * 7) % 10) / 8}s` }} />)}</div>}
      <h1 className="gold" aria-live="polite">{!finished ? (next === 0 ? 'The winner is' : 'Final ranking') : top.length > 1 ? 'A tie!' : top[0].id === view.you ? 'You win!' : `${top[0].name} wins!`}</h1>
      <div className="podium">{[1, 0, 2].map((i) => ranked[i] && (
        <div key={i} className={isOut(i) ? `rise r${i + 1}` : 'unseen'}>{i === 0 && <i className="rays" />}<span className="wearer">{place(ranked[i].coins) === 1 && <i className="crown" />}<Face p={ranked[i]} /></span><span className={ranked[i].id === view.you ? 'gold' : ''}>{name(ranked[i].id)}</span><span className="num"><Coin />{ranked[i].coins}</span><div className={`step s${i + 1}`}>{place(ranked[i].coins)}</div></div>
      ))}</div>
      <ul className="scroll">{ranked.slice(3).map((p, i) => (
        <li key={p.id} className={`rowcard ${p.id === view.you ? 'me' : ''} ${isOut(i + 3) ? 'slide' : 'unseen'}`}><i>{place(p.coins)}</i><Face p={p} /><span className="who wide">{name(p.id)}</span><span className="num"><Coin />{p.coins}</span></li>
      ))}</ul>
      {finished ? <><Btn onClick={again}>Play again</Btn><Btn tone="dark" onClick={leave}>Leave room</Btn></>
        : <Btn tone="dark" onClick={() => { hush(); setOut(total); win(); }}>Skip</Btn>}
    </div>
  );
}
