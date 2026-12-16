import {
  ROOTS,
  chordNotes,
  chordSymbol,
  degreeToChord,
  diatonicChords,
  formatDegree,
  getScaleType,
  intervalNote,
  keyAccidentalCount,
  notePt,
  noteSymbol,
  parseNote,
  preferredTonic,
  scaleNotes,
  spellPitchClass,
  toPitchClass,
  tonalName,
  type PitchClass,
  type ScaleTypeId,
  type SpelledNote,
  type Step,
} from '../theory';
import type { EarOptions } from '../lib/earTraining';
import { earChordQuestion, earIntervalQuestion } from './ear';
import { type Chord, chordIn, noteOption, sequenceOf, symbolOf, symbolOption } from './harmony';
import { pick, randInt, shuffle } from './rng';
import { joinE, natural, pcOf, ptWithLetter, semitonsWord, type Rng } from './shared';
import type { QuizAudio, QuizOption, QuizQuestion } from './types';

// ---------- auxiliares ----------

const N = (s: string): SpelledNote => parseNote(s)!;
const notesOf = (symbols: string[]) => symbols.map(N);
const hasAccidental = (n: SpelledNote) => n.alt !== 0;
const samePc = (a: SpelledNote, b: SpelledNote) => toPitchClass(a) === toPitchClass(b);
/** "Dó, Mi, Sol" */
const namesPt = (notes: SpelledNote[]) => notes.map(notePt).join(', ');

/**
 * As 3 opções erradas: as `forced` primeiro, o resto sorteado do `pool`, sem repetir o som de
 * ninguém. Ter ou não acidente não pode entregar a resposta: uma errada é como ela, se o pool tiver.
 */
function wrongOptions(rng: Rng, answer: SpelledNote, forced: SpelledNote[], pool: SpelledNote[]): SpelledNote[] {
  const seen = new Set<number>([toPitchClass(answer)]);
  const fresh = (list: SpelledNote[]) =>
    list.filter((x) => {
      const pc = toPitchClass(x);
      if (seen.has(pc)) return false;
      seen.add(pc);
      return true;
    });
  const first = fresh(forced);
  const rest = fresh(shuffle(rng, pool));
  const room = 3 - first.length;
  const others = [...first, ...rest.slice(0, room)];
  const alike = (x: SpelledNote) => hasAccidental(x) === hasAccidental(answer);
  if (room > 0 && !others.some(alike)) {
    const swap = rest.slice(room).find(alike);
    if (swap) others[others.length - 1] = swap;
  }
  return others;
}

const noteChoices = (rng: Rng, answer: SpelledNote, others: SpelledNote[]): QuizOption[] =>
  shuffle(rng, [answer, ...others]).map(noteOption);

// ---------- Nível 5: teoria ----------

type Tetrad = '7m' | '7' | 'm7' | 'm7b5';
const TETRADS: readonly Tetrad[] = ['7m', '7', 'm7', 'm7b5'];
const TETRAD_FORMULA: Record<Tetrad, string> = {
  '7m': 'tríade maior com 7ª maior',
  '7': 'tríade maior com 7ª menor',
  m7: 'tríade menor com 7ª menor',
  m7b5: 'tríade diminuta com 7ª menor',
};
/** Mi♯, Si♯, Fá♭ e Dó♭ são notas de nome estranho para quem começa. */
const oddName = (x: SpelledNote) => (x.alt === 1 && (x.letter === 'E' || x.letter === 'B')) || (x.alt === -1 && (x.letter === 'F' || x.letter === 'C'));
/** Raízes cujas quatro tétrades se escrevem só com acidentes simples e nomes comuns. */
const TETRAD_ROOTS = ROOTS.map((r) => r.note).filter((r) =>
  TETRADS.every((q) => chordNotes(r, q).every((x) => Math.abs(x.alt) < 2 && !oddName(x))),
);

