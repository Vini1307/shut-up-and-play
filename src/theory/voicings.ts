import { chordNotes, getQuality, type ChordQualityId } from './chords';
import { midiToNote, notePt, toPitchClass, type SpelledNote } from './notes';
import type { Tuning } from './tunings';

export type Finger = 0 | 1 | 2 | 3 | 4;

export interface Voicing {
  frets: (number | null)[]; // por corda, grave → agudo; null = abafada (X); 0 = solta
  fingers: (Finger | null)[]; // 0 = solta, null = abafada
  barre?: { fret: number; fromString: number; toString: number };
  baseFret: number; // primeira casa mostrada no diagrama de 4 casas
  degrees: (string | null)[]; // grau de cada corda: '1','3','5'…
}

export interface VoicingOptions {
  maxFret?: number;
  maxSpan?: number;
  limit?: number;
}

/**
 * Distribui os dedos numa digitação: um dedo por nota presa, em ordem crescente de
 * (casa, corda). Pestana (indicador na menor casa) só quando isso exigiria mais de
 * 4 dedos e a menor casa aparece em ≥ 2 cordas sem corda solta, abafada ou mais
 * baixa entre elas. Devolve null se nem assim couber em 4 dedos.
 * Exceção (`power`): power chord com todas as casas presas iguais e em cordas
 * vizinhas usa um dedo só (pestana do dedo 1).
 */
export function assignFingers(
  frets: (number | null)[],
  power = false,
): { fingers: (Finger | null)[]; barre?: NonNullable<Voicing['barre']> } | null {
  const fingers: (Finger | null)[] = frets.map((f) => (f === null ? null : f === 0 ? 0 : null));
  const pressed = frets
    .map((f, i) => ({ f, i }))
    .filter((p): p is { f: number; i: number } => p.f !== null && p.f > 0)
    .sort((a, b) => a.f - b.f || a.i - b.i);

  if (power && pressed.length >= 2 && pressed.every((p) => p.f === pressed[0]!.f)) {
    const from = pressed[0]!.i;
    const to = pressed[pressed.length - 1]!.i;
    if (to - from + 1 === pressed.length) {
      for (const p of pressed) fingers[p.i] = 1;
      return { fingers, barre: { fret: pressed[0]!.f, fromString: from, toString: to } };
    }
  }

  if (pressed.length <= 4) {
    pressed.forEach((p, k) => (fingers[p.i] = (k + 1) as Finger));
    return { fingers };
  }

  const min = pressed[0]!.f;
  const atMin = pressed.filter((p) => p.f === min);
  if (atMin.length < 2) return null;
  const from = atMin[0]!.i;
  const to = atMin[atMin.length - 1]!.i;
  for (let i = from; i <= to; i++) {
    const f = frets[i];
    if (f === null || f === undefined || f < min) return null;
  }
  const rest = pressed.filter((p) => p.f !== min);
  if (rest.length > 3) return null;
  for (const p of atMin) fingers[p.i] = 1;
  rest.forEach((p, k) => (fingers[p.i] = (k + 2) as Finger));
  return { fingers, barre: { fret: min, fromString: from, toString: to } };
}

interface Candidate {
  voicing: Voicing;
  score: number;
  start: number;
  sounding: number;
  bass: number; // índice da corda mais grave que soa
}

function compareFrets(a: (number | null)[], b: (number | null)[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? null;
    const y = b[i] ?? null;
    if (x === y) continue;
    if (x === null) return -1;
    if (y === null) return 1;
    return x - y;
  }
  return 0;
}

export function generateVoicings(
  root: SpelledNote,
  q: ChordQualityId,
  tuning: Tuning,
  opts: VoicingOptions = {},
): Voicing[] {
  const found = searchVoicings(root, q, tuning, opts);
  // Extensão com 4 notas obrigatórias em afinação aberta (ex.: Fm9 em Open D) pode não caber
  // em 4 casas: aí a busca aceita 5, com a abertura já penalizada na pontuação.
  if (found.length < 3 && opts.maxSpan === undefined && getQuality(q).group === 'extensao') {
    return searchVoicings(root, q, tuning, { ...opts, maxSpan: 5 });
  }
  return found;
}

