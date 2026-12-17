import { makeRng, shuffle } from '../quiz/rng';
import {
  TUNINGS,
  chordSymbol,
  getScaleType,
  getTuning,
  noteSymbol,
  scaleNotes,
  scaleTonic,
  toPitchClass,
  type ScaleTypeId,
  type SpelledNote,
  type TuningId,
} from '../theory';

export const RIFF_SCALES = [
  'pentatonica-menor',
  'blues',
  'menor',
  'frigio',
  'frigio-dominante',
] as const satisfies readonly ScaleTypeId[];
export type RiffScale = (typeof RIFF_SCALES)[number];

export const RIFF_LEVELS = ['facil', 'medio', 'dificil'] as const;
export type RiffLevel = (typeof RIFF_LEVELS)[number];

export interface RiffOptions {
  /** Só a altura conta: a grafia do riff é a da escala (E♭ frígio sai como D♯ frígio). */
  tonic: SpelledNote;
  scale: RiffScale;
  tuning: TuningId;
  level: RiffLevel;
  bars: 1 | 2;
  /** Não muda as notas. */
  bpm: number;
  /** 1 a `MAX_SEED`. */
  seed: number;
}

/** `src` é o texto que `Tab` recebe; `subdivision`: 2 = colcheias, 4 = semicolcheias. */
export interface Riff {
  src: string;
  subdivision: 2 | 4;
  /** Power chords sem repetir, na ordem em que aparecem: E5, G5… */
  chords: string[];
  /** Todas as notas que soam (as dos power chords também), na ordem da escala. */
  notes: string[];
}

export const MAX_SEED = 999_999;

/** 4ª justa: a 5ª do power chord fica 2 casas acima; 5ª justa (drop): na mesma casa. */
const POWER_CHORD_GAPS = [5, 7];

/** Afinações em que o power chord cabe nas duas cordas mais graves. */
export const RIFF_TUNINGS: readonly TuningId[] = TUNINGS.filter((t) =>
  POWER_CHORD_GAPS.includes(t.strings[1]! - t.strings[0]!),
).map((t) => t.id);

/** Graus que puxam de volta para a tônica quando o riff recomeça. */
const RETURN_DEGREES = ['♭2', '4', '5', '♭7'];

/**
 * As notas que separam a escala das parecidas: sem uma delas, o riff seria de outra escala. Em
 * ordem de preferência: vale o 1º grupo que cabe em alguma janela. No frígio dominante, só a 3 o
 * separa do frígio.
 */
const COLOR: Record<RiffScale, readonly (readonly string[])[]> = {
  'pentatonica-menor': [],
  blues: [['♭5']],
  menor: [['2', '♭6']],
  frigio: [['♭2']],
  'frigio-dominante': [['3'], ['♭2']],
};

/*
 * O riff é montado em metades de compasso, cada uma um molde de ritmo. Uma letra por coluna:
 *   T power chord da tônica   p pedal da tônica (palm mute)   r pausa
 *   K outro power chord       M nota do motivo                (K e M são os mesmos no riff todo)
 *   w notas que caminham pela escala até E, a última nota do compasso
 */
const HEADS: Record<RiffLevel, readonly string[]> = {
  facil: ['TppM', 'TpMp', 'TTpp', 'TTpM', 'TpMM', 'TppK', 'TpKp'],
  medio: ['TrpM', 'TrpK', 'TprM', 'TrTp', 'TrMp', 'TpMr', 'TprK', 'TrKr'],
  dificil: ['TrppTrpp', 'TrppMrpp', 'TppMppMp', 'TppTppMp', 'TpppMppp', 'TrppppMp', 'TrppKrpp', 'TppKppMp'],
};
const TAILS: Record<RiffLevel, readonly string[]> = {
  facil: ['ppwE', 'ppME', 'pwwE', 'MpwE', 'KppE', 'KpwE', 'KKwE', 'TpwE', 'pMpE', 'wwwE'],
  medio: ['ppwE', 'pwwE', 'wwwE', 'prwE', 'KrwE', 'KrpE', 'MrwE', 'KpwE', 'TrwE', 'rwwE'],
  dificil: ['ppppwwwE', 'KrppwwwE', 'KrKrppwE', 'MppMppwE', 'KppKppwE', 'TrppwwwE', 'pppprwwE', 'MpMpwwwE', 'KrKrwwwE'],
};

