export const METERS = ['2/4', '3/4', '4/4', '5/4', '6/4', '7/4', '6/8', '7/8', '9/8', '12/8'] as const;
export type Meter = (typeof METERS)[number];
export type Subdivision = 1 | 2 | 3 | 4;
/** acento, normal, mudo */
export type Accent = 'a' | 'n' | 'm';
/** atBeats: pulsos desde o início do compasso */
export interface Click {
  atBeats: number;
  beat: number;
  level: 'acento' | 'normal' | 'sub';
}

const COMPOUND: Partial<Record<Meter, number>> = { '6/8': 2, '9/8': 3, '12/8': 4 };

export function beatsPerBar(m: Meter): number {
  return COMPOUND[m] ?? Number(m.split('/')[0]);
}

export function defaultAccents(m: Meter): Accent[] {
  if (m === '7/8') return ['a', 'n', 'a', 'n', 'a', 'n', 'n'];
  return Array.from({ length: beatsPerBar(m) }, (_, i): Accent => (i === 0 ? 'a' : 'n'));
}

export function buildBar(o: { meter: Meter; subdivision: Subdivision; swing: number; accents: Accent[] }): Click[] {
  const { meter, subdivision, accents } = o;
  const s = o.swing / 100;
  const compound = COMPOUND[meter] !== undefined;
  const clicks: Click[] = [];
  for (let beat = 0; beat < beatsPerBar(meter); beat++) {
    const accent = accents[beat] ?? 'n';
    if (accent === 'm') continue;
    clicks.push({ atBeats: beat, beat, level: accent === 'a' ? 'acento' : 'normal' });
    let subs: number[] = [];
    if (compound) subs = [1 / 3, 2 / 3];
    else if (meter !== '7/8') {
      if (subdivision === 2) subs = [s];
      else if (subdivision === 3) subs = [1 / 3, 2 / 3];
      else if (subdivision === 4) subs = [s / 2, 0.5, 0.5 + s / 2];
    }
    for (const f of subs) clicks.push({ atBeats: beat + f, beat, level: 'sub' });
  }
  return clicks;
}

export function tapTempo(timesMs: number[]): number | null {
  let intervals: number[] = [];
  for (let i = 1; i < timesMs.length; i++) {
    const d = (timesMs[i] ?? 0) - (timesMs[i - 1] ?? 0);
    intervals = d > 2000 ? [] : [...intervals, d];
  }
  const last = intervals.slice(-4);
  if (last.length === 0) return null;
  const avg = last.reduce((a, b) => a + b, 0) / last.length;
  return Math.min(250, Math.max(30, Math.round(60000 / avg)));
}

export function tempoName(bpm: number): string {
  if (bpm < 60) return 'Largo';
  if (bpm < 76) return 'Adagio';
  if (bpm < 108) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 156) return 'Allegro';
  if (bpm < 176) return 'Vivace';
  return 'Presto';
}
