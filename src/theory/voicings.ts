import { CHORD_QUALITIES, chordNotes, type ChordQualityId } from './chords';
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
 * Distribui os dedos numa digitação. Pestana com o indicador quando a menor casa
 * presa aparece em ≥ 2 cordas e nada entre elas está solto, abafado ou abaixo dela.
 * Devolve null se precisar de mais de 4 dedos.
 */
export function assignFingers(
  frets: (number | null)[],
): { fingers: (Finger | null)[]; barre?: NonNullable<Voicing['barre']> } | null {
  const fingers: (Finger | null)[] = frets.map((f) => (f === null ? null : f === 0 ? 0 : null));
  const pressed = frets
    .map((f, i) => ({ f, i }))
    .filter((p): p is { f: number; i: number } => p.f !== null && p.f > 0)
    .sort((a, b) => a.f - b.f || a.i - b.i);
  if (pressed.length === 0) return { fingers };

  let barre: NonNullable<Voicing['barre']> | undefined;
  const min = pressed[0]!.f;
  const atMin = pressed.filter((p) => p.f === min);
  if (atMin.length >= 2) {
    const from = atMin[0]!.i;
    const to = atMin[atMin.length - 1]!.i;
    let ok = true;
    for (let i = from; i <= to; i++) {
      const f = frets[i];
      if (f === null || f === undefined || f < min) ok = false;
    }
    if (ok) barre = { fret: min, fromString: from, toString: to };
  }

  let next = 1;
  if (barre) {
    for (const p of atMin) fingers[p.i] = 1;
    next = 2;
  }
  for (const p of pressed) {
    if (barre && p.f === min) continue;
    if (next > 4) return null;
    fingers[p.i] = next as Finger;
    next++;
  }
  return barre ? { fingers, barre } : { fingers };
}

interface Candidate {
  voicing: Voicing;
  score: number;
  start: number;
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
  const maxFret = opts.maxFret ?? 15;
  const maxSpan = opts.maxSpan ?? 4;
  const limit = opts.limit ?? 8;
  const quality = CHORD_QUALITIES.find((c) => c.id === q);
  if (!quality) throw new Error(`Tipo de acorde desconhecido: ${q}`);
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
  const walk = (s: number, phase: 0 | 1 | 2, lo: number, hi: number, sounding: number): void => {
    if (s === nStrings) {
      evaluate(sounding);
      return;
    }
    // abafar esta corda
    if (phase !== 1 || sounding > 0) {
      frets[s] = null;
      walk(s + 1, phase === 0 ? 0 : 2, lo, hi, sounding);
    }
    if (phase === 2) return;
    if (power && sounding >= 3) return;
    for (const f of options[s]!) {
      const pc = pcAt(s, f);
      if (sounding === 0 && pc !== rootPc) continue; // baixo = raiz
      if (power && degreeOf.get(pc) !== '1' && degreeOf.get(pc) !== '5') continue;
      let nlo = lo;
      let nhi = hi;
      if (f > 0) {
        nlo = Math.min(lo, f);
        nhi = Math.max(hi, f);
        if (nhi - nlo > maxSpan - 1) continue;
      }
      frets[s] = f;
      walk(s + 1, 1, nlo, nhi, sounding + 1);
    }
    frets[s] = null;
  };

  const evaluate = (sounding: number): void => {
    if (sounding < (power ? 2 : 3)) return;
    if (power && sounding > 3) return;
    const degrees = frets.map((f, s) => (f === null ? null : degreeOf.get(pcAt(s, f))!));
    for (const d of required) if (!degrees.includes(d)) return;
    const fa = assignFingers(frets);
    if (!fa) return;
    const pressed = frets.filter((f): f is number => f !== null && f > 0);
    const start = pressed.length ? Math.min(...pressed) : 0;
    const open = frets.filter((f) => f === 0).length;
    const nFingers = Math.max(0, ...fa.fingers.map((f) => f ?? 0));
    const score = start * 2 + nFingers + (fa.barre ? 1 : 0) - open - sounding;
    const voicing: Voicing = {
      frets: [...frets],
      fingers: fa.fingers,
      baseFret: pressed.every((f) => f <= 4) ? 1 : start,
      degrees,
    };
    if (fa.barre) voicing.barre = fa.barre;
    found.push({ voicing, score, start });
  };

  walk(0, 0, Infinity, -Infinity, 0);

  // a busca é por corda (sem janelas sobrepostas), mas deduplicamos por segurança
  const unique = new Map<string, Candidate>();
  for (const c of found) unique.set(JSON.stringify(c.voicing.frets), c);
  return [...unique.values()]
    .sort((a, b) => a.score - b.score || a.start - b.start || compareFrets(a.voicing.frets, b.voicing.frets))
    .slice(0, limit)
    .map((c) => c.voicing);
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
