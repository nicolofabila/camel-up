'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  camelName, DICE_PER_LEG, FINISH, isSleeper, oddsFor, openPartners, partnerOf, nextTicket, NUDGE_MS, RACERS, SPACES, TEAM_MIN, TICKETS, tileSpaces,
  type Board, type Pile, type Racer, type RollEvent, type Rolled, type View,
} from '@/lib/engine';
import type { Room } from './App';
import { BetCard, Btn, Coin, Face, Portrait, Rules, Sheet, StackPicture } from './bits';
import { ChatBox } from './Chat';
import { trackHalf } from './fit';
import { LogList, What } from './LogList';
import { DiceShow, DieFace, SHOW_MS } from './DiceShow';
import { arrange, DENSITY, drawCamels, drawTrack, geometry, loadSheets, W, type Hop, type Sheets } from './pixels';
import { LegSummary } from './Results';
import { play, setSound, soundOn } from './sound';

type Shown = { board: Board; dice: Rolled[]; last: { player: string; camel: RollEvent['camel']; n: number } | null; leg: number; coins: Record<string, number>; log: View['log'] };
type Plan = { kind: 'leg'; camel: Racer } | { kind: 'race'; pile: Pile; camel: Racer | null } | { kind: 'tile'; space: number | null; dir: 1 | -1 } | { kind: 'team'; id: string | null } | null;

/** Plays rolls back one at a time, so nobody misses a move between updates. */
function usePlayback(view: View) {
  const settled = useCallback((v: View): Shown => {
    const e = v.dice.length ? v.events[v.events.length - 1] : undefined;
    return { board: v.board, dice: v.dice, last: e ?? null, leg: v.leg, coins: Object.fromEntries(v.players.map((p) => [p.id, p.coins])), log: v.log };
  }, []);
  const [shown, setShown] = useState(() => settled(view));
  const [hop, setHop] = useState<Hop | null>(null);
  const [moving, setMoving] = useState(false);
  const [rolling, setRolling] = useState<RollEvent | null>(null);
  const seen = useRef(view.nextEvent);
  const latest = useRef(view);
  const running = useRef(false);
  const live = useRef(true);
  latest.current = view;

  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    if (running.current) return;
    const nextUp = () => latest.current.events.find((e) => e.id >= seen.current);
    if (!nextUp()) { setShown(settled(view)); return; }
    running.current = true; setMoving(true);
    const animate = (ms: number, frame: (t: number) => void) => new Promise<void>((ok) => {
      const t0 = performance.now();
      const f = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        if (!live.current) return ok();
        frame(t); if (t < 1) requestAnimationFrame(f); else ok();
      };
      requestAnimationFrame(f);
    });
    void (async () => {
      for (let e = nextUp(); e && live.current; e = nextUp()) {
        const ev = e;
        seen.current = ev.id + 1;
        const behind = latest.current.events.filter((q) => q.id > ev.id).length;
        const quick = behind > 1 || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (quick) play('roll');
        else {
          // The dice land before anything else on screen gives the result away.
          setRolling(ev);
          await new Promise((ok) => setTimeout(ok, SHOW_MS));
          setRolling(null);
          const crowd = new Set(ev.group);
          setShown((s) => ({ ...s, dice: ev.dice, last: ev, board: s.board.map((st) => st.filter((c) => !crowd.has(c))) }));
          const back = isSleeper(ev.camel);
          const end = back && ev.to > ev.from ? ev.to - SPACES : ev.to;
          const hops = Math.max(1, Math.abs(end - ev.from));
          let step = -1;
          await animate(200 * hops + 100, (t) => {
            const at = t * hops;
            if (Math.floor(at) !== step) { step = Math.floor(at); play('step'); }
            const pos = ev.from + (end - ev.from) * t;
            setHop({ group: ev.group, pos, lift: Math.abs(Math.sin(at * Math.PI)) * 7 });
          });
        }
        setHop(null);
        setShown((s) => ({ ...s, board: ev.board, dice: ev.dice, last: ev }));
        if (ev.hit) play('coin');
        await new Promise((ok) => setTimeout(ok, quick ? 80 : ev.dice.length >= DICE_PER_LEG ? 1100 : 250));
      }
      running.current = false;
      if (live.current) { setShown(settled(latest.current)); setMoving(false); }
    })();
  }, [view, settled]);
  // A roll that has arrived but not started playing already counts as moving.
  return { shown, hop, moving: moving || view.events.some((e) => e.id >= seen.current), rolling };
}