export function tetradNotesQuestion(root: SpelledNote, quality: Tetrad, rng: Rng): QuizQuestion {
  const notes = (q: Tetrad) => chordNotes(root, q);
  const option = (q: Tetrad): QuizOption => ({ value: notes(q).map(tonalName).join(' '), label: namesPt(notes(q)) });
  return {
    id: `n5t-notas-${tonalName(root)}-${quality}`,
    prompt: `Quais são as notas de ${chordSymbol(root, quality)}${quality === '7m' ? ` (${noteSymbol(root)}maj7)` : ''}?`,
    options: shuffle(rng, TETRADS).map(option),
    answer: option(quality).value,
    explanation: `${chordSymbol(root, quality)} é ${TETRAD_FORMULA[quality]}: ${namesPt(notes(quality))}.`,
  };
}

const TETRAD_TONICS = notesOf(['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab']);
const DEGREE_PHRASE: Record<Tetrad, string> = {
  '7m': 'maior com 7ª maior',
  '7': 'maior com 7ª menor, o dominante',
  m7: 'menor com 7ª menor',
  m7b5: 'meio-diminuto',
};

export function tetradDegreeQuestion(tonic: SpelledNote, step: Step, rng: Rng): QuizQuestion {
  const field = diatonicChords(tonic, 'maior', 'tetrades');
  const chord = field[step - 1]!;
  const quality = chord.quality as Tetrad;
  const label = formatDegree(chord.token);
  const others = shuffle(
    rng,
    field.filter((c) => c.step !== step),
  );
  // O tipo escrito no grau não pode entregar a resposta: outra opção tem o mesmo tipo, em outra raiz.
  const sameKind: Chord = { root: others[0]!.root, quality };
  const swapped: Chord = { root: chord.root, quality: pick(rng, TETRADS.filter((q) => q !== quality)) };
  const another: Chord = { root: others[1]!.root, quality: others[1]!.quality };
  return {
    id: `n5t-grau-${tonalName(tonic)}-${step}`,
    prompt: `No campo harmônico de ${notePt(tonic)} maior em tétrades, qual acorde é o ${label}?`,
    options: shuffle(rng, [{ root: chord.root, quality }, swapped, sameKind, another].map(symbolOf)).map(symbolOption),
    answer: chordSymbol(chord.root, quality),
    explanation: `A ${step}ª nota de ${notePt(tonic)} maior é ${notePt(chord.root)}. O ${label} é ${DEGREE_PHRASE[quality]}: ${chordSymbol(chord.root, quality)}.`,
  };
}

type Shape = 'C' | 'A' | 'G' | 'E' | 'D';
const SHAPES: readonly Shape[] = ['C', 'A', 'G', 'E', 'D'];
const SHAPE_ROOT: Record<Shape, SpelledNote> = {
  C: natural('C'),
  A: natural('A'),
  G: natural('G'),
  E: natural('E'),
  D: natural('D'),
};

export function cagedQuestion(shape: Shape, fret: number, rng: Rng): QuizQuestion {
  const base = SHAPE_ROOT[shape];
  const pc = pcOf(toPitchClass(base) + fret);
  const target = ROOTS.find((r) => toPitchClass(r.note) === pc)!.note;
  const label = (s: Shape) => `Forma de ${ptWithLetter(SHAPE_ROOT[s])}`;
  const others = shuffle(
    rng,
    SHAPES.filter((s) => s !== shape),
  ).slice(0, 3);
  return {
    id: `n5t-caged-${shape}-${fret}`,
    prompt: `Com a pestana na casa ${fret}, qual forma do CAGED toca ${ptWithLetter(target)}?`,
    options: shuffle(rng, [shape, ...others]).map((s) => ({ value: s, label: label(s) })),
    answer: shape,
    explanation: `A forma de ${notePt(base)} é o desenho do acorde de ${notePt(base)} aberto. Com a pestana na casa ${fret}, tudo sobe ${semitonsWord(fret)}: ${notePt(base)} vira ${notePt(target)}.`,
  };
}

// ---------- Nível 5: ouvido ----------

const EAR_TETRADS: EarOptions = { mode: 'acordes', items: [...TETRADS], sound: 'subindo' };

// ---------- Nível 6: teoria ----------