function searchVoicings(
  root: SpelledNote,
  q: ChordQualityId,
  tuning: Tuning,
  opts: VoicingOptions,
): Voicing[] {
  const maxFret = opts.maxFret ?? 15;
  const maxSpan = opts.maxSpan ?? 4;
  const limit = opts.limit ?? 8;
  const quality = getQuality(q);
  const power = quality.group === 'power';

  // classe de altura → grau da fórmula (o primeiro vence se houver repetição)
  const degreeOf = new Map<number, string>();
  chordNotes(root, q).forEach((note, k) => {
    const pc = toPitchClass(note);
    if (!degreeOf.has(pc)) degreeOf.set(pc, quality.formula[k]!);
  });
  const rootPc = toPitchClass(root);
  const required = quality.formula.filter((d) => !quality.omittable.includes(d));
  const nStrings = tuning.strings.length;
  const pcAt = (s: number, f: number): number => (tuning.strings[s]! + f) % 12;

  // opções por corda: casas (0..maxFret) cuja nota pertence ao acorde
  const options: number[][] = tuning.strings.map((_, s) => {
    const out: number[] = [];
    for (let f = 0; f <= maxFret; f++) if (degreeOf.has(pcAt(s, f))) out.push(f);
    return out;
  });

  const found: Candidate[] = [];
  const frets: (number | null)[] = new Array<number | null>(nStrings).fill(null);

  // phase: 0 = abafadas iniciais, 1 = soando, 2 = abafadas finais
  const walk = (
    s: number,
    phase: 0 | 1 | 2,
    lo: number,
    hi: number,
    sounding: number,
    bass: number, // altura MIDI do baixo (primeira corda que soa)
  ): void => {
    if (s === nStrings) {
      evaluate(sounding);
      return;
    }
    // abafar esta corda
    if (phase !== 1 || sounding > 0) {
      frets[s] = null;
      walk(s + 1, phase === 0 ? 0 : 2, lo, hi, sounding, bass);
    }
    if (phase === 2) return;
    if (power && sounding >= 3) return;
    for (const f of options[s]!) {
      const pc = pcAt(s, f);
      const midi = tuning.strings[s]! + f;
      if (sounding === 0 && pc !== rootPc) continue; // baixo = raiz
      // nenhuma nota mais grave que o baixo (corda solta aguda pode soar abaixo de uma presa)
      if (sounding > 0 && midi < bass) continue;
      if (power && degreeOf.get(pc) !== '1' && degreeOf.get(pc) !== '5') continue;
      let nlo = lo;
      let nhi = hi;
      if (f > 0) {
        nlo = Math.min(lo, f);
        nhi = Math.max(hi, f);
        if (nhi - nlo > maxSpan - 1) continue;
      }
      frets[s] = f;
      walk(s + 1, 1, nlo, nhi, sounding + 1, sounding === 0 ? midi : bass);
    }
    frets[s] = null;
  };

  const evaluate = (sounding: number): void => {
    if (sounding < (power ? 2 : 3)) return;
    if (power && sounding > 3) return;
    const degrees = frets.map((f, s) => (f === null ? null : degreeOf.get(pcAt(s, f))!));
    for (const d of required) if (!degrees.includes(d)) return;
    const fa = assignFingers(frets, power);
    if (!fa) return;
    const pressed = frets.filter((f): f is number => f !== null && f > 0);
    const start = pressed.length ? Math.min(...pressed) : 0;
    const open = frets.filter((f) => f === 0).length;
    const nFingers = Math.max(0, ...fa.fingers.map((f) => f ?? 0));
    // Corda solta entre duas presas, com 4 dedos separados: a mão tem de arquear
    // por cima dela (ex.: F 1 0 3 2 1 x, B♭ x 1 0 3 3 1). Forma ruim para iniciante.
    const first = frets.findIndex((f) => f !== null && f > 0);
    const last = frets.findLastIndex((f) => f !== null && f > 0);
    const sandwiched = frets.some((f, s) => f === 0 && s > first && s < last);
    const arched = !fa.barre && nFingers === 4 && sandwiched;
    // Abertura além de 3 casas (ex.: C♯m x 4 2 1 2 0, A7 5 0 2 0 2 0): quase proibida.
    const bassString = frets.findIndex((f) => f !== null);
    const maxPressed = pressed.length ? Math.max(...pressed) : 0;
    const stretch = pressed.length ? Math.max(0, maxPressed - start - 2) : 0;
    // Corda solta só ajuda na posição aberta (todas as casas ≤ 3). Com a mão mais acima
    // ela vira salto (ex.: Bm x 2 0 4 0 2, C♯m x 4 6 6 5 0) e passa a custar.
    const openWeight = maxPressed <= 3 ? -1 : 2;
    // Pontuação (menor = melhor):
    //   2·start + dedos + 1 (pestana) + 3 (mão arqueada) + 6·(casas de abertura além de 3)
    //   + (−1 por corda solta na posição aberta | +2 por corda solta com casa ≥ 4)
    //   − cordas soando
    //   + só power chord: 2 por corda entre a mais grave e o baixo (riff mora nas graves)
    // Desempate: mais cordas soando, baixo em corda mais grave, menor start, frets lexicográfico.
    const score =
      start * 2 +
      nFingers +
      (fa.barre ? 1 : 0) +
      (arched ? 3 : 0) +
      stretch * 6 +
      openWeight * open -
      sounding +
      (power ? 2 * bassString : 0);
    const voicing: Voicing = {
      frets: [...frets],
      fingers: fa.fingers,
      baseFret: pressed.every((f) => f <= 4) ? 1 : start,
      degrees,
    };
    if (fa.barre) voicing.barre = fa.barre;
    found.push({ voicing, score, start, sounding, bass: bassString });
  };

  walk(0, 0, Infinity, -Infinity, 0, -Infinity);

  // a busca é por corda (sem janelas sobrepostas), mas deduplicamos por segurança
  const unique = new Map<string, Candidate>();
  for (const c of found) unique.set(JSON.stringify(c.voicing.frets), c);
  const sorted = [...unique.values()].sort(
    (a, b) =>
      a.score - b.score ||
      b.sounding - a.sounding ||
      a.bass - b.bass ||
      a.start - b.start ||
      compareFrets(a.voicing.frets, b.voicing.frets),
  );
  const top = sorted.slice(0, limit);
  if (quality.group === 'extensao' && limit > 2) {
    // Extensões: a lista sempre traz a melhor forma móvel (sem corda solta) com baixo na
    // 5ª e na 6ª cordas mais agudas; as que faltam tomam o lugar das últimas.
    const movableWithBass = (c: Candidate, bass: number): boolean =>
      c.bass === bass && !c.voicing.frets.includes(0);
    const kept = new Set<Candidate>();
    for (const bass of [nStrings - 5, nStrings - 6]) {
      if (bass < 0) continue;
      const inTop = top.find((c) => movableWithBass(c, bass));
      const best = inTop ?? sorted.find((c) => movableWithBass(c, bass));
      if (best) kept.add(best);
    }
    const missing = [...kept].filter((c) => !top.includes(c));
    if (missing.length) {
      const room = top.filter((c) => !kept.has(c)).slice(0, limit - kept.size);
      const merged = new Set([...room, ...kept]);
      return sorted.filter((c) => merged.has(c)).map((c) => c.voicing);
    }
  }
  return top.map((c) => c.voicing);
}

