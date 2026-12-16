import {
  chordSymbol,
  degreeToChord,
  diatonicChords,
  formatDegree,
  getInterval,
  getQuality,
  getScaleType,
  intervalNote,
  keyAccidentalCount,
  notePt,
  noteSymbol,
  parseNote,
  scaleNotes,
  spellPitchClass,
  toPitchClass,
  tonalName,
  type ChordQualityId,
  type IntervalId,
  type Letter,
  type SpelledNote,
  type Step,
} from '../theory';
import type { EarOptions } from '../lib/earTraining';
import { chordMidis, earChordQuestion, earIntervalQuestion } from './ear';
import { pick, randInt, shuffle } from './rng';
import { NATURALS, joinE, natural, numberOptions, pcOf, ptWithLetter, type Rng } from './shared';
import type { QuizAudio, QuizOption, QuizQuestion } from './types';

/** Um acorde por compasso nas sequências: 1,2 s cada. */
const CHORD_GAP_MS = 1200;

// ---------- auxiliares ----------

export const noteOption = (n: SpelledNote): QuizOption => ({ value: tonalName(n), label: ptWithLetter(n) });
export const symbolOption = (symbol: string): QuizOption => ({ value: symbol, label: symbol });

export interface Chord {
  root: SpelledNote;
  quality: ChordQualityId;
}

export const symbolOf = (c: Chord) => chordSymbol(c.root, c.quality);
export const chordIn = (token: string, tonic: SpelledNote): Chord => degreeToChord(token, tonic, 'maior')!;

/**
 * Alturas de um acorde da sequência: fundamental entre MIDI 41 e 52 e a 3ª uma oitava acima, como
 * num acorde aberto de violão (a 3ª logo acima de uma fundamental grave embola o som).
 */
function chordSound({ root, quality }: Chord): number[] {
  const low = 41 + pcOf(toPitchClass(root) - 41);
  const [bass, third, ...rest] = chordMidis(low, root, quality);
  return [bass!, ...rest, third! + 12];
}

export const sequenceOf = (chords: Chord[]): QuizAudio => ({
  chords: chords.map(chordSound),
  mode: 'chords',
  gapMs: CHORD_GAP_MS,
});

// ---------- Nível 3: teoria ----------

type AskedDegree = '♭3' | '4' | '5' | '♭7';
const ASKED_DEGREES: readonly AskedDegree[] = ['♭3', '4', '5', '♭7'];
const PENTATONIC_DEGREES = getScaleType('pentatonica-menor').degrees;

/** Intervalo de cada grau, o nome no enunciado e os intervalos que o iniciante confunde com ele. */
const DEGREES: Record<AskedDegree, { id: IntervalId; name: string; confused: IntervalId[] }> = {
  '♭3': { id: 'terca-menor', name: '♭3', confused: ['segunda-maior', 'terca-maior', 'quarta-justa', 'quinta-justa'] },
  '4': { id: 'quarta-justa', name: '4ª', confused: ['terca-menor', 'terca-maior', 'quinta-justa', 'setima-menor'] },
  '5': { id: 'quinta-justa', name: '5ª', confused: ['terca-maior', 'quarta-justa', 'sexta-maior', 'setima-menor'] },
  '♭7': { id: 'setima-menor', name: '♭7', confused: ['quarta-justa', 'quinta-justa', 'sexta-maior', 'setima-maior'] },
};

export function degreeNoteQuestion(root: Letter, degree: AskedDegree, rng: Rng): QuizQuestion {
  const tonic = natural(root);
  const { id, name, confused } = DEGREES[degree];
  const info = getInterval(id);
  const answer = intervalNote(tonic, id);
  const others = shuffle(rng, confused).slice(0, 3);
  return {
    id: `n3t-nota-${root}-${degree}`,
    prompt: `Qual é a ${name} de ${ptWithLetter(tonic)}?`,
    options: shuffle(rng, [answer, ...others.map((x) => intervalNote(tonic, x))]).map(noteOption),
    answer: tonalName(answer),
    explanation: `A ${name} é a ${info.name.toLowerCase()}: ${info.semitones} semitons acima de ${notePt(tonic)} fica ${notePt(answer)}.`,
  };
}