const HARMONIC_TONICS = notesOf(['A', 'E', 'B', 'D', 'G', 'C', 'F']);

export function harmonicChangeQuestion(tonic: SpelledNote, rng: Rng): QuizQuestion {
  const natural7 = scaleNotes(tonic, 'menor')[6]!;
  const harmonic7 = scaleNotes(tonic, 'menor-harmonica')[6]!;
  const pool = scaleNotes(tonic, 'menor').slice(0, 6);
  return {
    id: `n6t-muda-${tonalName(tonic)}`,
    prompt: `Da menor natural para a menor harmônica de ${notePt(tonic)}, qual nota muda?`,
    options: noteChoices(rng, natural7, wrongOptions(rng, natural7, [], pool)),
    answer: tonalName(natural7),
    explanation: `A menor harmônica sobe a 7ª nota meio tom: ${notePt(natural7)} vira ${notePt(harmonic7)}. As outras seis ficam iguais.`,
  };
}

const PHRYGIAN_TONICS = notesOf(['E', 'B', 'F#', 'A', 'D', 'G', 'C']);
const NATURAL_NOTES = notesOf(['C', 'D', 'E', 'F', 'G', 'A', 'B']);

export function phrygianSourceQuestion(tonic: SpelledNote, rng: Rng): QuizQuestion {
  // o frígio dominante é o 5º modo: a menor harmônica começa 5 semitons acima (7 abaixo)
  const source = intervalNote(tonic, 'quarta-justa');
  const harmonic = scaleNotes(source, 'menor-harmonica');
  const wrong = wrongOptions(rng, source, [tonic], NATURAL_NOTES);
  const option = (n: SpelledNote): QuizOption => ({ value: tonalName(n), label: `${notePt(n)} menor harmônica` });
  return {
    id: `n6t-origem-${tonalName(tonic)}`,
    prompt: `De qual menor harmônica vem o frígio dominante de ${notePt(tonic)}?`,
    options: shuffle(rng, [source, ...wrong]).map(option),
    answer: tonalName(source),
    explanation: `O frígio dominante começa no 5º grau da menor harmônica. Em ${notePt(source)} menor harmônica (${namesPt(harmonic)}), o 5º grau é ${notePt(tonic)}.`,
  };
}

const ANDALUSIAN_TONICS = notesOf(['A', 'E', 'B', 'D', 'G', 'C', 'F']);

export function andalusianQuestion(tonic: SpelledNote, rng: Rng): QuizQuestion {
  const minor = scaleNotes(tonic, 'menor');
  const harmonic = scaleNotes(tonic, 'menor-harmonica');
  const sym = (note: SpelledNote, quality: 'maior' | 'menor') => chordSymbol(note, quality);
  const five = harmonic[4]!;
  return {
    id: `n6t-andaluza-${tonalName(tonic)}`,
    prompt: `Na cadência andaluza (${[sym(tonic, 'menor'), sym(minor[6]!, 'maior'), sym(minor[5]!, 'maior')].join(' – ')} – ?), qual é o último acorde?`,
    // o V maior (a resposta), o v menor, o iv e o ♭III: duas opções maiores e duas menores
    options: shuffle(rng, [sym(five, 'maior'), sym(five, 'menor'), sym(minor[3]!, 'menor'), sym(minor[2]!, 'maior')]).map(
      symbolOption,
    ),
    answer: sym(five, 'maior'),
    explanation: `O último é o V, maior: ${sym(five, 'maior')}. Ele traz ${notePt(harmonic[6]!)}, a 7ª da menor harmônica.`,
  };
}

