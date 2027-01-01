/**
 * A four-voice console band: lead, harmony, bass and drums. The tunes are our own.
 * A bar is a chord and four beats of melody; harmony, bass and drums are worked out from those.
 */
type Bar = { chord: keyof typeof CHORDS; tune: string };
const CHORDS = { D: [2, 6, 9], Bm: [11, 2, 6], G: [7, 11, 2], A: [9, 1, 4], Em: [4, 7, 11] } as const;
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const bar = (chord: Bar['chord'], tune: string): Bar => ({ chord, tune });

// Each note is pitch:beats, and "-" is a rest.
export const SONGS = {
  /** The leg is won. */
  flourish: [bar('D', 'A4:.5 D5:.5 F#5:.5 E5:.5 A5:1 F#5:.5 B5:.5'), bar('D', 'A5:2.5 F#5:.5 A5:1')],
  /** The winner takes the crown. */
  arrival: [bar('G', 'B4:.75 D5:.25 G5:1 F#5:.5 E5:.5 D5:1'), bar('A', 'E5:.5 A5:.5 G5:.5 E5:.5 C#6:1 B5:1'), bar('D', 'A5:.5 F#5:.5 D6:3')],
  /** The champion. */
  triumph: [
    bar('D', 'D5:.5 A4:.5 D5:.5 F#5:.5 A5:1.5 G5:.5'), bar('G', 'B5:1 G5:.5 A5:.5 B5:.5 C#6:.5 D6:1'),
    bar('A', 'C#6:.75 B5:.25 A5:.5 B5:.5 C#6:.5 E6:1.5'), bar('D', 'D6:3 A5:.5 C#6:.5'),
  ],
  /** Bounces along while the coins are counted. */
  groove: [
    bar('D', 'F#5:.75 A5:.25 F#5:.5 D5:.5 E5:.5 F#5:.5 -:1'), bar('Bm', 'D5:.75 F#5:.25 D5:.5 B4:.5 C#5:.5 D5:.5 -:1'),
    bar('G', 'B4:.5 D5:.5 G5:1 F#5:.5 E5:.5 D5:1'), bar('A', 'E5:.5 F#5:.5 G5:.5 E5:.5 A5:1 -:1'),
  ],
  /** And stops neatly. */
  button: [bar('D', 'D5:.5 F#5:.5 A5:.5 D6:1.5 -:1')],
} satisfies Record<string, Bar[]>;
export type Song = keyof typeof SONGS;

export const notes = (tune: string) => tune.split(' ').map((w) => {
  const [p, beats] = w.split(':');
  const m = /^([A-G])(#?)(\d)$/.exec(p);
  return { pitch: m ? 12 * (Number(m[3]) + 1) + STEPS[m[1]] + (m[2] ? 1 : 0) : null, beats: Number(beats) };
});
const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
/** The nearest note of the chord that sits comfortably under the tune. */
const under = (pitch: number, chord: readonly number[]) => { let p = pitch - 3; while (!chord.includes(p % 12)) p--; return p; };

const waves = new WeakMap<BaseAudioContext, PeriodicWave>();
/** The thin, reedy pulse wave old consoles used for melodies. */
function reed(c: BaseAudioContext) {
  let w = waves.get(c);
  if (!w) {
    const n = 32, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) { re[k] = Math.sin(2 * Math.PI * k * 0.25) / k; im[k] = (1 - Math.cos(2 * Math.PI * k * 0.25)) / k; }
    w = c.createPeriodicWave(re, im);
    waves.set(c, w);
  }
  return w;
}
function voice(c: BaseAudioContext, out: AudioNode, t: number, d: number, pitch: number, loud: number, wave: 'reed' | 'square' | 'triangle', shake = false) {
  const o = c.createOscillator(), v = c.createGain();
  if (wave === 'reed') o.setPeriodicWave(reed(c)); else o.type = wave;
  o.frequency.setValueAtTime(hz(pitch), t);
  if (shake) for (let at = 0.22, up = true; at < d; at += 0.045, up = !up) o.frequency.setValueAtTime(hz(pitch + (up ? 0.22 : -0.22)), t + at); // long notes wobble
  v.gain.setValueAtTime(loud, t); v.gain.setValueAtTime(loud * 0.7, t + Math.min(0.06, d / 2)); v.gain.setValueAtTime(loud * 0.6, t + d * 0.85); v.gain.linearRampToValueAtTime(0, t + d);
  o.connect(v).connect(out); o.start(t); o.stop(t + d);
}

type Hit = (c: BaseAudioContext, out: AudioNode, t: number, kind: 'kick' | 'snare' | 'hat') => void;
/** Plays songs one after another, and says how many seconds they take. */
export function perform(c: BaseAudioContext, out: AudioNode, t: number, songs: Song[], hit: Hit, loud = 1, bpm = 152) {
  const beat = 60 / bpm;
  let at = t;
  for (const song of songs) {
    const bold = song !== 'groove';
    for (const { chord, tune } of SONGS[song] as Bar[]) {
      const tones = CHORDS[chord], root = 36 + tones[0];
      let b = 0;
      for (const n of notes(tune)) {
        if (n.pitch !== null) {
          const len = n.beats * beat * (bold ? 0.96 : 0.8);
          voice(c, out, at + b * beat, len, n.pitch, 0.075 * loud, 'reed', n.beats >= 1);
          if (bold) voice(c, out, at + b * beat, len, under(n.pitch, tones), 0.045 * loud, 'reed');
        }
        b += n.beats;
      }
      if (bold) for (let i = 0; i < 16; i++) voice(c, out, at + (i * beat) / 4, beat / 4, 60 + tones[i % 3] + (i % 6 > 2 ? 12 : 0), 0.013 * loud, 'square'); // rippling chord
      else for (const off of [0.5, 1.5, 2.5, 3.5]) for (const n of tones.slice(0, 2)) voice(c, out, at + off * beat, beat * 0.25, 60 + n, 0.03 * loud, 'square');
      for (const [when, step] of [[0, 0], [1, 7], [2, 0], [3, 7]]) voice(c, out, at + when * beat, beat * 0.8, root + step, 0.17 * loud, 'triangle');
      for (let i = 0; i < 8; i++) hit(c, out, at + (i * beat) / 2, i % 4 === 0 ? 'kick' : i % 4 === 2 ? 'snare' : 'hat');
      at += 4 * beat;
    }
  }
  return at - t;
}