/** Caminho até E, em passos na escala contados a partir dela; o sinal dá a direção. */
const WALKS: Record<number, readonly (readonly number[])[]> = {
  0: [[]],
  1: [[1], [-1]],
  2: [[2, 1], [-2, -1], [0, 1], [0, -1]],
  3: [[3, 2, 1], [-3, -2, -1], [1, 2, 1], [-1, -2, -1], [1, 0, 1], [-1, 0, -1]],
};

/** Casas da janela: no fácil, um dedo por casa. */
const WINDOW: Record<RiffLevel, number> = { facil: 4, medio: 5, dificil: 5 };
const MAX_JUMP = 4;
const MAX_REPEATS = 3;
/** Trocar de corda entre duas notas presas, no fácil: no máximo o alcance do power chord. */
const EASY_REACH = 2;
/** Notas soltas diferentes no nível fácil, contando o pedal. */
const EASY_NOTES = 4;

/** `low`: 0 = a corda mais grave. */
interface Pos {
  low: number;
  fret: number;
  midi: number;
  degree: number;
}
interface Beat {
  notes: readonly Pos[];
  pedal: boolean;
}
/** `null` = pausa. */
type Slot = Beat | null;

interface Material {
  tonic: Beat;
  pedal: Beat;
  chords: Beat[];
  motifs: Beat[];
  /** Notas da janela, do grave ao agudo. */
  pool: Beat[];
  returns: Beat[];
  /** Notas que dão a cor da escala; vazio se ela não tem, ou se nenhuma cabe na janela. */
  colors: Beat[];
}
/** K e M já escolhidos. */
interface Picked {
  K?: Beat;
  M?: Beat;
}
interface Half extends Picked {
  slots: Slot[];
}

const mod = (n: number) => ((n % 12) + 12) % 12;

interface SpelledScale {
  notes: SpelledNote[];
  degrees: string[];
}

function spell({ tonic: root, scale }: Pick<RiffOptions, 'tonic' | 'scale'>): SpelledScale {
  return { notes: scaleNotes(scaleTonic(root, scale), scale), degrees: getScaleType(scale).degrees };
}

/** Uma janela de casas por item: o que a mão alcança sem sair do lugar. */
function materials(o: RiffOptions, scale: SpelledScale): Material[] {
  const open = getTuning(o.tuning)!.strings;
  const pcs: number[] = scale.notes.map(toPitchClass);
  const root = pcs[0]!;

  const at = (low: number, fret: number): Pos | null => {
    const midi = open[low]! + fret;
    const degree = pcs.indexOf(mod(midi));
    return degree < 0 ? null : { low, fret, midi, degree };
  };
  const powerChord = (low: number, fret: number): Beat | null => {
    const gap = open[low + 1]! - open[low]!;
    const a = at(low, fret);
    const b = at(low + 1, fret + 7 - gap);
    return a && b && POWER_CHORD_GAPS.includes(gap) ? { notes: [a, b], pedal: false } : null;
  };

  const having = (beats: readonly Beat[], degrees: readonly string[]) =>
    beats.filter((b) => degrees.includes(scale.degrees[b.notes[0]!.degree]!));

  const [first, second] = [mod(root - open[0]!), mod(root - open[1]!)] as [number, number];
  const low = second < first ? 1 : 0;
  const fret = Math.min(first, second);
  const tonic = powerChord(low, fret);
  if (!tonic) return [];

  const strings = o.level === 'facil' ? [low, low + 1] : [0, 1, 2];
  // A 5ª do power chord também fica na janela. Corda solta só quando a tônica é a corda solta.
  const top = tonic.notes[1]!.fret;
  const lowest = fret === 0 ? 0 : Math.max(1, top - WINDOW[o.level] + 1);

  const windows: Material[] = [];
  for (let from = lowest; from <= fret; from++) {
    const frets = Array.from({ length: fret === 0 ? 5 : WINDOW[o.level] }, (_, i) => from + i);
    const spots = strings.flatMap((s) => frets.map((f) => [s, f] as const));
    const pool = spots
      .flatMap(([s, f]) => at(s, f) ?? [])
      .sort((a, b) => a.midi - b.midi)
      .map((p): Beat => ({ notes: [p], pedal: p.low === low && p.fret === fret }));
    const free = pool.filter((b) => !b.pedal);
    windows.push({
      tonic,
      pedal: pool.find((b) => b.pedal)!,
      chords: spots
        .filter(([s]) => strings.includes(s + 1))
        .flatMap(([s, f]) => powerChord(s, f) ?? [])
        .filter((c) => c.notes[0]!.degree !== 0),
      motifs: free,
      pool,
      returns: having(free, RETURN_DEGREES),
      colors: [],
    });
  }

  for (const color of COLOR[o.scale]) {
    const colorful = windows.flatMap((m): Material[] => {
      const colors = having(m.motifs, color);
      return colors.length ? [{ ...m, motifs: [...m.motifs, ...colors], colors }] : [];
    });
    if (colorful.length) return colorful;
  }
  return windows;
}