export function phrygianDiffQuestion(tonic: SpelledNote, form: 'grau' | 'nota', rng: Rng): QuizQuestion {
  const phrygian = scaleNotes(tonic, 'frigio');
  const dominant = scaleNotes(tonic, 'frigio-dominante');
  const name = notePt(tonic);
  const summary = `No frígio de ${name}, o ${notePt(phrygian[2]!)} é a 3ª; no frígio dominante, vira ${notePt(dominant[2]!)}. As outras notas ficam iguais.`;
  if (form === 'grau') {
    return {
      // sem a tônica no id: no máximo uma por rodada, já que a resposta é sempre a mesma
      id: 'n6t-frigio-grau',
      prompt: `O frígio e o frígio dominante de ${name} têm uma nota diferente. Em que grau?`,
      options: shuffle(rng, ['2', '3', '6', '7']).map((d) => ({ value: d, label: `${d}ª` })),
      answer: '3',
      explanation: summary,
    };
  }
  const answer = dominant[2]!;
  const both = new Set([...phrygian, ...dominant].map(toPitchClass));
  const prefer = dominant.some((x) => x.alt > 0) ? 'sharp' : 'flat';
  const neither = Array.from({ length: 12 }, (_, pc) => pc as PitchClass)
    .filter((pc) => !both.has(pc))
    .map((pc) => spellPitchClass(pc, prefer));
  const wrong = wrongOptions(rng, answer, [phrygian[2]!], [...neither, ...phrygian.filter((_, i) => i !== 2)]);
  return {
    id: `n6t-frigio-${tonalName(tonic)}-nota`,
    prompt: `Qual nota está no frígio dominante de ${name}, mas não no frígio?`,
    options: noteChoices(rng, answer, wrong),
    answer: tonalName(answer),
    explanation: summary,
  };
}

// ---------- Nível 6: ouvido ----------

/** Escalas tocadas: tônicas de até 3 acidentes nas três opções. */
const SCALE_EAR_TONICS = notesOf(['C', 'D', 'E', 'F', 'G', 'A']);
const SCALE_LABELS: Partial<Record<ScaleTypeId, string>> = {
  menor: 'Menor natural',
  'menor-harmonica': 'Menor harmônica',
  frigio: 'Frígio',
  maior: 'Maior',
  mixolidio: 'Mixolídio',
  dorico: 'Dórico',
};
const SCALE_HINTS: Partial<Record<ScaleTypeId, string>> = {
  menor: 'A 2ª fica 1 tom acima da tônica, e a 7ª, 1 tom abaixo da tônica de cima.',
  'menor-harmonica': 'A 7ª nota fica meio tom abaixo da tônica de cima.',
  frigio: 'A 2ª nota fica meio tom acima da tônica.',
  maior: 'A 3ª é maior e a 7ª fica meio tom abaixo da tônica de cima.',
  mixolidio: 'Como a maior, mas a 7ª fica 1 tom abaixo da tônica de cima.',
  dorico: 'A 3ª é menor; na maior e no mixolídio, ela é maior.',
};

/** A escala subindo, uma oitava inteira (a tônica volta no fim), a partir do Dó 3. */
function scaleSound(tonic: SpelledNote, type: ScaleTypeId): QuizAudio {
  const base = 48 + toPitchClass(tonic);
  const midis = [base];
  for (const note of scaleNotes(tonic, type).slice(1)) {
    midis.push(midis[midis.length - 1]! + (pcOf(toPitchClass(note) - midis[midis.length - 1]!) || 12));
  }
  return { midis: [...midis, base + 12], mode: 'sequence' };
}

export function scaleEarQuestion(answer: ScaleTypeId, tonic: SpelledNote, kinds: readonly ScaleTypeId[]): QuizQuestion {
  const label = SCALE_LABELS[answer]!;
  return {
    id: `n${kinds.includes('dorico') ? 7 : 6}o-escala-${tonalName(tonic)}-${answer}`,
    prompt: 'Que escala é esta?',
    options: kinds.map((k) => ({ value: k, label: SCALE_LABELS[k]! })),
    answer,
    audio: scaleSound(tonic, answer),
    optionAudio: Object.fromEntries(kinds.map((k) => [k, scaleSound(tonic, k)])),
    explanation: `${label} de ${notePt(tonic)}: ${namesPt(scaleNotes(tonic, answer))}. ${SCALE_HINTS[answer]}`,
  };
}