export function noteDegreeQuestion(root: Letter, degree: AskedDegree, rng: Rng): QuizQuestion {
  const tonic = natural(root);
  const notes = scaleNotes(tonic, 'pentatonica-menor');
  const position = PENTATONIC_DEGREES.indexOf(degree);
  const note = notes[position]!;
  const others = shuffle(
    rng,
    PENTATONIC_DEGREES.filter((d) => d !== degree),
  ).slice(0, 3);
  return {
    id: `n3t-grau-${root}-${degree}`,
    prompt: `Na pentatônica menor de ${ptWithLetter(tonic)}, que grau é o ${ptWithLetter(note)}?`,
    options: shuffle(rng, [degree, ...others]).map(symbolOption),
    answer: degree,
    explanation: `As notas são ${joinE(notes.map(notePt))}, e os graus são ${joinE(PENTATONIC_DEGREES)}. ${notePt(note)} é a ${position + 1}ª nota: grau ${degree}.`,
  };
}

export function bluesChordQuestion(root: Letter, degree: 'IV7' | 'V7', rng: Rng): QuizQuestion {
  const tonic = natural(root);
  const chord = chordIn(degree, tonic);
  // o vizinho fica fora do I, do IV e do V
  const neighbor: Chord = {
    root: intervalNote(tonic, pick(rng, ['segunda-maior', 'sexta-maior', 'setima-menor'] as const)),
    quality: '7',
  };
  const chords = [...['I7', 'IV7', 'V7'].map((t) => chordIn(t, tonic)), neighbor];
  const count = degree === 'IV7' ? 4 : 5;
  const letters = Array.from({ length: count }, (_, i) => NATURALS[(NATURALS.indexOf(root) + i) % 7]!);
  const semitones = degree === 'IV7' ? 5 : 7;
  const ending =
    chord.root.alt === 0
      ? `O ${degree} fica ${semitones} semitons acima de ${notePt(tonic)}: ${symbolOf(chord)}.`
      : `A letra é ${chord.root.letter}; para dar ${semitones} semitons, vira ${noteSymbol(chord.root)}. O ${degree} de ${notePt(tonic)} é ${symbolOf(chord)}.`;
  return {
    id: `n3t-blues-${root}-${degree}`,
    prompt: `Qual é o ${degree} de ${notePt(tonic)}?`,
    options: shuffle(rng, chords.map(symbolOf)).map(symbolOption),
    answer: symbolOf(chord),
    explanation: `Conte ${count} letras a partir de ${root}: ${letters.join(', ')}. ${ending}`,
  };
}

const SIZED_INTERVALS = ['terca-menor', 'terca-maior', 'quarta-justa', 'quinta-justa', 'setima-menor'] as const;

export function intervalSizeQuestion(id: (typeof SIZED_INTERVALS)[number], rng: Rng): QuizQuestion {
  const { name, semitones } = getInterval(id);
  return {
    id: `n3t-tamanho-${id}`,
    prompt: `Quantos semitons tem a ${name.toLowerCase()}?`,
    options: numberOptions(rng, semitones, 1, 11),
    answer: String(semitones),
    explanation: `${name}: ${semitones} semitons, ou ${semitones} casas na mesma corda. Por exemplo, de Lá a ${notePt(intervalNote(natural('A'), id))}.`,
  };
}

// ---------- Nível 3: ouvido ----------

const EAR_INTERVALS: EarOptions = {
  mode: 'intervalos',
  items: ['terca-menor', 'terca-maior', 'quarta-justa', 'quinta-justa'],
  sound: 'subindo',
};