const FINGER_NAMES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Indicador',
  2: 'Médio',
  3: 'Anelar',
  4: 'Mindinho',
};

/** Frases em português, uma por dedo (ou pestana), depois soltas e abafadas. */
export function fingerInstructions(v: Voicing, tuning: Tuning): string[] {
  const n = tuning.strings.length;
  const label = (s: number): string =>
    `${notePt(midiToNote(tuning.strings[s]!, tuning.spelling).note)} (${n - s}ª)`;
  const lines: string[] = [];
  for (const finger of [1, 2, 3, 4] as const) {
    if (finger === 1 && v.barre) {
      const b = v.barre;
      lines.push(
        `Pestana com o indicador na casa ${b.fret}, da corda ${label(b.fromString)} à corda ${label(b.toString)}`,
      );
      continue;
    }
    const s = v.fingers.indexOf(finger);
    if (s >= 0) lines.push(`${FINGER_NAMES[finger]} na casa ${v.frets[s]} da corda ${label(s)}`);
  }
  const open = v.frets.flatMap((f, s) => (f === 0 ? [label(s)] : []));
  if (open.length) lines.push(`Cordas soltas: ${open.join(', ')}`);
  const muted = v.frets.flatMap((f, s) => (f === null ? [label(s)] : []));
  if (muted.length) lines.push(`Não toque: ${muted.join(', ')}`);
  return lines;
}