const EAR_SECONDS: EarOptions = { mode: 'intervalos', items: ['segunda-menor', 'segunda-maior'], sound: 'subindo' };
const MINOR_KINDS = ['menor', 'menor-harmonica', 'frigio'] as const;
const MODE_KINDS = ['maior', 'mixolidio', 'dorico'] as const;

// ---------- Nível 7: teoria ----------

type Mode = 'dorico' | 'mixolidio' | 'lidio' | 'frigio' | 'locrio';
const MODES: readonly Mode[] = ['dorico', 'mixolidio', 'lidio', 'frigio', 'locrio'];
/** Posição da tônica da maior na escala do modo, e o número do modo (dórico é o 2º…). */
const MODE_PARENT: Record<Mode, { index: number; number: number }> = {
  dorico: { index: 6, number: 2 },
  frigio: { index: 5, number: 3 },
  lidio: { index: 4, number: 4 },
  mixolidio: { index: 3, number: 5 },
  locrio: { index: 1, number: 7 },
};
const CHARACTERISTIC_INDEX: Record<Mode, number> = { dorico: 5, frigio: 1, lidio: 3, mixolidio: 6, locrio: 4 };

/** Tônicas cujo modo se escreve com acidentes simples e vem de uma maior de até 4 acidentes. */
export const MODE_TONICS: Record<Mode, SpelledNote[]> = Object.fromEntries(
  MODES.map((mode) => [
    mode,
    ROOTS.map((r) => r.note).filter((t) => {
      const scale = scaleNotes(t, mode);
      return (
        scale.every((x) => Math.abs(x.alt) < 2) &&
        keyAccidentalCount(scale[MODE_PARENT[mode].index]!, 'maior') <= 4
      );
    }),
  ]),
) as Record<Mode, SpelledNote[]>;

/** A tonalidade maior de cada altura, na grafia de `preferredTonic` (calculada uma vez). */
const MAJOR_KEY_BY_PC: SpelledNote[] = Array.from({ length: 12 }, (_, pc) => preferredTonic(pc as PitchClass, 'maior'));
const majorKey = (pc: number) => MAJOR_KEY_BY_PC[pcOf(pc)]!;

/**
 * Tônicas sorteadas na nota característica: tira as combinações em que a resposta é a única nota
 * com acidente (Mi lócrio: só o Si♭), porque o acidente entregaria a resposta.
 */
export const CHARACTERISTIC_TONICS: Record<Mode, SpelledNote[]> = Object.fromEntries(
  MODES.map((mode) => [
    mode,
    MODE_TONICS[mode].filter((t) => {
      const scale = scaleNotes(t, mode);
      const answer = scale[CHARACTERISTIC_INDEX[mode]]!;
      return scale.some((x) => !samePc(x, answer) && hasAccidental(x) === hasAccidental(answer));
    }),
  ]),
) as Record<Mode, SpelledNote[]>;

const modeName = (mode: Mode) => getScaleType(mode).name.toLowerCase();

export function characteristicQuestion(mode: Mode, tonic: SpelledNote, rng: Rng): QuizQuestion {
  const scale = scaleNotes(tonic, mode);
  const answer = scale[CHARACTERISTIC_INDEX[mode]]!;
  const { characteristic, compareWith } = getScaleType(mode);
  const reference = getScaleType(compareWith!).name.toLowerCase();
  return {
    id: `n7t-caract-${mode}-${tonalName(tonic)}`,
    prompt: `Qual é a nota característica do ${modeName(mode)} de ${notePt(tonic)}?`,
    options: noteChoices(
      rng,
      answer,
      wrongOptions(
        rng,
        answer,
        [],
        scale.filter((x) => !samePc(x, answer)),
      ),
    ),
    answer: tonalName(answer),
    explanation: `O ${modeName(mode)} de ${notePt(tonic)} é ${namesPt(scale)}. O grau característico é o ${characteristic} (${notePt(answer)}): ${
      // o lócrio difere da menor natural em duas notas (♭2 e ♭5): a comparação certa é com os outros modos
      mode === 'locrio' ? 'nenhum outro modo da escala maior tem a 5ª diminuta.' : `é ele que o separa da ${reference}.`
    }`,
  };
}

