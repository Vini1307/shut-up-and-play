import type { StrumEvent } from './schedule';

type ToneModule = typeof import('tone');
type Pluck = InstanceType<ToneModule['PluckSynth']>;

export type PlayResult = { ok: true } | { ok: false; reason: 'load-failed' };

let tone: ToneModule | null = null;
// PluckSynth é monofônico e não serve de voz do PolySynth: um por corda, criado sob demanda.
const synths = new Map<number, Pluck>();

function synthFor(T: ToneModule, stringIndex: number): Pluck {
  let s = synths.get(stringIndex);
  if (!s) {
    s = new T.PluckSynth().toDestination();
    s.volume.value = -6;
    synths.set(stringIndex, s);
  }
  return s;
}

export async function playStrum(
  events: StrumEvent[],
  opts: { onNote?: (stringIndex: number) => void } = {},
): Promise<PlayResult> {
  try {
    tone ??= await import('tone');
    const T = tone;
    await T.start();
    const t0 = T.now();
    const draw = T.getDraw();
    for (const e of events) {
      const time = t0 + e.offsetMs / 1000;
      synthFor(T, e.stringIndex).triggerAttack(T.Frequency(e.midi, 'midi').toFrequency(), time);
      if (opts.onNote) {
        const cb = opts.onNote;
        draw.schedule(() => cb(e.stringIndex), time);
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'load-failed' };
  }
}
