import {
  INTERVALS,
  ROOTS,
  chordNamePt,
  chordNotes,
  getInterval,
  spelledInterval,
  notePt,
  spellPitchClass,
  toPitchClass,
  type ChordQualityId,
  type IntervalId,
  type PitchClass,
  type SpelledNote,
} from '../theory';
import { earItemIds, type EarMode, type EarOptions } from '../lib/earTraining';
import { pick, randInt } from './rng';
import { joinE, pcOf, semitonsWord } from './shared';
import type { QuizAudio, QuizQuestion } from './types';

const CHORD_LABELS: Record<string, string> = {
  maior: 'Maior',
  menor: 'Menor',
  dim: 'Diminuto',
  aum: 'Aumentado',
  '7': 'Com sétima (7)',
  '7m': 'Sétima maior (7M)',
  m7: 'Menor com sétima (m7)',
  m7b5: 'Meio-diminuto (m7♭5)',
};

export function earOptionLabel(mode: EarMode, id: string): string {
  if (mode === 'acordes') return CHORD_LABELS[id] ?? id;
  return INTERVALS.find((i) => i.id === id)?.name ?? id;
}

/** Grafia da nota de partida: a do botão de tom (Mi♭, Lá♭, Si♭, Dó♯, Fá♯). */
function rootSpelling(pc: PitchClass): SpelledNote {
  return ROOTS.find((r) => toPitchClass(r.note) === pc)?.note ?? spellPitchClass(pc, 'sharp');
}

/** Alturas do acorde: classes de altura de `chordNotes` empilhadas para cima da fundamental. */
export function chordMidis(rootMidi: number, root: SpelledNote, id: ChordQualityId): number[] {
  const out = [rootMidi];
  for (const n of chordNotes(root, id).slice(1)) {
    let m = out[out.length - 1]! + 1;
    while (pcOf(m) !== toPitchClass(n)) m++;
    out.push(m);
  }
  return out;
}

/**
 * Grafia da fundamental que evita 𝄫/𝄪 nas notas do acorde: tenta a do botão de tom, depois
 * sustenido e bemol. Se nenhuma evita, fica a do botão: Si aumentado é Si, Ré♯ e Fá𝄪, a grafia certa.
 */
function chordRoot(pc: PitchClass, id: ChordQualityId): SpelledNote {
  const candidates = [rootSpelling(pc), spellPitchClass(pc, 'sharp'), spellPitchClass(pc, 'flat')];
  return (
    candidates.find((r) => chordNotes(r, id).every((n) => Math.abs(n.alt) < 2)) ?? candidates[0]!
  );
}

/** Uma pergunta de intervalo: `item` é a resposta e `low`, a nota mais grave. */
export function earIntervalQuestion(o: EarOptions, item: string, low: number): QuizQuestion {
  const id = item as IntervalId;
  const info = getInterval(id);
  // a grafia da nota de partida sai da letra do intervalo: Lá♭ + 2m vira Sol♯ → Lá
  const { root: lowNote, target: highNote } = spelledInterval(rootSpelling(pcOf(low)), id);
  const high = low + info.semitones;
  const descending = o.sound === 'descendo';
  const anchor = descending ? high : low;
  const audioFor = (semis: number): QuizAudio => ({
    midis: descending ? [anchor, anchor - semis] : [anchor, anchor + semis],
    mode: o.sound === 'juntas' ? 'together' : 'sequence',
  });
  const [a, b] = descending ? [highNote, lowNote] : [lowNote, highNote];
  const tail = o.sound === 'juntas' ? `${notePt(a)} e ${notePt(b)}` : `de ${notePt(a)} a ${notePt(b)}`;
  return {
    id: `ear-i-${low}-${item}`,
    prompt: 'Que intervalo é este?',
    options: o.items.map((x) => ({ value: x, label: earOptionLabel('intervalos', x) })),
    answer: item,
    audio: audioFor(info.semitones),
    optionAudio: Object.fromEntries(o.items.map((x) => [x, audioFor(getInterval(x as IntervalId).semitones)])),
    explanation: `${info.name}: ${semitonsWord(info.semitones)}, ${tail}.`,
  };
}

/** Uma pergunta de acorde: `item` é a resposta, tocada a partir de `rootMidi`. */
export function earChordQuestion(o: EarOptions, item: string, rootMidi: number): QuizQuestion {
  const pc = pcOf(rootMidi);
  const audioFor = (id: string): QuizAudio => ({
    midis: chordMidis(rootMidi, chordRoot(pc, id as ChordQualityId), id as ChordQualityId),
    mode: 'together',
  });
  const root = chordRoot(pc, item as ChordQualityId);
  const names = chordNotes(root, item as ChordQualityId).map(notePt);
  return {
    id: `ear-c-${rootMidi}-${item}`,
    prompt: 'Que tipo de acorde é este?',
    options: o.items.map((x) => ({ value: x, label: earOptionLabel('acordes', x) })),
    answer: item,
    audio: audioFor(item),
    optionAudio: Object.fromEntries(o.items.map((x) => [x, audioFor(x)])),
    explanation: `${chordNamePt(root, item as ChordQualityId)}: ${joinE(names)}.`,
  };
}

/** Nota mais grave que o treino toca: a Mi solta da 6ª corda. */
const LOWEST_MIDI = 40;

/** Gera `count` perguntas sem repetição e sem a mesma resposta 4 vezes seguidas. */
export function buildEarQuiz(o: EarOptions, count: number, rng: () => number): QuizQuestion[] {
  const canonical = earItemIds(o.mode).filter((id) => o.items.includes(id));
  if (canonical.length < 2) throw new Error('O treino precisa de pelo menos 2 itens.');
  const opts: EarOptions = { ...o, items: canonical };
  const [min, max] = o.mode === 'intervalos' ? [45, 60] : [48, 59];
  const semitones = (id: string) => getInterval(id as IntervalId).semitones;
  // descendo, as opções partem da nota aguda: a mais larga não pode passar do limite grave
  const minHigh =
    o.mode === 'intervalos' && o.sound === 'descendo' ? LOWEST_MIDI + Math.max(...canonical.map(semitones)) : null;
  const seen = new Set<string>();
  const out: QuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    let made: QuizQuestion | undefined;
    for (let attempt = 0; attempt < 200 && !made; attempt++) {
      const item = pick(rng, canonical);
      const last3 = out.slice(-3);
      if (last3.length === 3 && last3.every((q) => q.answer === item)) continue;
      const lowest = minHigh === null ? min : Math.max(min, minHigh - semitones(item));
      const start = randInt(rng, lowest, max);
      const q = o.mode === 'intervalos' ? earIntervalQuestion(opts, item, start) : earChordQuestion(opts, item, start);
      if (!seen.has(q.id)) made = q;
    }
    if (!made) throw new Error('Sem perguntas novas suficientes.');
    seen.add(made.id);
    out.push(made);
  }
  return out;
}