const BARS = 5;
const ENTRY_BARS = [2, 3, 4, 5] as const;

export function ivEntryQuestion(root: Letter, bar: (typeof ENTRY_BARS)[number]): QuizQuestion {
  const one = chordIn('I7', natural(root));
  const four = chordIn('IV7', natural(root));
  const before = bar === 2 ? 'O compasso 1 é' : `Os compassos 1 ${bar === 3 ? 'e' : 'a'} ${bar - 1} são`;
  return {
    id: `n3o-iv-${root}-${bar}`,
    prompt: 'São 5 compassos, um acorde em cada. Em qual compasso entra o IV?',
    options: ENTRY_BARS.map((b) => ({ value: String(b), label: `Compasso ${b}` })),
    answer: String(bar),
    audio: sequenceOf(Array.from({ length: BARS }, (_, i) => (i + 1 < bar ? one : four))),
    explanation: `${before} ${symbolOf(one)}, o I. O ${symbolOf(four)}, que é o IV, entra no compasso ${bar}.`,
  };
}

// ---------- Nível 4: teoria ----------

const TONICS: readonly SpelledNote[] = ['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab'].map((s) => parseNote(s)!);
/** Armaduras só até 3 acidentes. */
const SIGNATURE_TONICS = TONICS.filter((t) => keyAccidentalCount(t, 'maior') <= 3);

/**
 * Fá escrito Mi♯ e Dó escrito Si♯; `null` para as outras notas. Em Si maior, todas as notas de fora
 * da escala são naturais: só esta grafia dá uma opção errada com sustenido.
 */
function whiteKeySharp(n: SpelledNote): SpelledNote | null {
  if (n.alt !== 0) return null;
  return n.letter === 'F' ? { letter: 'E', alt: 1 } : n.letter === 'C' ? { letter: 'B', alt: 1 } : null;
}

export function missingNoteQuestion(tonic: SpelledNote, step: Exclude<Step, 1>, rng: Rng): QuizQuestion {
  const scale = scaleNotes(tonic, 'maior');
  const answer = scale[step - 1]!;
  const answerPc = toPitchClass(answer);
  const inScale = new Set(scale.map(toPitchClass));
  /** Fora da escala, a grafia segue a armadura: sustenido só nos tons com sustenido. */
  const prefer = scale.some((n) => n.alt > 0) ? 'sharp' : 'flat';
  // As notas da escala já estão no enunciado: só as 5 de fora enganam, as mais próximas primeiro.
  // Com a letra da resposta (Fá no lugar de Fá♯) quando dá: é o erro clássico.
  const outside = shuffle(rng, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6])
    .sort((a, b) => Math.abs(a) - Math.abs(b))
    .map((d) => pcOf(answerPc + d))
    .filter((pc) => !inScale.has(pc))
    .map(
      (pc) =>
        (['sharp', 'flat'] as const).map((p) => spellPitchClass(pc, p)).find((n) => n.letter === answer.letter) ??
        spellPitchClass(pc, prefer),
    );
  // Ter ou não acidente não pode entregar a resposta: uma opção errada é como ela.
  const isAlike = (n: SpelledNote) => (n.alt !== 0) === (answer.alt !== 0);
  let others = outside.slice(0, 3);
  if (!others.some(isAlike)) {
    const far = outside.slice(2);
    const alike = far.find(isAlike) ?? (answer.alt > 0 ? far.map(whiteKeySharp).find((n) => n !== null) : null);
    // Só Dó maior fica sem: já tem as 7 notas naturais, e fora dela só há notas com acidente.
    if (alike) others = [...outside.slice(0, 2), alike];
  }
  const previous = scale[step - 2]!;
  const semitones = pcOf(answerPc - toPitchClass(previous));
  const shown = scale.map((n, i) => (i === step - 1 ? '__' : notePt(n)));
  return {
    id: `n4t-falta-${tonalName(tonic)}-${step}`,
    prompt: `Que nota falta na escala maior de ${notePt(tonic)}? ${shown.join(', ')}`,
    options: shuffle(rng, [answer, ...others]).map(noteOption),
    answer: tonalName(answer),
    explanation: `A escala maior segue tom, tom, semitom, tom, tom, tom, semitom. ${semitones === 2 ? '1 tom' : '1 semitom'} acima de ${notePt(previous)} fica ${notePt(answer)}.`,
  };
}

