import {
  noteSymbol,
  notePt,
  spellPitchClass,
  toPitchClass,
  tonalName,
  type Letter,
  type PitchClass,
  type SpelledNote,
} from '../theory/notes';
import { getTuning } from '../theory/tunings';
import { pick, randInt, shuffle } from './rng';
import type { QuizOption, QuizQuestion } from './types';

export const QUIZ_IDS = [
  'n0-teoria',
  'n0-ouvido',
  'n1-teoria',
  'n1-ouvido',
  'n2-teoria',
  'n2-ouvido',
] as const;
export type QuizId = (typeof QUIZ_IDS)[number];

type Rng = () => number;
type StringNumber = 1 | 2 | 3 | 4 | 5 | 6;

const NATURALS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STANDARD = getTuning('padrao')!.strings; // índice 0 = corda 6
const FRET_TIME_LIMIT_MS = 5000;

// ---------- auxiliares ----------

const pcOf = (n: number): PitchClass => ((((n % 12) + 12) % 12) as PitchClass);
const natural = (letter: Letter): SpelledNote => ({ letter, alt: 0 });
const sharp = (pc: number) => spellPitchClass(pcOf(pc), 'sharp');
const flat = (pc: number) => spellPitchClass(pcOf(pc), 'flat');
/** "Mi (E)" */
const ptWithLetter = (n: SpelledNote) => `${notePt(n)} (${noteSymbol(n)})`;
const openMidi = (s: StringNumber) => STANDARD[6 - s]!;
const semitonsWord = (n: number) => (n === 1 ? '1 semitom' : `${n} semitons`);

/** Rótulo de casa no braço: tecla preta aparece com as duas grafias ("F♯/G♭"). */
function fretLabel(pc: number): string {
  const s = sharp(pc);
  return s.alt === 0 ? noteSymbol(s) : `${noteSymbol(s)}/${noteSymbol(flat(pc))}`;
}

/** Opção de nota com grafia única em sustenido (5ª, tom acima). */
function sharpLabel(pc: number): string {
  return noteSymbol(sharp(pc));
}

/** Resposta + 3 notas vizinhas (±1 e ±2 semitons), embaralhadas. */
function noteOptions(rng: Rng, answerPc: number, label: (pc: number) => string): QuizOption[] {
  const near = shuffle(rng, [-2, -1, 1, 2]).slice(0, 3);
  const pcs = [answerPc, ...near.map((d) => answerPc + d)];
  return shuffle(
    rng,
    pcs.map((pc) => ({ value: tonalName(sharp(pc)), label: label(pc) })),
  );
}

/** Resposta + 3 números vizinhos dentro de [min, max], os mais próximos primeiro. */
function numberOptions(rng: Rng, answer: number, min: number, max: number): QuizOption[] {
  const others: number[] = [];
  for (let n = min; n <= max; n++) if (n !== answer) others.push(n);
  const near = shuffle(rng, others)
    .sort((a, b) => Math.abs(a - answer) - Math.abs(b - answer))
    .slice(0, 3);
  return shuffle(rng, [answer, ...near]).map((n) => ({ value: String(n), label: String(n) }));
}

// ---------- Nível 0 ----------

export function openStringQuestion(s: StringNumber, rng: Rng): QuizQuestion {
  const note = sharp(openMidi(s));
  const others = shuffle(
    rng,
    NATURALS.filter((l) => l !== note.letter),
  ).slice(0, 3);
  return {
    id: `n0t-solta-${s}`,
    prompt: `Qual é a nota da corda ${s} solta?`,
    options: shuffle(rng, [note.letter, ...others]).map((l) => ({ value: l, label: l })),
    answer: note.letter,
    explanation: `Afinação padrão, da corda 6 à 1: E A D G B E. A corda ${s} é ${ptWithLetter(note)}.`,
  };
}

export function tabQuestion(s: StringNumber, fret: number, rng: Rng): QuizQuestion {
  const value = (cs: number, f: number) => `c${cs}f${f}`;
  const label = (cs: number, f: number) => `Corda ${cs}, casa ${f}`;
  // A tab lida de cabeça para baixo é o erro mais comum: a corda espelhada sempre entra.
  const mirrored: [number, number] = [7 - s, fret];
  const rest = shuffle(
    rng,
    [
      [s - 1, fret],
      [s + 1, fret],
      [s, fret - 1],
      [s, fret + 1],
      [s, fret + 2],
      [s, fret - 2],
    ] as [number, number][],
  ).filter(
    ([cs, f]) => cs >= 1 && cs <= 6 && f >= 0 && f <= 12 && !(cs === mirrored[0] && f === fret),
  );
  const pairs: [number, number][] = [[s, fret], mirrored, ...rest.slice(0, 2)];
  return {
    id: `n0t-tab-${s}-${fret}`,
    prompt: 'Que corda e que casa a tab pede?',
    options: shuffle(rng, pairs).map(([cs, f]) => ({ value: value(cs, f), label: label(cs, f) })),
    answer: value(s, fret),
    tab: { string: s, fret },
    explanation: `A linha de cima é a corda 1 (Mi agudo) e a de baixo é a corda 6. O ${fret} está na linha da corda ${s}: corda ${s}, casa ${fret}.`,
  };
}

