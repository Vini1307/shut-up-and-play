import { midiToNote, noteSymbol, notePt, type Midi, type Tuning } from '../theory';
import { nextNote, type TabColumn, type TabEffect, type TabNote } from './parse';

export interface TabLayout {
  labels: string[];
  rows: string[][];
  /**
   * Rótulo que COMEÇA em cada coluna ('' = nenhum): 'P.M.', 'P.H.', 'trem.', '↓' ou '↑'.
   * Um rótulo pode ultrapassar a largura da coluna e invadir as seguintes da mesma linha;
   * ele não alarga a coluna. No pm, ph e tp, só a primeira coluna de cada trecho tem rótulo.
   */
  annotations: { pm: string[]; ph: string[]; tp: string[]; pick: string[] };
  /** pmRun[c] = a coluna c está coberta por um trecho de palm mute (inclui a primeira). */
  pmRun: boolean[];
  /** phRun[c] = a coluna c está coberta por um trecho de pinch harmonic (inclui a primeira). */
  phRun: boolean[];
  /** tpRun[c] = a coluna c está coberta por um trecho de tremolo picking (inclui a primeira). */
  tpRun: boolean[];
  /** Largura de cada coluna: só as células das cordas, mais 1 traço de folga. */
  widths: number[];
}

const has = (effects: readonly TabEffect[], kind: TabEffect['kind']) =>
  effects.some((e) => e.kind === kind);

function cellText(cols: readonly TabColumn[], i: number, note: TabNote, effects: readonly TabEffect[]): string {
  let s = String(note.fret);
  const legato = has(effects, 'h');
  const slide = has(effects, 'sl');
  if (legato || slide) {
    const next = nextNote(cols, i, note.string);
    const up = typeof note.fret === 'number' && typeof next?.fret === 'number' && next.fret > note.fret;
    s += legato ? (up ? 'h' : 'p') : up ? '/' : '\\';
  }
  const bend = effects.find((e) => e.kind === 'b');
  if (bend && bend.kind === 'b' && typeof note.fret === 'number') s += `b${note.fret + bend.semitones}`;
  if (has(effects, 'v')) s += '~';
  return s;
}

function stringLabels(tuning: Tuning): string[] {
  const labels = [...tuning.strings]
    .reverse()
    .map((m) => noteSymbol(midiToNote(m, tuning.spelling).note));
  if (labels.length > 1 && labels[0] === labels[labels.length - 1]) {
    labels[0] = labels[0]!.toLowerCase();
  }
  const w = Math.max(...labels.map((l) => l.length));
  return labels.map((l) => l.padEnd(w, ' '));
}

export function layoutTab(cols: TabColumn[], tuning: Tuning): TabLayout {
  const n = tuning.strings.length;
  const rows: string[][] = Array.from({ length: n }, () => cols.map(() => ''));
  const ann = {
    pm: cols.map(() => ''),
    ph: cols.map(() => ''),
    tp: cols.map(() => ''),
    pick: cols.map(() => ''),
  };
  cols.forEach((col, c) => {
    if (col.kind === 'bar') {
      for (const row of rows) row[c] = '|';
      return;
    }
    if (col.kind !== 'beat') return;
    for (const note of col.notes) {
      rows[note.string - 1]![c] = cellText(cols, c, note, col.effects);
    }
    // Colunas seguidas com o mesmo efeito formam um trecho: rótulo só na primeira.
    // Barra ou pausa quebram o trecho (a coluna anterior não é `beat`).
    const prev = cols[c - 1];
    for (const [kind, label] of [['pm', 'P.M.'], ['ph', 'P.H.'], ['tp', 'trem.']] as const) {
      if (!has(col.effects, kind)) continue;
      const continues = prev?.kind === 'beat' && has(prev.effects, kind);
      if (!continues) ann[kind][c] = label;
    }
    if (has(col.effects, 'sd')) ann.pick[c] = '↓';
    else if (has(col.effects, 'su')) ann.pick[c] = '↑';
  });

  const widths = cols.map((col, c) => {
    if (col.kind === 'bar') return c === cols.length - 1 ? 1 : 2;
    let w = 1;
    for (const row of rows) w = Math.max(w, row[c]!.length);
    // P.H. numa nota só: a coluna cabe o rótulo, para ele não invadir a nota seguinte
    const ph = ann.ph[c]!;
    const next = cols[c + 1];
    const single = ph !== '' && !(next?.kind === 'beat' && has(next.effects, 'ph'));
    return single ? Math.max(w + 1, [...ph].length + 1) : w + 1;
  });

  const run = (kind: 'pm' | 'ph' | 'tp') => cols.map((col) => col.kind === 'beat' && has(col.effects, kind));

  return {
    labels: stringLabels(tuning),
    rows,
    annotations: ann,
    pmRun: run('pm'),
    phRun: run('ph'),
    tpRun: run('tp'),
    widths,
  };
}