export function modeParentQuestion(mode: Mode, tonic: SpelledNote, rng: Rng): QuizQuestion {
  const scale = scaleNotes(tonic, mode);
  const parent = scale[MODE_PARENT[mode].index]!;
  const parentPc = toPitchClass(parent);
  const valid = (n: SpelledNote) => keyAccidentalCount(n, 'maior') <= 4;
  // o erro clássico (a maior da própria tônica) primeiro, depois as tonalidades vizinhas
  const pool = [tonic, ...[7, 5, 2, 10, 9, 3].map((d) => majorKey(parentPc + d))].filter(valid);
  const wrong = wrongOptions(rng, parent, pool.slice(0, 1), pool.slice(1));
  const option = (n: SpelledNote): QuizOption => ({ value: tonalName(n), label: `${notePt(n)} maior` });
  return {
    id: `n7t-origem-${mode}-${tonalName(tonic)}`,
    prompt: `${notePt(tonic)} ${modeName(mode)} usa as notas de qual escala maior?`,
    options: shuffle(rng, [parent, ...wrong]).map(option),
    answer: tonalName(parent),
    explanation: `${notePt(tonic)} ${modeName(mode)} tem ${namesPt(scale)}: as mesmas notas de ${notePt(parent)} maior. O ${modeName(mode)} é o ${MODE_PARENT[mode].number}º modo da escala maior.`,
  };
}

const SECONDARY_STEPS = [2, 3, 4, 5, 6] as const;
type SecondaryStep = (typeof SECONDARY_STEPS)[number];

/** A dominante do grau (a resposta) e as outras dominantes: as de outros graus e o V7 do próprio tom. */
function secondaryChoices(tonic: SpelledNote, step: SecondaryStep) {
  const field = diatonicChords(tonic, 'maior', 'triades');
  const dominantOf = (root: SpelledNote) => intervalNote(root, 'quinta-justa');
  return {
    target: field[step - 1]!,
    answer: dominantOf(field[step - 1]!.root),
    pool: [...SECONDARY_STEPS.filter((s) => s !== step).map((s) => dominantOf(field[s - 1]!.root)), field[4]!.root],
  };
}

/** Tom e grau sorteados: sem os em que só a resposta tem acidente (V7 do IV em Si♭: só o B♭7). */
export const SECONDARY_COMBOS: { tonic: SpelledNote; step: SecondaryStep }[] = TETRAD_TONICS.flatMap((tonic) =>
  SECONDARY_STEPS.flatMap((step) => {
    const { answer, pool } = secondaryChoices(tonic, step);
    return pool.some((x) => hasAccidental(x) === hasAccidental(answer)) ? [{ tonic, step }] : [];
  }),
);

export function secondaryDominantQuestion(tonic: SpelledNote, step: SecondaryStep, rng: Rng): QuizQuestion {
  const { target, answer, pool } = secondaryChoices(tonic, step);
  const degree = formatDegree(target.token);
  const wrong = wrongOptions(rng, answer, [], pool);
  const seventh = (n: SpelledNote): Chord => ({ root: n, quality: '7' });
  return {
    id: `n7t-dominante-${tonalName(tonic)}-${step}`,
    prompt: `Em ${notePt(tonic)} maior, qual acorde é o V7 do ${degree}, a dominante secundária?`,
    options: shuffle(rng, [answer, ...wrong].map(seventh).map(symbolOf)).map(symbolOption),
    answer: chordSymbol(answer, '7'),
    explanation: `O ${degree} de ${notePt(tonic)} maior é ${chordSymbol(target.root, target.quality)}. A dominante dele fica na 5ª de ${notePt(target.root)}: ${chordSymbol(answer, '7')}.`,
  };
}

type Borrowed = 'bVI' | 'iv' | 'bVII';
const BORROWED_TONICS = notesOf(['C', 'G', 'D', 'A', 'E', 'F']);