function pitchDirectionQuestion(rng: Rng): QuizQuestion {
  const first = randInt(rng, 45, 72);
  const dist = randInt(rng, 2, 12);
  let dir = rng() < 0.5 ? 1 : -1;
  const inRange = (m: number) => m >= 45 && m <= 72;
  if (!inRange(first + dir * dist)) dir = -dir;
  const second = first + dir * dist;
  const up = second > first;
  return {
    id: `n0o-${first}-${second}`,
    prompt: 'A 2ª nota é mais aguda ou mais grave?',
    options: [
      { value: 'aguda', label: 'Mais aguda' },
      { value: 'grave', label: 'Mais grave' },
    ],
    answer: up ? 'aguda' : 'grave',
    audio: { midis: [first, second], mode: 'sequence' },
    explanation: `A 2ª nota está ${semitonsWord(dist)} ${up ? 'acima' : 'abaixo'} da 1ª: ${up ? 'mais aguda' : 'mais grave'}.`,
  };
}

// ---------- Nível 1 ----------

export function semitonesQuestion(from: Letter, to: Letter, rng: Rng): QuizQuestion {
  const a = toPitchClass(natural(from));
  const d = pcOf(toPitchClass(natural(to)) - a);
  const steps = Array.from({ length: d + 1 }, (_, i) => notePt(sharp(a + i)));
  return {
    id: `n1t-st-${from}-${to}`,
    prompt: `Quantos semitons de ${ptWithLetter(natural(from))} a ${ptWithLetter(natural(to))}?`,
    options: numberOptions(rng, d, 1, 11),
    answer: String(d),
    explanation: `Contando casa a casa: ${steps.join(', ')} = ${semitonsWord(d)}.`,
  };
}

export function stepAboveQuestion(root: Letter, semis: 1 | 2, rng: Rng): QuizQuestion {
  const r = toPitchClass(natural(root));
  const answerPc = r + semis;
  const steps = Array.from({ length: semis + 1 }, (_, i) => notePt(sharp(r + i)));
  const amount = semis === 2 ? '1 tom' : 'meio tom';
  return {
    id: `n1t-step-${root}-${semis}`,
    prompt: `Qual nota fica ${amount} acima de ${ptWithLetter(natural(root))}?`,
    options: noteOptions(rng, answerPc, sharpLabel),
    answer: tonalName(sharp(answerPc)),
    explanation: `${semis === 2 ? '1 tom = 2 semitons' : 'Meio tom = 1 semitom'}: ${steps.join(', ')}.`,
  };
}

function triadQuestion(rng: Rng): QuizQuestion {
  const root = randInt(rng, 48, 59);
  const major = rng() < 0.5;
  const third = major ? 4 : 3;
  return {
    id: `n1o-${root}-${major ? 'maior' : 'menor'}`,
    prompt: 'Maior ou menor?',
    options: [
      { value: 'maior', label: 'Maior' },
      { value: 'menor', label: 'Menor' },
    ],
    answer: major ? 'maior' : 'menor',
    audio: { midis: [root, root + third, root + 7], mode: 'together' },
    explanation: major
      ? 'Maior: 4 semitons da fundamental até a 3ª, depois 3 até a 5ª.'
      : 'Menor: 3 semitons da fundamental até a 3ª, depois 4 até a 5ª.',
  };
}

// ---------- Nível 2 ----------

export function fretNoteQuestion(s: 5 | 6, fret: number, rng: Rng): QuizQuestion {
  const open = openMidi(s);
  const answerPc = open + fret;
  let explanation: string;
  if (fret === 0) {
    explanation = `Corda ${s} solta: ${notePt(sharp(open))}.`;
  } else if (fret === 12) {
    explanation = `A casa 12 repete a corda solta uma oitava acima: ${notePt(sharp(open))}.`;
  } else if (fret <= 6) {
    const names = Array.from({ length: fret + 1 }, (_, i) => notePt(sharp(open + i)));
    explanation = `Da casa 0 à ${fret} na corda ${s}: ${names.join(', ')}.`;
  } else {
    // Mais perto da casa 12: desce a partir dela, com bemóis.
    const names = Array.from({ length: 12 - fret + 1 }, (_, i) => notePt(flat(open + 12 - i)));
    explanation = `Da casa 12 à ${fret} na corda ${s}: ${names.join(', ')}.`;
  }
  return {
    id: `n2t-casa-${s}-${fret}`,
    prompt: `Que nota está na corda ${s}, casa ${fret}?`,
    options: noteOptions(rng, answerPc, fretLabel),
    answer: tonalName(sharp(answerPc)),
    timeLimitMs: FRET_TIME_LIMIT_MS,
    explanation,
  };
}