/** Todas as formas de preencher um molde. `ends`: as notas que servem de E. */
function fill(template: string, m: Material, picked: Picked, ends: readonly Beat[]): Half[] {
  const choices = (letter: 'K' | 'M', from: readonly Beat[]) =>
    !template.includes(letter) || picked[letter] ? [picked[letter]] : from;
  const walk = template.split('w').length - 1;
  const walks = template.endsWith('E')
    ? ends.flatMap((end) => {
        const at = m.pool.indexOf(end);
        return WALKS[walk]!.flatMap((steps) => {
          const notes = steps.map((s) => m.pool[at + s]);
          return notes.every((n) => n !== undefined) ? [[...notes, end]] : [];
        });
      })
    : [[]];

  return choices('K', m.chords).flatMap((K) =>
    choices('M', m.motifs).flatMap((M) =>
      walks.map((line): Half => {
        let next = 0;
        const slots = [...template].map((letter): Slot => {
          if (letter === 'T') return m.tonic;
          if (letter === 'p') return m.pedal;
          if (letter === 'K') return K!;
          if (letter === 'M') return M!;
          return letter === 'r' ? null : line[next++]!;
        });
        return { slots, ...(K && { K }), ...(M && { M }) };
      }),
    ),
  );
}

/** Salto entre as fundamentais e, sem corda solta (que não prende a mão), entre quaisquer dedos. */
function canFollow(a: Beat, b: Beat): boolean {
  if (Math.abs(a.notes[0]!.fret - b.notes[0]!.fret) > MAX_JUMP) return false;
  return a.notes.every((x) =>
    b.notes.every((y) => x.fret === 0 || y.fret === 0 || Math.abs(x.fret - y.fret) <= MAX_JUMP),
  );
}

function skipsString(a: Beat, b: Beat): boolean {
  return a.notes.every((x) => b.notes.every((y) => Math.abs(x.low - y.low) > 1));
}

/** Difícil para quem começa, entre colcheias seguidas. Entre dois power chords, a mão só desliza. */
function isHardSwitch(a: Beat, b: Beat): boolean {
  if (a.notes.length > 1 && b.notes.length > 1) return false;
  if (a.notes.length > 1 || b.notes.length > 1) {
    // a nota solta cabe na posição de mão do power chord?
    const pressed = [...a.notes, ...b.notes].map((n) => n.fret).filter((f) => f > 0);
    return Math.max(...pressed) - Math.min(...pressed) >= WINDOW.facil;
  }
  const [x, y] = [a.notes[0]!, b.notes[0]!];
  return x.low !== y.low && x.fret > 0 && y.fret > 0 && Math.abs(x.fret - y.fret) > EASY_REACH;
}

function isPlayable(bar: readonly Slot[], level: RiffLevel): boolean {
  const count = new Map<Beat, number>();
  let prev: Beat | null = null;
  for (let i = 0; i < bar.length; i++) {
    const beat = bar[i]!;
    if (!beat) continue;
    if (prev && !canFollow(prev, beat)) return false;
    if (prev && level !== 'medio' && bar[i - 1] && skipsString(prev, beat)) return false;
    if (prev && level === 'facil' && isHardSwitch(prev, beat)) return false;
    if (!beat.pedal) {
      const n = (count.get(beat) ?? 0) + 1;
      if (n > MAX_REPEATS) return false;
      count.set(beat, n);
    }
    prev = beat;
  }
  // o compasso seguinte (ou a volta do riff) começa no power chord da tônica
  return canFollow(prev!, bar[0]!);
}

function fewNotes(slots: readonly Slot[]): boolean {
  return new Set(slots.filter((s) => s?.notes.length === 1)).size <= EASY_NOTES;
}