interface Key {
  tonic: SpelledNote;
  mode: 'maior' | 'menor';
}
const keyOption = (k: Key): QuizOption => ({ value: `${tonalName(k.tonic)}-${k.mode}`, label: `${notePt(k.tonic)} ${k.mode}` });
/** As tonalidades maiores e menores de até 4 acidentes. */
const ALL_KEYS: Key[] = Array.from({ length: 12 }, (_, pc) =>
  (['maior', 'menor'] as const).map((mode) => ({ tonic: preferredTonic(pc as PitchClass, mode), mode })),
)
  .flat()
  .filter((k) => keyAccidentalCount(k.tonic, k.mode) <= 4);

const TRIADS_CACHE = new Map<string, Set<string>>();
/** Os acordes do campo da tonalidade, como "raiz-tipo" (calculados uma vez). */
function triadsOf(k: Key): Set<string> {
  const id = keyOption(k).value;
  let set = TRIADS_CACHE.get(id);
  if (!set) {
    set = new Set(diatonicChords(k.tonic, k.mode, 'triades').map((c) => `${toPitchClass(c.root)}-${c.quality}`));
    TRIADS_CACHE.set(id, set);
  }
  return set;
}

export function borrowedChordQuestion(tonic: SpelledNote, token: Borrowed, rng: Rng): QuizQuestion {
  const chord = degreeToChord(token, tonic, 'maior')!;
  const symbol = chordSymbol(chord.root, chord.quality);
  const contains = (k: Key) => triadsOf(k).has(`${toPitchClass(chord.root)}-${chord.quality}`);
  const parallel: Key = { tonic, mode: 'menor' };
  const relative: Key = { tonic: scaleNotes(tonic, 'maior')[5]!, mode: 'menor' };
  const home: Key = { tonic, mode: 'maior' };
  const taken = new Set([parallel, relative, home].map((k) => keyOption(k).value));
  // só entram tonalidades que NÃO têm o acorde: o tom que o empresta é um só
  const pool = ALL_KEYS.filter((k) => !contains(k) && !taken.has(keyOption(k).value));
  const wrong = [home, relative].filter((k) => !contains(k));
  const options = [parallel, ...wrong, ...shuffle(rng, pool).slice(0, 3 - wrong.length)];
  const minor = scaleNotes(tonic, 'menor');
  const major = scaleNotes(tonic, 'maior');
  const extra = minor.filter((n) => !major.some((m) => samePc(m, n)));
  return {
    id: `n7t-emprestado-${tonalName(tonic)}-${token}`,
    prompt: `Em ${notePt(tonic)} maior, o ${formatDegree(token)} (${symbol}) é um acorde emprestado. De qual tom ele vem?`,
    options: shuffle(rng, options).map(keyOption),
    answer: keyOption(parallel).value,
    explanation: `${notePt(tonic)} menor tem ${joinE(extra.map(notePt))}, que ${notePt(tonic)} maior não tem. Em ${notePt(tonic)} menor, o ${symbol} é o ${formatDegree(token).replace('♭', '')}; ${token.startsWith('b') ? `visto de ${notePt(tonic)} maior, vira ${formatDegree(token)}` : `em ${notePt(tonic)} maior, ele é emprestado`}.`,
  };
}

// ---------- Nível 7: ouvido ----------

/** Pares de tonalidades de até 4 acidentes, a meio tom ou 1 tom de distância. */
const MODULATIONS: { from: SpelledNote; to: SpelledNote; semitones: 1 | 2 }[] = ALL_KEYS.filter(
  (k) => k.mode === 'maior',
).flatMap((from) =>
  ([1, 2] as const).flatMap((semitones) => {
    const to = ALL_KEYS.find((k) => k.mode === 'maior' && toPitchClass(k.tonic) === pcOf(toPitchClass(from.tonic) + semitones));
    return to ? [{ from: from.tonic, to: to.tonic, semitones }] : [];
  }),
);

const cadence = (tonic: SpelledNote): Chord[] => ['IV', 'V', 'I'].map((t) => chordIn(t, tonic));

