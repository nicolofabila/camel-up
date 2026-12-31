'use client';
import { useEffect, useState } from 'react';
import type { View } from '@/lib/engine';
import { Home, Lobby } from './Start';
import { Race } from './Race';
import { Results } from './Results';
import { initSound } from './sound';
import { useRoom } from './useRoom';

export default function App() {
  const room = useRoom();
  const { view, error, setError } = room;
  // Someone may tap "Play again" while others are still reading the results: let them finish.
  const [finished, setFinished] = useState<View | null>(null);
  const [raceShown, setRaceShown] = useState(false);

  useEffect(initSound, []);
  useEffect(() => {
    // One logical pixel (--u) in real pixels. Short phones get a shorter track before anything shrinks.
    const fit = () => {
      const u = Math.min(innerWidth / 195, innerHeight / 338, 4);
      document.documentElement.style.setProperty('--u', `${u}px`);
      document.documentElement.style.setProperty('--rows', String(innerHeight / u));
      dispatchEvent(new Event('fit'));
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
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
  else if (finished && raceShown) screen = <Results view={finished} again={() => { setFinished(null); if (view.phase === 'over') void room.send({ type: 'again' }); }} leave={() => { setFinished(null); void room.send({ type: 'leave' }); }} />;
  else if (view.phase === 'lobby') screen = <Lobby view={view} room={room} />;
  else screen = <Race key={view.code} view={view} room={room} onOver={() => setRaceShown(true)} />;

  return (
    <main className="screen">
      {screen}
      {(error || (view && room.offline)) && <div className="toast" role="alert">{error || 'Reconnecting'}</div>}
    </main>
  );
}
export type Room = ReturnType<typeof useRoom>;
