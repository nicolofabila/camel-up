import { party, type Party } from './celebrate';

let ctx: AudioContext | null = null;
let on = true;
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; session(); if (!v) hush(); try { localStorage.setItem('sound', v ? '1' : '0'); } catch {} }

/** iPhones mute web games in silent mode unless they ask to count as playback, like a video does. */
function session() {
  const s = (navigator as { audioSession?: { type: string } }).audioSession;
  try { if (s) s.type = on ? 'playback' : 'ambient'; } catch {}
}
const running = () => ctx?.state === 'running';
let asked = 0;       // when a tap last asked for sound without getting it yet
/** Browsers only allow sound after a tap, and take it away during calls or in other apps, so every tap checks. */
function wake() {
  if (!on || running()) { asked = 0; return; }
  if (!ctx || ctx.state === 'closed' || (asked && Date.now() - asked > 600)) {   // still stuck since an earlier tap: start afresh
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
    session();
    ctx = new AudioContext();
    asked = 0;
  }
  asked ||= Date.now();
  void ctx.resume().catch(() => {});
}
/** Runs at once if sound is ready, or as soon as it is, unless that takes so long the moment has passed. */
function ready(run: () => void) {
  if (!on || !ctx || document.hidden) return;
  if (running()) { run(); return; }
  const since = Date.now();
  void ctx.resume().then(() => { if (on && running() && Date.now() - since < 500) run(); }).catch(() => {});
}
export function initSound() {
  try { on = localStorage.getItem('sound') !== '0'; } catch {}
  const taps = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];      // phones differ on which of these counts
  const back = () => { if (!document.hidden && on && ctx && !running()) void ctx.resume().catch(() => {}); };
  taps.forEach((e) => addEventListener(e, wake, true));
  document.addEventListener('visibilitychange', back);
  return () => { taps.forEach((e) => removeEventListener(e, wake, true)); document.removeEventListener('visibilitychange', back); };
}
/** For the menu: plays a tune, and reports whether the browser let it. */
export async function testSound() {
  wake();
  for (let i = 0; i < 10 && !running(); i++) await new Promise((r) => setTimeout(r, 80));
  if (!running()) return false;
  hush(); celebrate('leader');
  return true;
}
const TUNES = { tick: [[440, 0.02]], colour: [[392, 0.06], [523, 0.1]], land: [[523, 0.05], [659, 0.05], [880, 0.14]], sleepy: [[330, 0.12], [262, 0.12], [196, 0.22]], step: [[196, 0.05]], roll: [[330, 0.04], [262, 0.04], [392, 0.06]], coin: [[880, 0.05], [1175, 0.09]], turn: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.28]], next: [[294, 0.14]], gallop: [[147, 0.05], [196, 0.05], [147, 0.12], [147, 0.05], [196, 0.05], [147, 0.12], [165, 0.05], [220, 0.05], [165, 0.12], [165, 0.05], [220, 0.05], [165, 0.12], [185, 0.05], [247, 0.05], [185, 0.12]], snap: [[1480, 0.02], [90, 0.05], [1175, 0.02]], gate: [[466, 0.07], [698, 0.07], [622, 0.07], [932, 0.16], [831, 0.07], [1047, 0.3]], won: [[587, 0.08], [740, 0.08], [880, 0.2]], lost: [[311, 0.14], [277, 0.14], [208, 0.3]], laugh: [[784, 0.05], [659, 0.05], [784, 0.05], [659, 0.05], [880, 0.09]], groan: [[220, 0.12], [185, 0.12], [156, 0.2]], shock: [[330, 0.04], [988, 0.16]], cry: [[587, 0.1], [523, 0.1], [440, 0.18]], rage: [[110, 0.05], [104, 0.05], [110, 0.05], [104, 0.05], [98, 0.14]], love: [[659, 0.07], [831, 0.07], [988, 0.16]], chat: [[698, 0.04], [932, 0.07]], drum: [[98, 0.06], [92, 0.06], [98, 0.06], [92, 0.06], [104, 0.06], [98, 0.06], [110, 0.06], [104, 0.06], [117, 0.06], [110, 0.06], [123, 0.06], [131, 0.1]], third: [[277, 0.1], [349, 0.2]], second: [[349, 0.1], [415, 0.1], [523, 0.24]] };
export function play(name: keyof typeof TUNES) {
  ready(() => {
    const c = ctx!;
    let t = c.currentTime;
    for (const [f, d] of TUNES[name]) {
      const o = c.createOscillator(), v = c.createGain();
      o.type = 'square'; o.frequency.value = f; v.gain.setValueAtTime(name === 'turn' ? 0.09 : 0.04, t); v.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(v).connect(c.destination); o.start(t); o.stop(t + d); t += d;
    }
  });
}

let playing: GainNode[] = [], hushes = 0;
/** A bigger celebration: crowds, fireworks and so on. The longest runs about twenty seconds. */
export function celebrate(name: Party) {
  const turn = hushes;
  ready(() => {
    if (turn !== hushes) return;                 // skipped while waiting
    const v = party(ctx!, name, ctx!.currentTime + 0.02);
    playing.push(v);
    setTimeout(() => { playing = playing.filter((p) => p !== v); v.disconnect(); }, 25_000);
  });
}
/** Fades out whatever is still celebrating, for when someone skips ahead or leaves. */
export function hush() {
  hushes++;
  for (const v of playing) { const now = v.context.currentTime; v.gain.cancelScheduledValues(now); v.gain.setTargetAtTime(0, now, 0.06); }
  playing = [];
}
