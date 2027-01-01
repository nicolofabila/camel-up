/**
 * Celebration effects, all made from plain noise and simple waves. Each one schedules itself from time `t` into `out`,
 * so the same code runs live in the game and offline when checking how loud it is.
 */
import { perform, type Song } from './band';

type Fx = (c: BaseAudioContext, out: AudioNode, t: number) => void;

const hiss = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Two seconds of crunchy noise: each random value is held for a few samples, like an old console. */
function noise(c: BaseAudioContext) {
  let b = hiss.get(c);
  if (!b) {
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { if (i % 9 === 0) v = Math.random() * 2 - 1; d[i] = v; }
    hiss.set(c, b);
  }
  return b;
}
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** A puff of filtered noise that starts at once and dies away. */
function puff(c: BaseAudioContext, out: AudioNode, t: number, d: number, hz: number, loud: number, type: BiquadFilterType = 'bandpass', q = 1) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
  s.buffer = noise(c); f.type = type; f.frequency.value = hz; f.Q.value = q;
  v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(0.0008, t + d);
  s.connect(f).connect(v).connect(out); s.start(t, between(0, 1.2)); s.stop(t + d);
}
/** One note, which may slide to another pitch. */
function note(c: BaseAudioContext, out: AudioNode, t: number, d: number, from: number, to: number, loud: number, type: OscillatorType = 'square') {
  const o = c.createOscillator(), v = c.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(v).connect(out); o.start(t); o.stop(t + d);
}

const crowd = (size: number, d: number): Fx => (c, out, t) => {
  for (const [hz, loud] of [[700, 0.2], [1500, 0.13]]) {           // the roar swells, then fades
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
    s.buffer = noise(c); s.loop = true; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.1;
    v.gain.setValueAtTime(0.0008, t); v.gain.exponentialRampToValueAtTime(loud * size, t + 0.25);
    v.gain.setValueAtTime(loud * size, t + d * 0.45); v.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(f).connect(v).connect(out); s.start(t); s.stop(t + d);
  }
  for (let i = 0; i < 7 * size; i++) {                              // a few voices whoop over it
    const at = t + between(0.05, d * 0.5), hz = between(330, 620);
    note(c, out, at, 0.13, hz, hz * 1.5, 0.018, 'triangle'); note(c, out, at + 0.12, 0.28, hz * 1.5, hz * 1.2, 0.03, 'triangle');
  }
};
const claps = (people: number, d: number): Fx => (c, out, t) => {
  for (let p = 0; p < people; p++) {
    const hz = between(1000, 2300), gap = between(0.15, 0.23), loud = between(0.25, 0.5);
    for (let at = between(0, 0.2); at < d; at += gap * between(0.92, 1.08)) puff(c, out, t + at, 0.045, hz, loud * (1 - (at / d) * 0.75), 'bandpass', 1.6);
  }
};
const rocket: Fx = (c, out, t) => {
  note(c, out, t, 0.34, 500, 1500, 0.025, 'triangle');
  puff(c, out, t + 0.36, 0.55, 240, 0.55, 'lowpass');
  for (let i = 0; i < 12; i++) puff(c, out, t + 0.45 + between(0, 0.5), 0.03, between(2600, 5200), 0.1, 'bandpass', 3);
};
const popper: Fx = (c, out, t) => {
  [0, 0.09, 0.15].forEach((d) => { puff(c, out, t + d, 0.07, 1200, 0.3); note(c, out, t + d, 0.06, 900, 180, 0.05); });
};
const sparkle: Fx = (c, out, t) => {
  [1175, 1480, 1319, 1760, 1480, 1976, 2349].forEach((hz, i) => note(c, out, t + i * 0.055, 0.22, hz, hz, 0.022, 'triangle'));
};
/** The band, playing these songs in a row. */
const music = (songs: Song[], loud = 1): Fx => (c, out, t) => {
  perform(c, out, t, songs, (_c, o, at, kind) => {
    if (kind === 'kick') { note(c, o, at, 0.1, 150, 45, 0.16 * loud, 'triangle'); puff(c, o, at, 0.03, 300, 0.1 * loud, 'lowpass'); }
    else if (kind === 'snare') puff(c, o, at, 0.11, 1900, 0.16 * loud, 'bandpass', 0.7);
    else puff(c, o, at, 0.03, 7000, 0.07 * loud, 'highpass');
  }, loud);
};
/** Starts each effect some seconds after the last argument's time. */
const mix = (...parts: [number, Fx][]): Fx => (c, out, t) => parts.forEach(([at, fx]) => fx(c, out, t + at));

export const PARTY = {
  finish: mix([0, popper], [0.1, crowd(0.5, 1.7)], [0.35, claps(3, 1.2)]),                       // a camel crosses the line
  leader: mix([0, popper], [0, music(['flourish'])], [3.16, music(['groove', 'button'], 0.5)]),  // leg won, then the coins are counted
  bigwin: mix([0.1, sparkle], [0.5, sparkle], [0.25, claps(3, 0.8)]),                            // you won five or more
  hit: claps(3, 0.45),                                                                          // a race bet came true
  crowned: mix([0, music(['arrival'])], [0, crowd(0.4, 2)], [0.25, sparkle], [0.3, rocket], [1, rocket], [1.7, rocket], [4.74, music(['groove', 'button'], 0.5)]), // the finale
  place: claps(5, 0.8),                                                                         // third and second place
  champion: mix([0, music(['triumph', 'groove', 'button'])], [0, popper], [0.1, crowd(0.45, 2.4)], [1.1, rocket], [2.5, rocket], [4.75, popper], [4.8, sparkle]),
  victory: mix([0, music(['triumph', 'groove', 'triumph', 'button'])], [0, popper], [0.1, crowd(0.6, 3)], [1.1, rocket], [1.8, rocket], [2.5, rocket], [4.75, popper], [4.8, sparkle], [4.8, claps(6, 3)], [12.6, popper], [12.7, crowd(0.5, 3)], [13.5, rocket], [14.6, rocket], [17.4, popper], [17.4, rocket]), // it was you
} satisfies Record<string, Fx>;
export type Party = keyof typeof PARTY;

/** Keeps a pile of effects from ever getting harsh. */
export function party(c: BaseAudioContext, name: Party, t: number): GainNode {
  const v = c.createGain(), squash = c.createDynamicsCompressor();
  v.gain.value = 0.55; squash.threshold.value = -20; squash.ratio.value = 8;
  v.connect(squash).connect(c.destination);
  PARTY[name](c, v, t);
  return v;
}
