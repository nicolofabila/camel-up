'use client';
import { useEffect, useState } from 'react';
import type { View } from '@/lib/engine';
import { ChatPop, ChatSheet, useChat } from './Chat';
import { Home, Lobby } from './Start';
import { Race } from './Race';
import { Results } from './Results';
import { ReactTray, useReactions } from './Reactions';
import { fit } from './fit';
import { initSound } from './sound';
import { useAwake } from './useAwake';
import { useRoom } from './useRoom';

export default function App() {
  const room = useRoom();
  const { view, error, setError } = room;
  // Someone may tap "Play again" while others are still reading the results: let them finish.
  const [finished, setFinished] = useState<View | null>(null);
  const [raceShown, setRaceShown] = useState(false);

  const chat = useChat(view);
  const [picking, setPicking] = useState(false);
  const smile = <button type="button" className="chatbtn smile" aria-label="React" aria-expanded={picking} onClick={() => setPicking(true)}><i /></button>;
  const corner = <><div className="corner left">{smile}</div><div className="corner">{chat.button}</div></>;
  useReactions(view);
  useAwake(view?.phase === 'play' || view?.phase === 'summary');

  useEffect(initSound, []);
  useEffect(() => {
    // The inside of this box is the room we have: the visible page, less notches, rounded corners and side controls.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;box-sizing:border-box;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) var(--bot) env(safe-area-inset-left)';
    document.body.append(probe);
    let fitted = '';
    const refit = () => {
      if (fitted && document.hidden) return;      // phones resize pages oddly on their way to the background
      const c = getComputedStyle(probe), px = (v: string) => parseFloat(v) || 0;
      const left = px(c.paddingLeft), right = px(c.paddingRight);
      const w = probe.offsetWidth - left - right, h = probe.offsetHeight - px(c.paddingTop) - px(c.paddingBottom);
      if (w < 100 || h < 100) return;
      const f = fit(w, h, matchMedia('(hover: hover) and (pointer: fine)').matches, Math.max(left, right));
      const now = [f.u, f.rows, f.wide, f.desk, f.strip, left > right].join();
      if (now === fitted) return;
      fitted = now;
      const root = document.documentElement;
      root.style.setProperty('--u', `${f.u}px`);
      root.style.setProperty('--big', `${f.u * 1.25}px`);   // the bets are drawn larger on a computer
      root.style.setProperty('--rows', String(f.rows));
      root.classList.toggle('wide', f.wide);
      root.classList.toggle('desk', f.desk);
      root.classList.toggle('strip', f.strip);
      root.classList.toggle('lefty', f.strip && left > right);
      dispatchEvent(new Event('fit'));
    };
    refit();
    const watch = new ResizeObserver(refit);      // also notices margins that change without the window resizing
    watch.observe(probe); watch.observe(probe, { box: 'border-box' });
    let timers: ReturnType<typeof setTimeout>[] = [];
    const back = () => {                          // sizes can settle a moment after coming back from another app
      timers.forEach(clearTimeout);
      if (!document.hidden) { scrollTo(0, 0); timers = [0, 150, 500, 1200].map((ms) => setTimeout(refit, ms)); }
    };
    const on: [EventTarget, string][] = [[window, 'resize'], [window, 'orientationchange'], [window, 'pageshow'], [window, 'focus'], [document, 'visibilitychange']];
    on.forEach(([t, e]) => t.addEventListener(e, back));
    return () => { watch.disconnect(); timers.forEach(clearTimeout); on.forEach(([t, e]) => t.removeEventListener(e, back)); probe.remove(); };
  }, []);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(t);
  }, [error, setError]);
  useEffect(() => { if (view?.phase === 'over') setFinished(view); }, [view]);
  useEffect(() => { if (view?.phase === 'play') { setRaceShown(false); setFinished(null); } }, [view?.phase]);

  let screen;
  if (!room.ready) screen = <p className="wait">Loading</p>;
  else if (!view) screen = <Home room={room} />;
  else if (finished && raceShown) screen = <Results chat={corner} view={finished} again={() => { setFinished(null); if (view.phase === 'over') void room.send({ type: 'again' }); }} leave={() => { setFinished(null); void room.send({ type: 'leave' }); }} />;
  else if (view.phase === 'lobby') screen = <Lobby chat={corner} view={view} room={room} />;
  else screen = <Race key={view.code} corner={corner} chat={<>{smile}{chat.button}</>} view={view} room={room} onOver={() => setRaceShown(true)} />;

  return (
    <main className="screen">
      {screen}
      {view && chat.pop && <ChatPop line={chat.pop} open={() => chat.setOpen(true)} />}
      {view && picking && <ReactTray send={room.react} close={() => setPicking(false)} />}
      {view && chat.open && <ChatSheet view={view} send={room.chat} close={() => chat.setOpen(false)} />}
      {(error || (view && room.offline)) && <div className="toast" role="alert">{error || 'Reconnecting'}</div>}
    </main>
  );
}
export type Room = ReturnType<typeof useRoom>;
