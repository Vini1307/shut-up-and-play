import { expect, it } from 'vitest';
import { RIFF_LEVELS, RIFF_SCALES, generateRiff, type RiffOptions } from '../../../src/riff/generate';
import { ROOTS, noteSymbol, parseNote, toPitchClass } from '../../../src/theory';
import { readRiff, violations } from './rules';

const SEEDS = 50;

export const base: RiffOptions = {
  tonic: parseNote('E')!,
  scale: 'pentatonica-menor',
  tuning: 'padrao',
  level: 'facil',
  bars: 2,
  bpm: 90,
  seed: 1,
};

export const combos = (tuning: RiffOptions['tuning']): RiffOptions[] =>
  ROOTS.flatMap(({ note: tonic }) =>
    RIFF_SCALES.flatMap((scale) =>
      RIFF_LEVELS.flatMap((level) => ([1, 2] as const).map((bars) => ({ ...base, tonic, scale, tuning, level, bars }))),
    ),
  );
export const label = (o: RiffOptions) =>
  `${noteSymbol(o.tonic)} ${o.scale} ${o.tuning} ${o.level} ${o.bars} compasso(s) semente ${o.seed}`;
export const pcOf = (symbol: string) => toPitchClass(parseNote(symbol)!);

/** Dividido em dois arquivos de teste só para rodarem em paralelo. */
export function sweep(tunings: readonly RiffOptions['tuning'][]): void {
  it.each(tunings)(
    `%s: todas as regras em todas as combinações × ${SEEDS} sementes`,
    (tuning) => {
      const broken: string[] = [];
      for (const combo of combos(tuning)) {
        const different = new Set<string>();
        for (let seed = 1; seed <= SEEDS; seed++) {
          const o = { ...combo, seed };
          const riff = generateRiff(o);
          different.add(riff.src);
          const errors = violations(riff.src, riff.subdivision, o);

          // nomes dos acordes e das notas batem com a tab
          const attacks = readRiff(riff.src, o).attacks.flat();
          const roots = attacks.filter((a) => a.notes.length === 2).map((a) => a.notes[0]!.midi % 12);
          const heard = attacks.flatMap((a) => a.notes.map((n) => n.midi % 12));
          const sorted = (list: number[]) => [...new Set(list)].sort((a, b) => a - b).join();
          if (sorted(riff.chords.map((c) => pcOf(c.replace(/5$/, '')))) !== sorted(roots)) errors.push('chords');
          if (sorted(riff.notes.map(pcOf)) !== sorted(heard)) errors.push('notes');
          if (new Set(riff.notes).size !== riff.notes.length) errors.push('notes repetidas');

          if (errors.length) broken.push(`${label(o)}: ${errors.join(', ')} → ${riff.src}`);
        }
        if (different.size < SEEDS / 2) broken.push(`${label(combo)}: só ${different.size} riffs diferentes`);
      }
      expect(broken.length, broken.slice(0, 5).join('\n')).toBe(0);
    },
    60_000,
  );
}