/** Início (em caracteres, depois de `e|-`) de cada coluna. */
export function columnOffsets(widths: readonly number[]): number[] {
  const offsets: number[] = [];
  let total = 0;
  widths.forEach((w) => {
    offsets.push(total);
    total += w;
  });
  return offsets;
}

export type AnnotationKind = 'pick' | 'pm' | 'ph' | 'tp';

/**
 * As linhas de anotação que têm conteúdo, de cima para baixo (↓/↑, P.M., P.H., trem.), cada uma
 * com o texto alinhado às colunas (sem o recuo de `e|-` e sem espaços no fim). Um rótulo pode
 * passar da largura da coluna; um rótulo que encostaria no anterior anda um espaço para a direita.
 */
export function annotationRows(layout: TabLayout): { kind: AnnotationKind; text: string }[] {
  const { annotations, widths } = layout;
  const offsets = columnOffsets(widths);
  const out: { kind: AnnotationKind; text: string }[] = [];
  const annRow = (kind: AnnotationKind, cells: string[], runs?: readonly boolean[]) => {
    if (!cells.some((t) => t !== '')) return;
    const chars: string[] = [];
    const put = (at: number, text: string) => {
      while (chars.length < at) chars.push(' ');
      [...text].forEach((ch, k) => {
        chars[at + k] = ch;
      });
    };
    let prevEnd = -2; // posição logo após o último rótulo
    cells.forEach((t, c) => {
      if (t === '') return;
      const start = Math.max(offsets[c]!, prevEnd + 1);
      put(start, t);
      let end = start + [...t].length;
      if (runs) {
        let last = c;
        while (runs[last + 1]) last++;
        // traços só num trecho de mais de uma coluna: numa nota só, o rótulo basta
        const runEnd = last > c ? offsets[last]! + widths[last]! : end;
        while (end < runEnd) chars[end++] = '-';
      }
      prevEnd = end;
    });
    out.push({ kind, text: chars.join('').trimEnd() });
  };
  annRow('pick', annotations.pick);
  annRow('pm', annotations.pm, layout.pmRun);
  annRow('ph', annotations.ph, layout.phRun);
  annRow('tp', annotations.tp, layout.tpRun);
  return out;
}

export function tabToText(layout: TabLayout): string {
  const { labels, rows, widths } = layout;
  const lw = labels[0]?.length ?? 0;
  const isBar = (c: number) => rows[0]?.[c] === '|';
  const prefix = ' '.repeat(lw + 2);
  const lines: string[] = annotationRows(layout).map((r) => prefix + r.text);

  labels.forEach((label, i) => {
    let s = `${label}|-`;
    rows[i]!.forEach((cell, c) => {
      s += cell.padEnd(widths[c]!, '-');
    });
    // Se a tab não termina em barra, fecha a linha.
    if (!isBar(widths.length - 1)) s += '|';
    lines.push(s);
  });
  return lines.join('\n');
}