export function degreeChordQuestion(tonic: SpelledNote, step: Step, rng: Rng): QuizQuestion {
  const field = diatonicChords(tonic, 'maior', 'triades');
  const chord = field[step - 1]!;
  const degree = formatDegree(chord.token);
  const swapped: Chord = { root: chord.root, quality: chord.quality === 'menor' ? 'maior' : 'menor' };
  // O grau escrito já diz o tipo (V maior, vi menor, vii° diminuto): outra opção tem o mesmo tipo,
  // para não entregar a resposta. O campo só tem um diminuto, então o outro sai do ii, iii ou vi.
  const rest = shuffle(
    rng,
    field.filter((c) => c.step !== step),
  );
  const twin = rest.find((c) => c.quality === (chord.quality === 'dim' ? 'menor' : chord.quality))!;
  const others: Chord[] = [{ root: twin.root, quality: chord.quality }, rest.find((c) => c !== twin)!];
  return {
    id: `n4t-acorde-${tonalName(tonic)}-${step}`,
    prompt: `Qual acorde é o ${degree} em ${notePt(tonic)} maior?`,
    options: shuffle(rng, [chord, swapped, ...others].map(symbolOf)).map(symbolOption),
    answer: symbolOf(chord),
    explanation: `A ${step}ª nota de ${notePt(tonic)} maior é ${notePt(chord.root)}. No tom maior, o ${degree} é ${getQuality(chord.quality).namePt}: ${symbolOf(chord)}.`,
  };
}

/** Armadura com sinal: positivo são sustenidos, negativo são bemóis. */
function signatureLabel(signed: number): string {
  if (signed === 0) return 'Nenhum';
  const n = Math.abs(signed);
  const [one, many] = signed > 0 ? ['sustenido', 'sustenidos'] : ['bemol', 'bemóis'];
  return `${n} ${n === 1 ? one : many}`;
}

export function keySignatureQuestion(tonic: SpelledNote, rng: Rng): QuizQuestion {
  const altered = scaleNotes(tonic, 'maior').filter((n) => n.alt !== 0);
  const signed = altered.reduce((sum, n) => sum + n.alt, 0);
  // Primeiro a mesma conta com o outro sinal; depois as contas vizinhas.
  const others = shuffle(rng, [-4, -3, -2, -1, 0, 1, 2, 3, 4])
    .filter((x) => x !== signed)
    .sort((a, b) => Number(b === -signed) - Number(a === -signed) || Math.abs(a - signed) - Math.abs(b - signed))
    .slice(0, 3);
  const name = `${notePt(tonic)} maior`;
  return {
    id: `n4t-armadura-${tonalName(tonic)}`,
    prompt: `Quantos acidentes tem o tom de ${name}?`,
    options: shuffle(rng, [signed, ...others]).map((x) => ({ value: String(x), label: signatureLabel(x) })),
    answer: String(signed),
    explanation:
      signed === 0
        ? `${name} só tem notas naturais: nenhum sustenido e nenhum bemol.`
        : `${name} tem ${joinE(altered.map(notePt))}: ${signatureLabel(signed)}.`,
  };
}

