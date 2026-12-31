import { camelName, type LogEntry, type Racer, type View } from '@/lib/engine';
import { BetCard, Face } from './bits';
import { DieFace } from './DiceShow';

/* eslint-disable @next/next/no-img-element */
const Camel = ({ c }: { c: NonNullable<LogEntry['camel']> }) => <img className="mini" src={`/sprites/${c}-mini.png`} alt={camelName(c)} />;

function What({ e, mate }: { e: LogEntry; mate?: View['players'][number] }) {
  switch (e.kind) {
    case 'roll': return <><DieFace d={{ camel: e.camel!, n: e.n! }} fresh={false} /><Camel c={e.camel!} /></>;
    case 'leg': return <><span>bet</span><BetCard c={e.camel as Racer} n={e.n!} /></>;
    case 'race': return <><i className="back" /><span className={`pilehead ${e.pile}`}>{e.pile}</span></>;
    case 'tile': return <><span className={`tile ${e.dir! > 0 ? 'ahead' : 'backw'}`}>{e.dir! > 0 ? '+1' : '-1'}</span><span>on {e.n}</span></>;
    case 'hit': return <><i className="coin" /><span>+1 tile hit</span></>;
    case 'team': return <><span>teams with</span><Face p={mate} /></>;
    default: return <span>{e.text}</span>;
  }
}

export function LogList({ log, view }: { log: View['log']; view: View }) {
  return (
    <ol className="loglist">{log.map((e, i) => {
      // Races already running when this version went live still hold plain sentences.
      if (typeof e === 'string') return <li key={i}>{e}</li>;
      if (!e.who) return <li key={i} className="mark">{e.camel && <Camel c={e.camel} />}<span>{e.kind === 'leads' ? `leads leg ${e.n}` : e.kind === 'wins' ? 'wins the race' : e.text}</span></li>;
      const p = view.players.find((q) => q.id === e.who);
      return <li key={i}><Face p={p} /><span className="who">{e.who === view.you ? 'YOU' : p?.name ?? '?'}</span><What e={e} mate={view.players.find((q) => q.id === e.mate)} /></li>;
    }).reverse()}</ol>
  );
}
