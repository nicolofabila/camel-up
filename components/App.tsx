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
    // Notches, rounded corners and side controls differ on every edge, so measure all four.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(probe);
    const refit = () => {
      const c = getComputedStyle(probe), px = (v: string) => parseFloat(v) || 0;
      const f = fit(innerWidth - px(c.paddingLeft) - px(c.paddingRight), innerHeight - px(c.paddingTop) - px(c.paddingBottom),
        matchMedia('(hover: hover) and (pointer: fine)').matches);
      const root = document.documentElement;
      root.style.setProperty('--u', `${f.u}px`);
      root.style.setProperty('--big', `${f.u * 1.25}px`);   // the bets are drawn larger on a computer
      root.style.setProperty('--rows', String(f.rows));
      root.classList.toggle('wide', f.wide);
      root.classList.toggle('desk', f.desk);
      dispatchEvent(new Event('fit'));
    };
    refit();
    addEventListener('resize', refit);
    addEventListener('orientationchange', refit);
    return () => { removeEventListener('resize', refit); removeEventListener('orientationchange', refit); probe.remove(); };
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