export function relativeMinorQuestion(tonic: SpelledNote, rng: Rng): QuizQuestion {
  const [vi, ii, iii] = ['vi', 'ii', 'iii'].map((t) => chordIn(t, tonic)) as [Chord, Chord, Chord];
  const parallel: Chord = { root: tonic, quality: 'menor' };
  const name = `${notePt(tonic)} maior`;
  return {
    id: `n4t-relativa-${tonalName(tonic)}`,
    prompt: `Qual é a relativa menor de ${name}?`,
    options: shuffle(rng, [vi, ii, iii, parallel].map(symbolOf)).map(symbolOption),
    answer: symbolOf(vi),
    explanation: `A relativa menor começa na 6ª nota da escala: ${notePt(vi.root)}. ${name} e ${notePt(vi.root)} menor têm as mesmas notas.`,
  };
}

// ---------- Nível 4: ouvido ----------

const EAR_TRIADS: EarOptions = { mode: 'acordes', items: ['maior', 'menor', 'dim', 'aum'], sound: 'subindo' };

const PROGRESSIONS = ['I–V–vi–IV', 'I–IV–V–I'] as const;
type Progression = (typeof PROGRESSIONS)[number];

const progressionChords = (kind: Progression, tonic: SpelledNote) => kind.split('–').map((t) => chordIn(t, tonic));

export function progressionQuestion(tonic: SpelledNote, kind: Progression): QuizQuestion {
  const audioFor = (k: Progression) => sequenceOf(progressionChords(k, tonic));
  const symbols = progressionChords(kind, tonic).map(symbolOf).join('–');
  return {
    id: `n4o-prog-${tonalName(tonic)}-${kind}`,
    prompt: 'Que progressão é esta?',
    options: PROGRESSIONS.map(symbolOption),
    answer: kind,
    audio: audioFor(kind),
    optionAudio: Object.fromEntries(PROGRESSIONS.map((k) => [k, audioFor(k)])),
    explanation: `Em ${notePt(tonic)} maior: ${symbols}. ${
      kind === 'I–V–vi–IV'
        ? 'O 3º acorde é menor, o vi, e o ciclo termina no IV.'
        : 'Os acordes são todos maiores, e o último volta ao I.'
    }`,
  };
}

// ---------- tipos de pergunta de cada critério ----------

export const LEVEL_34_MAKERS: Record<
  'n3-teoria' | 'n3-ouvido' | 'n4-teoria' | 'n4-ouvido',
  ((rng: Rng) => QuizQuestion)[]
> = {
  'n3-teoria': [
    (rng) => degreeNoteQuestion(pick(rng, NATURALS), pick(rng, ASKED_DEGREES), rng),
    (rng) => noteDegreeQuestion(pick(rng, NATURALS), pick(rng, ASKED_DEGREES), rng),
    (rng) => bluesChordQuestion(pick(rng, NATURALS), pick(rng, ['IV7', 'V7'] as const), rng),
    (rng) => intervalSizeQuestion(pick(rng, SIZED_INTERVALS), rng),
  ],
  'n3-ouvido': [
    (rng) => earIntervalQuestion(EAR_INTERVALS, pick(rng, EAR_INTERVALS.items), randInt(rng, 45, 60)),
    (rng) => ivEntryQuestion(pick(rng, NATURALS), pick(rng, ENTRY_BARS)),
  ],
  'n4-teoria': [
    (rng) => missingNoteQuestion(pick(rng, TONICS), pick(rng, [2, 3, 4, 5, 6, 7] as const), rng),
    (rng) => degreeChordQuestion(pick(rng, TONICS), pick(rng, [2, 3, 4, 5, 6, 7] as const), rng),
    (rng) => keySignatureQuestion(pick(rng, SIGNATURE_TONICS), rng),
    (rng) => relativeMinorQuestion(pick(rng, TONICS), rng),
  ],
  'n4-ouvido': [
    // a partir do Lá grave: em posição fechada, uma fundamental mais grave embola o som
    (rng) => earChordQuestion(EAR_TRIADS, pick(rng, EAR_TRIADS.items), randInt(rng, 45, 52)),
    (rng) => progressionQuestion(pick(rng, TONICS), pick(rng, PROGRESSIONS)),
  ],
};