export function modulationQuestion(from: SpelledNote, semitones: 1 | 2): QuizQuestion {
  const target = (s: 1 | 2) => majorKey(toPitchClass(from) + s);
  // o 2º trecho é o 1º transposto: cada nota sobe exatamente `s` semitons
  const audioFor = (s: 1 | 2): QuizAudio => {
    const first = sequenceOf(cadence(from));
    if (first.mode !== 'chords') return first;
    return { ...first, chords: [...first.chords, ...first.chords.map((c) => c.map((m) => m + s))] };
  };
  const symbols = (tonic: SpelledNote) => cadence(tonic).map(symbolOf).join(', ');
  const to = target(semitones);
  return {
    id: `n7o-modula-${tonalName(from)}-${semitones}`,
    prompt: 'A música toca IV–V–I e depois repete em outro tom. O 2º trecho está meio tom ou 1 tom acima?',
    options: [
      { value: 'meio', label: 'Meio tom' },
      { value: 'um', label: '1 tom' },
    ],
    answer: semitones === 1 ? 'meio' : 'um',
    audio: audioFor(semitones),
    optionAudio: { meio: audioFor(1), um: audioFor(2) },
    explanation: `Primeiro IV–V–I em ${notePt(from)} maior: ${symbols(from)}. Depois em ${notePt(to)} maior, ${semitones === 1 ? 'meio tom' : '1 tom'} acima: ${symbols(to)}.`,
  };
}

// ---------- tipos de pergunta de cada critério ----------

export const LEVEL_567_MAKERS: Record<
  'n5-teoria' | 'n5-ouvido' | 'n6-teoria' | 'n6-ouvido' | 'n7-teoria' | 'n7-ouvido',
  ((rng: Rng) => QuizQuestion)[]
> = {
  'n5-teoria': [
    (rng) => tetradNotesQuestion(pick(rng, TETRAD_ROOTS), pick(rng, TETRADS), rng),
    (rng) => tetradDegreeQuestion(pick(rng, TETRAD_TONICS), randInt(rng, 1, 7) as Step, rng),
    (rng) => cagedQuestion(pick(rng, SHAPES), randInt(rng, 1, 9), rng),
  ],
  'n5-ouvido': [(rng) => earChordQuestion(EAR_TETRADS, pick(rng, EAR_TETRADS.items), randInt(rng, 48, 59))],
  'n6-teoria': [
    (rng) => harmonicChangeQuestion(pick(rng, HARMONIC_TONICS), rng),
    (rng) => phrygianSourceQuestion(pick(rng, PHRYGIAN_TONICS), rng),
    (rng) => andalusianQuestion(pick(rng, ANDALUSIAN_TONICS), rng),
    (rng) => phrygianDiffQuestion(pick(rng, NATURAL_NOTES), pick(rng, ['grau', 'nota'] as const), rng),
  ],
  'n6-ouvido': [
    (rng) => scaleEarQuestion(pick(rng, MINOR_KINDS), pick(rng, SCALE_EAR_TONICS), MINOR_KINDS),
    (rng) => earIntervalQuestion(EAR_SECONDS, pick(rng, EAR_SECONDS.items), randInt(rng, 45, 60)),
  ],
  'n7-teoria': [
    (rng) => {
      const mode = pick(rng, MODES);
      return characteristicQuestion(mode, pick(rng, CHARACTERISTIC_TONICS[mode]), rng);
    },
    (rng) => {
      const mode = pick(rng, MODES);
      return modeParentQuestion(mode, pick(rng, MODE_TONICS[mode]), rng);
    },
    (rng) => {
      const { tonic, step } = pick(rng, SECONDARY_COMBOS);
      return secondaryDominantQuestion(tonic, step, rng);
    },
    (rng) => borrowedChordQuestion(pick(rng, BORROWED_TONICS), pick(rng, ['bVI', 'iv', 'bVII'] as const), rng),
  ],
  'n7-ouvido': [
    (rng) => scaleEarQuestion(pick(rng, MODE_KINDS), pick(rng, SCALE_EAR_TONICS), MODE_KINDS),
    (rng) => {
      const m = pick(rng, MODULATIONS);
      return modulationQuestion(m.from, m.semitones);
    },
  ],
};
