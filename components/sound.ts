import { party, type Party } from './celebrate';

let ctx: AudioContext | null = null;
let on = true;
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; if (!v) hush(); try { localStorage.setItem('sound', v ? '1' : '0'); } catch {} }
export function initSound() {
  try { on = localStorage.getItem('sound') !== '0'; } catch {}
  const wake = () => { ctx ??= new AudioContext(); void ctx.resume(); };
  addEventListener('pointerdown', wake);
  return () => removeEventListener('pointerdown', wake);
}
const TUNES = { tick: [[440, 0.02]], colour: [[392, 0.06], [523, 0.1]], land: [[523, 0.05], [659, 0.05], [880, 0.14]], sleepy: [[330, 0.12], [262, 0.12], [196, 0.22]], step: [[196, 0.05]], roll: [[330, 0.04], [262, 0.04], [392, 0.06]], coin: [[784, 0.05], [1047, 0.09]], turn: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.28]], next: [[294, 0.14]], gallop: [[147, 0.05], [196, 0.05], [147, 0.12], [147, 0.05], [196, 0.05], [147, 0.12], [165, 0.05], [220, 0.05], [165, 0.12], [165, 0.05], [220, 0.05], [165, 0.12], [185, 0.05], [247, 0.05], [185, 0.12]], snap: [[1480, 0.02], [90, 0.05], [1175, 0.02]], leg: [[466, 0.08], [622, 0.08], [554, 0.08], [831, 0.24]], gate: [[466, 0.07], [698, 0.07], [622, 0.07], [932, 0.16], [831, 0.07], [1047, 0.3]], won: [[622, 0.08], [831, 0.08], [932, 0.2]], lost: [[311, 0.14], [277, 0.14], [208, 0.3]], laugh: [[784, 0.05], [659, 0.05], [784, 0.05], [659, 0.05], [880, 0.09]], groan: [[220, 0.12], [185, 0.12], [156, 0.2]], shock: [[330, 0.04], [988, 0.16]], cry: [[587, 0.1], [523, 0.1], [440, 0.18]], rage: [[110, 0.05], [104, 0.05], [110, 0.05], [104, 0.05], [98, 0.14]], love: [[659, 0.07], [831, 0.07], [988, 0.16]], chat: [[698, 0.04], [932, 0.07]], drum: [[98, 0.06], [92, 0.06], [98, 0.06], [92, 0.06], [104, 0.06], [98, 0.06], [110, 0.06], [104, 0.06], [117, 0.06], [110, 0.06], [123, 0.06], [131, 0.1]], third: [[277, 0.1], [349, 0.2]], second: [[349, 0.1], [415, 0.1], [523, 0.24]], champion: [[440, 0.09], [554, 0.09], [494, 0.09], [659, 0.14], [587, 0.09], [740, 0.09], [880, 0.12], [831, 0.09], [1109, 0.5]], end: [[392, 0.1], [494, 0.1], [587, 0.1], [784, 0.2]] };
export function play(name: keyof typeof TUNES) {
  if (!on || !ctx || ctx.state !== 'running') return;
  let t = ctx.currentTime;
  for (const [f, d] of TUNES[name]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'square'; o.frequency.value = f; v.gain.setValueAtTime(name === 'turn' || name === 'champion' ? 0.09 : 0.04, t); v.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + d); t += d;
  }
}

let playing: GainNode[] = [];
/** A bigger celebration: crowds, fireworks and so on. Lasts up to five seconds. */
export function celebrate(name: Party) {
  if (!on || !ctx || ctx.state !== 'running' || document.hidden) return;
  const v = party(ctx, name, ctx.currentTime + 0.02);
  playing.push(v);
  setTimeout(() => { playing = playing.filter((p) => p !== v); v.disconnect(); }, 8000);
}
/** Fades out whatever is still celebrating, for when someone skips ahead or leaves. */
export function hush() {
  for (const v of playing) if (ctx) { v.gain.cancelScheduledValues(ctx.currentTime); v.gain.setTargetAtTime(0, ctx.currentTime, 0.06); }
  playing = [];
}
