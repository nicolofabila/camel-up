let ctx: AudioContext | null = null;
let on = true;
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; try { localStorage.setItem('sound', v ? '1' : '0'); } catch {} }
export function initSound() {
  try { on = localStorage.getItem('sound') !== '0'; } catch {}
  const wake = () => { ctx ??= new AudioContext(); void ctx.resume(); };
  addEventListener('pointerdown', wake);
  return () => removeEventListener('pointerdown', wake);
}
const TUNES = { tick: [[440, 0.02]], colour: [[392, 0.06], [523, 0.1]], land: [[523, 0.05], [659, 0.05], [880, 0.14]], sleepy: [[330, 0.12], [262, 0.12], [196, 0.22]], step: [[196, 0.05]], roll: [[330, 0.04], [262, 0.04], [392, 0.06]], coin: [[784, 0.05], [1047, 0.09]], turn: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.28]], next: [[294, 0.14]], end: [[392, 0.1], [494, 0.1], [587, 0.1], [784, 0.2]] };
export function play(name: keyof typeof TUNES) {
  if (!on || !ctx || ctx.state !== 'running') return;
  let t = ctx.currentTime;
  for (const [f, d] of TUNES[name]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'square'; o.frequency.value = f; v.gain.setValueAtTime(name === 'turn' ? 0.09 : 0.04, t); v.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + d); t += d;
  }
}