/** O riff em compassos, ou `null` se nenhum cabe nas regras: procura em todas as janelas e moldes. */
function compose(o: RiffOptions, scale: SpelledScale): Slot[][] | null {
  const rng = makeRng(o.seed);
  const fits = (slots: Slot[]) => o.level !== 'facil' || fewNotes(slots);
  const hasColor = (slots: Slot[], m: Material) => {
    const degrees = m.colors.map((c) => c.notes[0]!.degree);
    return !degrees.length || slots.some((s) => s?.notes.some((n) => degrees.includes(n.degree)));
  };
  const beat = HEADS[o.level][0]!.length / 2;

  /** O 1º molde da lista que tem preenchimento válido, e um preenchimento dele, sorteado. */
  const complete = (
    head: Half,
    m: Material,
    ends: readonly Beat[],
    tails: readonly string[],
    isValid: (slots: Slot[]) => boolean,
  ) => {
    for (const template of tails) {
      const half = shuffle(rng, fill(template, m, head, ends)).find(
        ({ slots }) => isValid(slots) && isPlayable([...head.slots, ...slots], o.level),
      );
      if (half) return { ...half, template };
    }
    return null;
  };

  for (const m of shuffle(rng, materials(o, scale))) {
    for (const headTemplate of shuffle(rng, HEADS[o.level])) {
      for (const head of shuffle(rng, fill(headTemplate, m, {}, []))) {
        const tails = shuffle(rng, TAILS[o.level]);
        const isWhole = (slots: Slot[]) => fits([...head.slots, ...slots]) && hasColor([...head.slots, ...slots], m);
        if (o.bars === 1) {
          const end = complete(head, m, m.returns, tails, isWhole);
          if (end) return [[...head.slots, ...end.slots]];
          continue;
        }
        // Pergunta e resposta: o 1º compasso acaba em qualquer nota, o 2º volta para a tônica.
        const question = complete(head, m, m.pool.filter((b) => !b.pedal), tails, (slots) =>
          fits([...head.slots, ...slots]),
        );
        if (!question) continue;
        // metade das vezes a resposta usa o mesmo ritmo da pergunta, com outras notas
        const answers = rng() < 0.5 ? [question.template, ...tails] : shuffle(rng, tails);
        const answer = complete({ ...question, slots: head.slots }, m, m.returns, answers, (slots) => {
          const changes = slots.slice(-beat).some((s, i) => s !== question.slots.at(i - beat));
          return changes && isWhole([...question.slots, ...slots]);
        });
        if (answer) {
          return [
            [...head.slots, ...question.slots],
            [...head.slots, ...answer.slots],
          ];
        }
      }
    }
  }
  return null;
}

function slotText(slot: Slot, stringCount: number): string {
  if (!slot) return 'r';
  const notes = slot.notes.map((n) => `${n.fret}.${stringCount - n.low}`);
  if (notes.length > 1) return `(${notes.join(' ')})`;
  return slot.pedal ? `${notes[0]}{pm}` : notes[0]!;
}

/** Mesmas opções e mesma semente: sempre o mesmo riff. Lança erro se `isRiffAvailable` for falso. */
export function generateRiff(o: RiffOptions): Riff {
  const scale = spell(o);
  const bars = compose(o, scale);
  if (!bars) throw new Error(`Sem riff possível: ${noteSymbol(o.tonic)} ${o.scale} em ${o.tuning}`);

  const stringCount = getTuning(o.tuning)!.strings.length;
  const beats = bars.flat().filter((s) => s !== null);
  const degrees = new Set(beats.flatMap((b) => b.notes.map((n) => n.degree)));
  const roots = new Set(beats.filter((b) => b.notes.length > 1).map((b) => b.notes[0]!.degree));
  return {
    src: bars.map((bar) => bar.map((s) => slotText(s, stringCount)).join(' ')).join(' | '),
    subdivision: o.level === 'dificil' ? 4 : 2,
    chords: [...roots].map((d) => chordSymbol(scale.notes[d]!, '5')),
    notes: scale.notes.filter((_, d) => degrees.has(d)).map(noteSymbol),
  };
}

/** A combinação tem riff dentro das regras? Não depende da semente nem do andamento. */
export function isRiffAvailable(o: Omit<RiffOptions, 'seed' | 'bpm'>): boolean {
  if (!RIFF_TUNINGS.includes(o.tuning)) return false;
  const options = { ...o, bpm: 0, seed: 1 };
  return compose(options, spell(options)) !== null;
}

/** A próxima semente cujo riff é diferente do atual; depois de `MAX_SEED`, volta à 1. */
export function nextSeed(o: RiffOptions): number {
  const current = generateRiff(o).src;
  let seed = o.seed >= 1 && o.seed <= MAX_SEED ? Math.floor(o.seed) : 0;
  for (let tries = 0; tries < MAX_SEED; tries++) {
    seed = (seed % MAX_SEED) + 1;
    if (generateRiff({ ...o, seed }).src !== current) break;
  }
  return seed;
}
