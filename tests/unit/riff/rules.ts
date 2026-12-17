import { parseTab, type TabColumn } from '../../../src/tab';
import { getTuning, toPitchClass } from '../../../src/theory';
import type { RiffOptions } from '../../../src/riff/generate';

/**
 * Confere as regras só pelo texto da tab. As escalas estão escritas aqui em semitons, de propósito:
 * nada vem do gerador nem de `scaleNotes`.
 */
export const SEMITONES = {
  'pentatonica-menor': [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  menor: [0, 2, 3, 5, 7, 8, 10],
  frigio: [0, 1, 3, 5, 7, 8, 10],
  'frigio-dominante': [0, 1, 4, 5, 7, 8, 10],
} as const;

/** ♭2, 4, 5 e ♭7. */
const RETURNS = [1, 5, 7, 10];

interface Note {
  /** 0 = a corda mais grave. */
  low: number;
  fret: number;
  midi: number;
}
export interface Attack {
  column: number;
  notes: Note[];
  pm: boolean;
}

const mod = (n: number) => ((n % 12) + 12) % 12;
const key = (a: Attack) => a.notes.map((n) => n.midi).join('+');

export function readRiff(src: string, o: RiffOptions) {
  const strings = getTuning(o.tuning)!.strings;
  const bars: TabColumn[][] = [[]];
  for (const col of parseTab(src, strings.length)) {
    if (col.kind === 'bar') bars.push([]);
    else bars[bars.length - 1]!.push(col);
  }
  const attacks = bars.map((bar) =>
    bar.flatMap((col, column): Attack[] => {
      if (col.kind !== 'beat') return [];
      const notes = col.notes.map((n) => {
        const low = strings.length - n.string;
        return { low, fret: n.fret as number, midi: strings[low]! + (n.fret as number) };
      });
      return [{ column, notes: notes.sort((a, b) => a.low - b.low), pm: col.effects.some((e) => e.kind === 'pm') }];
    }),
  );
  return { bars, attacks };
}

/** A tônica na casa mais baixa das duas cordas graves. */
export function anchorOf(o: RiffOptions): Note {
  const strings = getTuning(o.tuning)!.strings;
  const [a, b] = [0, 1].map((low) => {
    const fret = mod(toPitchClass(o.tonic) - strings[low]!);
    return { low, fret, midi: strings[low]! + fret };
  }) as [Note, Note];
  return b.fret < a.fret ? b : a;
}

/** As regras quebradas, com o número da regra na frente; vazio = riff certo. */
export function violations(src: string, subdivision: number, o: RiffOptions): string[] {
  const out = new Set<string>();
  const { bars, attacks } = readRiff(src, o);
  const anchor = anchorOf(o);
  const degree = (midi: number) => mod(midi - toPitchClass(o.tonic));
  const scale: readonly number[] = SEMITONES[o.scale];
  const all = attacks.flat();
  const columns = 4 * subdivision;

  if (subdivision !== (o.level === 'dificil' ? 4 : 2)) out.add('0 subdivisão');
  if (bars.length !== o.bars) out.add('0 número de compassos');
  if (bars.some((b) => b.length !== columns)) out.add('0 duração do compasso');

  // 1
  for (const bar of attacks) {
    const first = bar[0];
    const ok =
      first?.column === 0 &&
      first.notes.length === 2 &&
      first.notes[0]!.low === anchor.low &&
      first.notes[0]!.fret === anchor.fret &&
      anchor.fret <= 12;
    if (!ok) out.add('1 tempo 1 sem o power chord da tônica');
  }
  const last = all[all.length - 1]!;
  if (last.notes.length !== 1 || !RETURNS.includes(degree(last.notes[0]!.midi))) out.add('1 final não leva à tônica');
  if (bars[bars.length - 1]!.at(-1)?.kind !== 'beat') out.add('1 final em pausa');

  // 2
  for (const { notes } of all.filter((a) => a.notes.length > 1)) {
    const [root, fifth] = notes as [Note, Note];
    if (notes.length !== 2 || fifth.low !== root.low + 1 || fifth.midi - root.midi !== 7) out.add('2 não é power chord');
    if (notes.some((n) => !scale.includes(degree(n.midi)))) out.add('2 power chord fora da escala');
  }

  // 3
  const loose = all.filter((a) => a.notes.length === 1).map((a) => a.notes[0]!);
  const frets = [anchor.fret, ...loose.map((n) => n.fret)];
  if (loose.some((n) => !scale.includes(degree(n.midi)))) out.add('3 nota fora da escala');
  if (all.some((a) => a.notes.some((n) => n.low > 2))) out.add('3 fora das 3 cordas graves');
  if (Math.max(...frets) - Math.min(...frets) > 4) out.add('3 fora da janela de 5 casas');
  if (anchor.fret !== 0 && all.some((a) => a.notes.some((n) => n.fret === 0))) out.add('3 corda solta sem tônica solta');

  // 4: do último ataque ao primeiro também, porque o riff repete
  all.forEach((a, i) => {
    const b = all[(i + 1) % all.length]!;
    const far = a.notes.some((x) => b.notes.some((y) => x.fret > 0 && y.fret > 0 && Math.abs(x.fret - y.fret) > 4));
    if (far || Math.abs(a.notes[0]!.fret - b.notes[0]!.fret) > 4) out.add('4 salto maior que 4 casas');
  });
  const isPedal = (a: Attack) => a.notes.length === 1 && a.notes[0]!.midi === anchor.midi;
  for (const bar of attacks) {
    const count = new Map<string, number>();
    for (const a of bar) if (!isPedal(a)) count.set(key(a), (count.get(key(a)) ?? 0) + 1);
    if ([...count.values()].some((n) => n > 3)) out.add('4 nota repetida mais de 3 vezes');
  }

  // 5
  if (all.some((a) => isPedal(a) && !a.pm)) out.add('5 pedal sem palm mute');
  if (all.some((a) => !isPedal(a) && a.pm)) out.add('5 palm mute fora do pedal');

  // 6
  if (bars.length === 2) {
    const [a, b] = bars.map((bar) => bar.map((c) => JSON.stringify(c))) as [string[], string[]];
    const half = columns / 2;
    if (a.slice(0, half).join() !== b.slice(0, half).join()) out.add('6 começo não se repete');
    if (a.slice(-subdivision).join() === b.slice(-subdivision).join()) out.add('6 final não muda');
  }

  // nível
  const used = new Set(all.flatMap((a) => a.notes.map((n) => n.low)));
  const rests = bars.flat().filter((c) => c.kind === 'rest').length;
  if (used.size > (o.level === 'facil' ? 2 : 3)) out.add('nível: cordas demais');
  if (o.level === 'facil' && rests > 0) out.add('nível: pausa no fácil');
  if (o.level === 'facil' && new Set(loose.map((n) => n.midi)).size > 4) out.add('nível: notas demais no fácil');
  if (o.level === 'facil') {
    for (const bar of attacks) {
      bar.forEach((a, i) => {
        const b = bar[i + 1];
        if (!b || (a.notes.length > 1 && b.notes.length > 1)) return;
        if (a.notes.length > 1 || b.notes.length > 1) {
          // power chord e nota solta: tudo em 4 casas, sem contar corda solta
          const pressed = [...a.notes, ...b.notes].map((n) => n.fret).filter((f) => f > 0);
          if (Math.max(...pressed) - Math.min(...pressed) > 3) out.add('nível: troca de corda difícil');
          return;
        }
        const [x, y] = [a.notes[0]!, b.notes[0]!];
        const fretted = x.fret > 0 && y.fret > 0;
        if (x.low !== y.low && fretted && Math.abs(x.fret - y.fret) > 2) out.add('nível: troca de corda difícil');
      });
    }
  }
  if (o.level === 'medio' && rests === 0) out.add('nível: médio sem pausa');
  if (o.level !== 'medio') {
    for (const bar of attacks) {
      bar.forEach((a, i) => {
        const b = bar[i + 1];
        if (!b || b.column !== a.column + 1) return;
        if (Math.min(...a.notes.flatMap((x) => b.notes.map((y) => Math.abs(x.low - y.low)))) > 1) {
          out.add('nível: pulo de corda');
        }
      });
    }
  }
  return [...out];
}