export function fifthQuestion(root: Letter, rng: Rng): QuizQuestion {
  const r = toPitchClass(natural(root));
  const answer = sharp(r + 7);
  const start = NATURALS.indexOf(root);
  const letters = Array.from({ length: 5 }, (_, i) => NATURALS[(start + i) % 7]!);
  return {
    id: `n2t-quinta-${root}`,
    prompt: `Qual é a 5ª de ${ptWithLetter(natural(root))}?`,
    options: noteOptions(rng, r + 7, sharpLabel),
    answer: tonalName(answer),
    explanation: `Conte 5 letras a partir de ${root}: ${letters.join(', ')}. A 5ª justa fica 7 semitons acima: ${noteSymbol(answer)}.`,
  };
}

const INTERVAL_NAMES = { 0: 'unissono', 7: 'quinta', 12: 'oitava' } as const;

function intervalQuestion(rng: Rng): QuizQuestion {
  const base = randInt(rng, 45, 60);
  const iv = pick(rng, [0, 7, 12] as const);
  const explanations = {
    0: 'As duas notas são iguais: uníssono.',
    7: '7 semitons entre as notas: quinta.',
    12: '12 semitons: a mesma nota, uma oitava acima.',
  } as const;
  return {
    id: `n2o-${base}-${iv}`,
    prompt: 'Uníssono, quinta ou oitava?',
    options: [
      { value: 'unissono', label: 'Uníssono' },
      { value: 'quinta', label: 'Quinta' },
      { value: 'oitava', label: 'Oitava' },
    ],
    answer: INTERVAL_NAMES[iv],
    audio: { midis: [base, base + iv], mode: 'sequence' },
    explanation: explanations[iv],
  };
}

// ---------- montagem da rodada ----------

const randomString = (rng: Rng) => randInt(rng, 1, 6) as StringNumber;
function twoNaturals(rng: Rng): [Letter, Letter] {
  const [a, b] = shuffle(rng, NATURALS);
  return [a!, b!];
}

const MAKERS: Record<QuizId, ((rng: Rng) => QuizQuestion)[]> = {
  'n0-teoria': [
    (rng) => openStringQuestion(randomString(rng), rng),
    (rng) => tabQuestion(randomString(rng), randInt(rng, 0, 12), rng),
  ],
  'n0-ouvido': [pitchDirectionQuestion],
  'n1-teoria': [
    (rng) => semitonesQuestion(...twoNaturals(rng), rng),
    (rng) => stepAboveQuestion(pick(rng, NATURALS), pick(rng, [1, 2] as const), rng),
  ],
  'n1-ouvido': [triadQuestion],
  'n2-teoria': [
    (rng) => fretNoteQuestion(pick(rng, [5, 6] as const), randInt(rng, 0, 12), rng),
    (rng) => fifthQuestion(pick(rng, NATURALS), rng),
  ],
  'n2-ouvido': [intervalQuestion],
};

const isQuizId = (id: string): id is QuizId => (QUIZ_IDS as readonly string[]).includes(id);

/** Gera `count` perguntas sem repetição, alternando os tipos do critério. */
export function buildQuiz(criterionId: string, count: number, rng: Rng): QuizQuestion[] {
  if (!isQuizId(criterionId)) throw new Error(`Quiz desconhecido: ${criterionId}`);
  const makers = MAKERS[criterionId];
  const offset = randInt(rng, 0, makers.length - 1);
  const seen = new Set<string>();
  const out: QuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    let made: QuizQuestion | undefined;
    // Tenta o tipo da vez; se o repertório dele acabou, passa ao próximo.
    for (let k = 0; k < makers.length && !made; k++) {
      const make = makers[(offset + i + k) % makers.length]!;
      for (let attempt = 0; attempt < 50; attempt++) {
        const q = make(rng);
        if (!seen.has(q.id)) {
          made = q;
          break;
        }
      }
    }
    if (!made) throw new Error(`Sem perguntas novas suficientes para ${criterionId}`);
    seen.add(made.id);
    out.push(made);
  }
  return out;
}