/** Nine cards fit. Your own always show, in order; other players' cards fill the rest. */
function pileCards(bets: View['race'][Pile]) {
  let room = 9 - bets.filter((b) => b.camel).length;
  return bets.filter((b) => b.camel || room-- > 0);
}

/** Sends coins from the middle of the track to whoever earned them, and marks what anyone lost. */
function payOut(before: Record<string, number>, after: Record<string, number>, from: Element | null) {
  if (!from || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect();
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
    if (n < 0) { say(); continue; }
    paid = true;
    const coins = Math.min(n, 6);
    for (let i = 0; i < coins; i++) {
      const c = document.createElement('i');
      c.className = 'coin flying'; document.body.append(c);
      const x = a.left + a.width / 2, y = a.top + a.height / 2, X = b.left + b.width / 2, Y = b.top + b.height / 2;
      const fly = c.animate([
        { transform: `translate(${x}px, ${y}px)` },
        { transform: `translate(${(x + X) / 2 + (i % 2 ? 24 : -24)}px, ${(y + Y) / 2}px) scale(1.7)` },
        { transform: `translate(${X}px, ${Y}px)` },
      ], { duration: 520, delay: i * 70, easing: 'steps(14)', fill: 'both' });
      fly.onfinish = () => {
        c.remove();
        if (i === coins - 1) { say(); chip.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' }); }
      };
    }
  }
  if (paid) setTimeout(() => play('coin'), 480);
}

export function Race({ view, room, onOver, chat }: { view: View; chat: ReactNode; room: Room; onOver: () => void }) {
  const { shown, hop, moving, rolling } = usePlayback(view);
  const [thrown, setThrown] = useState(false);       // my tap, before the server answers
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sheets, setSheets] = useState<Sheets | null>(null);
  const [hh, setHh] = useState(100);
  const [plan, setPlan] = useState<Plan>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [panel, setPanel] = useState<'log' | 'menu' | 'rules' | 'kick' | null>(null);
  const [looking, setLooking] = useState<string | null>(null);
  const [sound, setSoundState] = useState(true);
  const [clock, setClock] = useState(0);
  const [desk, setDesk] = useState(false);
  const [hints, setHints] = useState(false);
  const taps = useRef<number[]>([]);
  // Hidden switch for the host: five quick taps on the leg title show or hide the odds, on this phone only.
  const secretTap = () => {
    if (view.host !== view.you) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length >= 5) { taps.current = []; setHints(!hints); play('coin'); }
  };

  const players = view.players, count = players.length;
  const turn = players[view.turn];
  const mine = view.phase === 'play' && turn.id === view.you && !moving;
  const free = mine && !room.busy;
  const tag = (id: string) => (id === view.you ? 'YOU' : players.find((p) => p.id === id)?.tag ?? '?');
  const twoRows = count > 4;
  const kickable = view.host === view.you ? players.filter((p) => !p.bot && p.id !== view.you) : [];

  useEffect(() => { void loadSheets().then(setSheets); setSoundState(soundOn()); }, []);
  useEffect(() => {
    const fit = () => {
      const root = document.documentElement;
      setDesk(root.classList.contains('desk'));
      setHh(trackHalf(Number(getComputedStyle(root).getPropertyValue('--rows')) || 400, root.classList.contains('wide'), twoRows, root.classList.contains('desk')));
    };
    fit();
    addEventListener('fit', fit);
    return () => removeEventListener('fit', fit);
  }, [twoRows]);
  useEffect(() => { const t = setInterval(() => setClock(Date.now()), 500); setClock(Date.now()); return () => clearInterval(t); }, []);
  useEffect(() => { if (!mine) setPlan(null); }, [mine]);
  // Changes once per turn, and only after any dice and camel movement has finished.
  const turnKey = view.phase === 'play' && !moving ? `${view.leg}:${turn.id}` : '';
  useEffect(() => {
    if (!turnKey) return;
    if (turnKey.endsWith(`:${view.you}`)) { play('turn'); navigator.vibrate?.(40); } else play('next');
  }, [turnKey, view.you]);

  const purse = useRef(shown.coins);
  useEffect(() => {
    if (purse.current !== shown.coins) payOut(purse.current, shown.coins, document.querySelector('.track .centre'));
    purse.current = shown.coins;
  }, [shown.coins]);

  // Keyboard play: each button names its key, so a shortcut can only do what a click could do right now.
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.sheet')) return;
      const at = document.activeElement;
      if (at instanceof HTMLInputElement) return;
      if (e.key === 'Enter' && at instanceof HTMLElement && at.matches('.btn, .chip, .burger, .chatbtn')) return; // Enter already clicks these
      const key = e.key.toLowerCase();
      if (!/^([a-z1-5]|enter|escape)$/.test(key)) return;
      const b = document.querySelector<HTMLButtonElement>(`.race [data-key="${key}"]:not(:disabled)`);
      if (b) { e.preventDefault(); b.click(); }
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);

  // Uses what is on screen, so the odds never give a roll away before the die lands.
  const position = hints && view.host === view.you && !moving ? JSON.stringify([shown.board, shown.dice, view.tiles]) : '';
  const odds = useMemo(() => {
    if (!position) return null;
    const [board, dice, tiles] = JSON.parse(position) as [View['board'], View['dice'], View['tiles']];
    return oddsFor({ board, dice }, tiles, Math.random);
  }, [position]);

  const geo = useMemo(() => geometry(hh), [hh]);
  const base = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = W; c.height = geo.height;
    const ctx = c.getContext('2d'); if (ctx) drawTrack(ctx, geo);
    return c;
  }, [geo]);
  const placing = plan?.kind === 'tile';
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !base || !sheets) return;
    ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, geo.height); ctx.drawImage(base, 0, 0);
    ctx.globalAlpha = placing ? 0.4 : 1;
    drawCamels(ctx, sheets, geo, arrange(geo, shown.board, view.tiles.map((t) => t.space)), hop);
    ctx.globalAlpha = 1;
  }, [base, geo, sheets, shown, hop, placing, view.tiles]);

  if ((view.phase === 'summary' || view.phase === 'over') && !moving && !hop)
    return <LegSummary chat={chat} view={view} busy={room.busy} ready={() => room.send({ type: 'ready' })} onOver={onOver} />;

  const send: typeof room.send = async (a) => { await room.send(a); setPlan(null); setZoom(null); };
  const spaces = placing ? tileSpaces(view.board, view.tiles, view.you) : [];
  const elapsed = Math.max(0, clock + room.skew - view.turnAt);
  const left = view.timer && !turn.bot ? Math.max(0, Math.ceil(view.timer - elapsed / 1000)) : null;
  const until = (players.findIndex((p) => p.id === view.you) - view.turn + count) % count || count;
  const yours = view.tickets.filter((t) => t.owner === view.you);
  const tileSpot = (space: number) => {
    const q = stood.find((e) => e.pos === space && !e.stack.length);
    return q ? { left: `calc(var(--u) * ${q.x})`, top: `calc(var(--u) * ${q.y - 10})` } : spot(space);
  };
  const stood = arrange(geo, shown.board, view.tiles.map((t) => t.space));
  const spot = (space: number) => { const [x, y] = geo.centre(space); return { left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` }; };
  const stackAt = (s: number) => shown.board[s] ?? [];
  const zoomed = zoom !== null ? stackAt(zoom) : [];
  const logBtn = <button type="button" className="chip log" onClick={() => setPanel('log')}>Log</button>;

  const onNow = rolling ? rolling.player : turn.id;
  const showing = rolling || (thrown && mine);

  const mates = openPartners(view, view.you);
  const face = (id: string | null) => players.find((p) => p.id === id);
  // The latest move, when it was not a roll: a bet, a tile or a new team.
  const latest = shown.log[shown.log.length - 1];
  const news = latest?.who && ['leg', 'race', 'tile', 'team'].includes(latest.kind) ? latest : null;
  const seen = players.find((p) => p.id === looking);
  const theirs = view.tickets.filter((t) => t.owner === looking);

  const teaming = plan?.kind === 'team';
  const partner = plan?.kind === 'team' ? plan.id : null;

  let centre;
  if (showing) centre = <>
    <DiceShow ev={rolling} who={tag(onNow)} before={shown.dice} />
    <div className="dice">{Array.from({ length: DICE_PER_LEG }, (_, i) => <DieFace key={i} d={shown.dice[i]} fresh={false} />)}</div>
  </>;
  else if (zoomed.length) centre = (
    <button type="button" className="zoom" data-key="escape" onClick={() => setZoom(null)}>
      <b className="gold">{zoom === FINISH ? 'Finish' : `Space ${zoom}`}</b><span>{camelName(zoomed[zoomed.length - 1])} on top</span>
      <StackPicture stack={zoomed} scale={Math.min(1.8, (2 * hh - 96) / (28 + (zoomed.length - 1) * 11))} />
      <span className="lilac">{zoomed.some(isSleeper) ? '← Sleepwalker' : 'Tap to close'}</span>
    </button>
  );
  else if (plan?.kind === 'tile') centre = <>
    <span className="gold">{plan.space ? `Space ${plan.space}` : 'Pick a space'}</span>
    <span>+1 coin if hit</span>
    <div className="row">
      <Btn tone={plan.dir === 1 ? 'teal' : 'dark'} aria-pressed={plan.dir === 1} sub="Ahead" onClick={() => setPlan({ ...plan, dir: 1 })}>+1</Btn>
      <Btn tone={plan.dir === -1 ? 'red' : 'dark'} aria-pressed={plan.dir === -1} sub="Back" onClick={() => setPlan({ ...plan, dir: -1 })}>-1</Btn>
    </div>
    <div className="row">
      <Btn data-key="enter" disabled={!free || !plan.space} onClick={() => plan.space && send({ type: 'tile', space: plan.space, dir: plan.dir })}>Place</Btn>
      <Btn tone="dark" className="shut" data-key="escape" aria-label="Cancel" onClick={() => setPlan(null)}>X</Btn>
    </div>
  </>;
  else if (plan && !teaming) centre = <>
    <span className="gold">{plan.kind === 'leg' ? 'Leg bet' : `Race ${plan.pile}`}</span>
    {plan.camel ? <Portrait c={plan.camel} /> : <span>Pick a camel</span>}
    <Btn data-key="enter" disabled={!free || !plan.camel} onClick={() => plan.camel && send(plan.kind === 'leg' ? { type: 'leg', camel: plan.camel } : { type: 'race', pile: plan.pile, camel: plan.camel })}>
      {plan.camel ? `Bet ${camelName(plan.camel)}` : 'Bet'}</Btn>
    <Btn tone="dark" data-key="escape" onClick={() => setPlan(null)}>Back</Btn>
  </>;
  else centre = <>
    {news ? <div className="news" key={shown.log.length + news.kind + news.who}><Face p={face(news.who!)} /><span>{tag(news.who!)}</span><What e={news} mate={face(news.mate ?? null)} /></div> : <>
      <span>{shown.last ? `${tag(shown.last.player)} rolled` : 'New leg'}</span>
      <span className="gold">{shown.last ? `${camelName(shown.last.camel)} ${shown.last.n}` : 'No dice yet'}</span></>}
    <div className="dice">{Array.from({ length: DICE_PER_LEG }, (_, i) => <DieFace key={i} d={shown.dice[i]} fresh={i === shown.dice.length - 1} />)}</div>
    {mine ? <>
      <Btn className="roll" data-key="r" disabled={!free} sub="+1 coin" onClick={() => { setThrown(true); void send({ type: 'roll' }).finally(() => setThrown(false)); }}>Roll</Btn>
      <div className="row duo">
        <Btn tone="cream" data-key="t" disabled={!free} onClick={() => setPlan({ kind: 'tile', space: null, dir: 1 })}>Tile</Btn>
        {count >= TEAM_MIN && <Btn tone="cream" data-key="p" disabled={!free || !mates.length} aria-label="Team up with a player" onClick={() => setPlan({ kind: 'team', id: null })}>Team</Btn>}
      </div>
    </> : <div className="waiting" aria-live="polite">
      {moving ? null : <><span className="namely"><Face p={turn} /><b>{turn.tag}&apos;s turn</b></span>
        <span className="gold">{until === 1 ? 'You are next' : `You play in ${until}`}</span>
        {!turn.bot && !view.timer && elapsed > NUDGE_MS && <Btn tone="dark" onClick={() => room.send({ type: 'nudge' })}>Roll for them</Btn>}</>}
    </div>}
  </>;

  return (
    <div className="race">
      <header><h1 onClick={secretTap}>Leg {shown.leg}</h1>{count === 5 && !desk && logBtn}{chat}
        <button type="button" className="burger" aria-label="Menu" onClick={() => setPanel('menu')}><i /><i /><i /></button></header>
      {teaming && <button type="button" className="scrim" aria-label="Back to the board" onClick={() => setPlan(null)} />}
      <div className="top" style={desk ? undefined : { height: `calc(var(--u) * ${twoRows ? 37 : 18})` }}><div className={teaming ? 'expand' : ''}>
        <div className="chips" style={{ gridTemplateColumns: desk ? `repeat(${count}, minmax(0, calc(var(--u) * 80)))` : `repeat(${twoRows ? 5 : teaming ? count : count + 1}, 1fr)` }}>
          {players.map((p) => {
            const mate = partnerOf(view.teams, p.id);
            const bets = view.tickets.filter((t) => t.owner === p.id);
            const secret = (pile: Pile) => view.race[pile].filter((b) => b.owner === p.id).length;
            return (
              <button type="button" key={p.id} data-id={p.id}
                aria-label={`${p.name}, ${shown.coins[p.id] ?? p.coins} coins. ${teaming ? `Leg bets: ${bets.map((t) => `${camelName(t.camel)} ${t.value}`).join(', ') || 'none'}. Pick as partner` : 'See their bets'}`}
                disabled={teaming && !mates.includes(p.id)} aria-pressed={teaming ? partner === p.id : undefined}
                onClick={() => (teaming ? setPlan({ kind: 'team', id: p.id }) : setLooking(p.id))}
                className={`chip ${teaming ? (partner === p.id ? 'chosen' : mates.includes(p.id) ? 'open' : 'dim') : p.id === onNow ? 'on' : ''} ${p.id === view.you ? 'me' : ''}`}>
                <span className="id"><Face p={p} /><span className="called">{desk && count < 7 && p.id !== view.you ? p.name : tag(p.id)}<b>{shown.coins[p.id] ?? p.coins}</b></span></span>
                {teaming && <span className="tags">{bets.map((t, i) => <i key={i} className={`tag ${t.camel}`}>{t.value}</i>)}{!bets.length && <em>No bets</em>}</span>}
                {teaming && secret('winner') + secret('loser') > 0 && <span className="tags">{(['winner', 'loser'] as Pile[]).map((pile) => secret(pile) > 0 && <i key={pile} className={`tag wide ${pile}`}>{pile[0]}{secret(pile)}</i>)}</span>}
                {mate && <i className="mate" title={`Partner: ${face(mate)?.name}`}><Face p={face(mate)} /></i>}
              </button>
            );
          })}
          {count !== 5 && !teaming && !desk && logBtn}
        </div>
        {teaming && <div className="deal">
          <p>{partner ? <>Team up with <span className="gold">{face(partner)?.name}</span>?</> : 'Pick a partner above'}</p>
          <p className="lilac">You each also earn the other&apos;s best leg bet</p>
          <div className="row"><Btn tone="dark" data-key="escape" onClick={() => setPlan(null)}>Back</Btn><Btn data-key="enter" disabled={!free || !partner} onClick={() => partner && send({ type: 'team', id: partner })}>Team up</Btn></div>
        </div>}
      </div></div>

      <div className="track" style={{ height: `calc(var(--u) * ${geo.height})` }}>
        {left !== null && !moving && <div key={`${view.leg}:${view.turnAt}`} className={`fuse ${left <= 10 ? 'low' : ''}`} role="timer" aria-label={`${left} seconds left`}>
          <em className="glass" /><b>{left}</b><i style={{ transform: `scaleY(${Math.max(0, Math.min(1, 1 - elapsed / 1000 / view.timer))})` }} />
        </div>}
        <canvas ref={canvas} width={W * DENSITY} height={geo.height * DENSITY} className="pix" />
        {Array.from({ length: SPACES }, (_, i) => {
          const [x, y, a, b] = geo.centre(i + 1);
          return <span key={i} className="no" style={{ left: `calc(var(--u) * ${x - b * 24})`, top: `calc(var(--u) * ${y + a * 23})` }}>{i + 1}</span>;
        })}
        {view.tiles.filter((t) => !(placing && t.owner === view.you)).map((t) => (
          <span key={t.owner} className={`tile ${t.dir > 0 ? 'ahead' : 'backw'}`} style={tileSpot(t.space)}>{t.dir > 0 ? '+1' : '-1'}<br />{tag(t.owner)}</span>
        ))}
        <div className="centre">{centre}</div>
        {mine && <div key={turnKey} className="yourturn" aria-hidden="true">Your turn!</div>}
        {placing ? spaces.map((s) => (
          <button key={s} type="button" aria-label={`Space ${s}`} className={plan.space === s ? `tile pick ${plan.dir > 0 ? 'ahead' : 'backw'}` : 'plus'} style={spot(s)} onClick={() => setPlan({ ...plan, space: s })}>{plan.space === s ? <>{plan.dir > 0 ? '+1' : '-1'}<br />YOU</> : '+'}</button>
        )) : shown.board.map((st, s) => st.length > 0 && (
          <button key={s} type="button" className={zoom === s ? 'spot on' : 'spot'} aria-label={`Space ${s}, ${st.length} camels`} style={spot(s)} onClick={() => { setPlan(null); setZoom(zoom === s ? null : s); }} />
        ))}
      </div>

      <div className="piles">{(['winner', 'loser'] as Pile[]).map((pile) => (
        <button key={pile} type="button" data-key={pile[0]} className={`pile ${pile} ${plan?.kind === 'race' && plan.pile === pile ? 'on' : ''}`} aria-label={`${free ? 'Bet on' : 'See your bets on'} the race ${pile}, ${view.race[pile].length} bets so far`}
          onClick={() => { if (!free) { setLooking(view.you); return; } setZoom(null); setPlan({ kind: 'race', pile, camel: null }); }}>
          <span>Race {pile}</span><span className="backs">{pileCards(view.race[pile]).map((b, i) => (b.camel ? <i key={i} className={`back mine ${b.camel}`} role="img" aria-label={`Your bet: ${camelName(b.camel)}`} /> : <i key={i} className="back" />))}</span><b>{view.race[pile].length}</b>
        </button>
      ))}</div>

      <div className="line legline">{plan?.kind === 'race' ? <span className="gold">Secret bet: race {plan.pile}</span> : <>{yours.length ? <span>Leg bets<br /><em className="gold">Yours</em></span> : <span>Leg bets: who leads this leg?</span>}
        {yours.length > 0 && <span className="hand">{yours.map((t, i) => (
          <span key={i} className="slot" style={{ left: `calc(var(--u) * ${i * Math.min(32, 98 / Math.max(1, yours.length - 1))})` }}><BetCard c={t.camel} n={t.value} /></span>
        ))}</span>}</>}</div>
      <div className={mine ? 'cards' : 'cards resting'}>{RACERS.map((c) => {
        const racing = plan?.kind === 'race';
        const value = nextTicket(view.tickets, c);
        const rest = TICKETS.slice(view.tickets.filter((t) => t.camel === c).length + 1);
        const off = racing ? view.used.includes(c) : value === null;
        const on = (plan?.kind === 'race' || plan?.kind === 'leg') && plan.camel === c;
        return (
          <button key={c} type="button" data-key={RACERS.indexOf(c) + 1} className={`card ${on ? 'on' : ''} ${off ? 'off' : ''}`} disabled={!free || off} aria-pressed={on}
            aria-label={racing ? `${camelName(c)}${off ? ', used' : ''}` : `${camelName(c)}, ${off ? 'no bets left' : `pays ${value}`}`}
            onClick={() => { setZoom(null); setPlan(plan?.kind === 'race' ? { ...plan, camel: c } : { kind: 'leg', camel: c }); }}>
            <Portrait c={c} />
            {odds && (() => {
              const o = odds[c];
              const chance = plan?.kind === 'race' ? (plan.pile === 'winner' ? o.win : o.lose) : o.first;
              // For leg bets, green means the bet earns coins on average.
              const good = racing ? chance >= 0.4 : value !== null && o.first * value + o.second - (1 - o.first - o.second) > 0;
              return <span className={`odds ${good ? 'good' : ''}`}>{Math.round(chance * 100)}%</span>;
            })()}
            {racing ? <span className="word">{off ? 'Used' : camelName(c)}</span> : off ? <span className="word">Gone</span> : <><b><Coin />{value}</b><span className="rest">{rest.length ? <><small>then</small>{rest.join(' ')}</> : 'Last'}</span></>}
          </button>
        );
      })}</div>

      {desk && <p className="keys"><span><b>R</b> Roll</span><span><b>T</b> Tile</span>{count >= TEAM_MIN && <span><b>P</b> Partner</span>}<span><b>1-5</b> Leg bet</span><span><b>W</b> <b>L</b> Race bet</span><span><b>Enter</b> OK</span><span><b>Esc</b> Back</span></p>}
      {desk && <aside className="side">
        <h2>Log</h2>
        <div className="scroll"><LogList log={shown.log} view={view} /></div>
        <h2>Chat</h2>
        <div className="chat"><ChatBox view={view} send={room.chat} /></div>
      </aside>}

      {panel === 'log' && <Sheet title="Log" close={() => setPanel(null)}><LogList log={shown.log} view={view} /></Sheet>}
      {seen && <Sheet title={seen.id === view.you ? 'You' : seen.name} close={() => setLooking(null)}>
        <div className="profile"><Face p={seen} /><span className="num"><Coin />{shown.coins[seen.id] ?? seen.coins}</span></div>
        {partnerOf(view.teams, seen.id) && <><h3>Partner this leg</h3><div className="wrap"><Face p={face(partnerOf(view.teams, seen.id))} />{face(partnerOf(view.teams, seen.id))?.name}</div></>}
        <h3>Leg bets</h3>
        <div className="wrap">{theirs.length ? theirs.map((t, i) => <BetCard key={i} c={t.camel} n={t.value} />) : <span className="lilac">None yet</span>}</div>
        {(['winner', 'loser'] as Pile[]).map((pile) => {
          const bets = view.race[pile].filter((b) => b.owner === seen.id);
          return <div key={pile}><h3>Race {pile}</h3><div className="wrap">{bets.length ? bets.map((b, i) => (b.camel ? <Portrait key={i} c={b.camel} /> : <i key={i} className="back" />)) : <span className="lilac">None yet</span>}</div></div>;
        })}
        {kickable.some((p) => p.id === seen.id) && <Btn tone="red" disabled={room.busy} onClick={() => { if (confirm(`Kick ${seen.name}?`)) { setLooking(null); void room.send({ type: 'remove', id: seen.id }); } }}>{`Kick ${seen.name}`}</Btn>}
      </Sheet>}
      {panel === 'rules' && <Sheet title="How to play" close={() => setPanel(null)}><Rules /></Sheet>}
      {panel === 'kick' && <Sheet title="Kick a player" close={() => setPanel(null)}>
        <p>A bot takes over their seat and coins. They cannot come back into this race.</p>
        {kickable.map((p) => (
          <Btn key={p.id} tone="red" disabled={room.busy} onClick={() => { if (confirm(`Kick ${p.name}?`)) void room.send({ type: 'remove', id: p.id }); }}>{`Kick ${p.name}`}</Btn>
        ))}
        {!kickable.length && <p>Only bots are left.</p>}
      </Sheet>}
      {panel === 'menu' && <Sheet title={`Room ${view.code}`} close={() => setPanel(null)}>
        <Btn tone="cream" onClick={() => setPanel('rules')}>How to play</Btn>
        <Btn tone="cream" onClick={() => { setSound(!sound); setSoundState(!sound); }}>Sound {sound ? 'on' : 'off'}</Btn>
        {kickable.length > 0 && <Btn tone="dark" onClick={() => setPanel('kick')}>Kick a player</Btn>}
        <Btn tone="red" onClick={() => { if (confirm('Leave the race? A bot will take your place.')) void room.send({ type: 'leave' }); }}>Leave race</Btn>
      </Sheet>}
    </div>
  );
}