export interface TabStepNote {
  midi: number;
  /** Corda (1 = a mais aguda): uma nota nova na mesma corda corta a anterior. */
  string: number;
  /** `x`: nota abafada, só o ataque. */
  muted: boolean;
}

export interface TabStep {
  midis: number[];
  notes: TabStepNote[];
  short: boolean;
  bendTo?: number;
  tremolo: boolean;
  column: number;
}

function noteMidi(tuning: Tuning, note: TabNote): Midi {
  const base = tuning.strings[tuning.strings.length - note.string]!;
  return base + (note.fret === 'x' ? 0 : note.fret);
}

export function tabSteps(cols: TabColumn[], tuning: Tuning): TabStep[] {
  const steps: TabStep[] = [];
  cols.forEach((col, column) => {
    if (col.kind === 'bar') return;
    if (col.kind === 'rest') {
      steps.push({ midis: [], notes: [], short: false, tremolo: false, column });
      return;
    }
    const midis = col.notes.map((n) => noteMidi(tuning, n));
    const bend = col.effects.find((e) => e.kind === 'b');
    const step: TabStep = {
      midis,
      notes: col.notes.map((n, k) => ({ midi: midis[k]!, string: n.string, muted: n.fret === 'x' })),
      short: col.notes.some((n) => n.fret === 'x') || has(col.effects, 'pm'),
      tremolo: has(col.effects, 'tp'),
      column,
    };
    if (bend && bend.kind === 'b') step.bendTo = midis[0]! + bend.semitones;
    steps.push(step);
  });
  return steps;
}

export function describeTab(cols: TabColumn[], tuning: Tuning): string[] {
  const lines: string[] = [];
  cols.forEach((col, i) => {
    if (col.kind === 'rest') lines.push('Pausa');
    if (col.kind !== 'beat') return;
    const nameOf = (n: TabNote) => notePt(midiToNote(noteMidi(tuning, n), tuning.spelling).note);
    let text: string;
    if (col.notes.length === 1) {
      const n = col.notes[0]!;
      if (n.fret === 'x') text = `Corda ${n.string} abafada (x)`;
      else if (n.fret === 0) text = `Corda ${n.string} solta (${nameOf(n)})`;
      else text = `Corda ${n.string}, casa ${n.fret} (${nameOf(n)})`;
    } else {
      const parts = col.notes.map((n) =>
        n.fret === 'x'
          ? `corda ${n.string} abafada`
          : n.fret === 0
            ? `corda ${n.string} solta`
            : `corda ${n.string} casa ${n.fret}`,
      );
      text = `Acorde: ${parts.join(', ')}`;
    }
    const fx: string[] = [];
    const e = col.effects;
    if (has(e, 'pm')) fx.push('palm mute');
    if (has(e, 'ph')) fx.push('pinch harmonic');
    if (has(e, 'tp')) fx.push('tremolo');
    if (has(e, 'sd')) fx.push('palhetada para baixo');
    if (has(e, 'su')) fx.push('palhetada para cima');
    if (has(e, 'v')) fx.push('vibrato');
    const bend = e.find((x) => x.kind === 'b');
    if (bend && bend.kind === 'b') {
      const kind = bend.semitones === 1 ? 'bend de meio tom' : 'bend de 1 tom';
      const f = col.notes[0]!.fret;
      fx.push(typeof f === 'number' ? `${kind} até a casa ${f + bend.semitones}` : kind);
    }
    const first = col.notes[0]!;
    if (has(e, 'h') || has(e, 'sl')) {
      const next = nextNote(cols, i, first.string);
      if (next && typeof first.fret === 'number' && typeof next.fret === 'number') {
        if (has(e, 'h')) {
          fx.push(`${next.fret > first.fret ? 'hammer-on' : 'pull-off'} para a casa ${next.fret}`);
        }
        if (has(e, 'sl')) fx.push(`slide até a casa ${next.fret}`);
      }
    }
    lines.push([text, ...fx].join(', '));
  });
  return lines;
}
