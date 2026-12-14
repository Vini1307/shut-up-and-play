export type TabEffect =
  | { kind: 'h' }
  | { kind: 'sl' }
  | { kind: 'b'; semitones: 1 | 2 }
  | { kind: 'v' }
  | { kind: 'pm' }
  | { kind: 'ph' }
  | { kind: 'tp' }
  | { kind: 'sd' }
  | { kind: 'su' };

/** `string` usa a convenção alphaTex: 1 = a corda mais aguda. */
export interface TabNote {
  string: number;
  fret: number | 'x';
}

export type TabColumn =
  | { kind: 'beat'; notes: TabNote[]; effects: TabEffect[] }
  | { kind: 'rest' }
  | { kind: 'bar' };

export class TabParseError extends Error {
  token: string;
  index: number;
  constructor(message: string, token: string, index: number) {
    super(`${message} (“${token}” na posição ${index})`);
    this.name = 'TabParseError';
    this.token = token;
    this.index = index;
  }
}

const MAX_FRET = 24;
const WORD_END = /[\s{}()|]/;

interface Word {
  text: string;
  index: number;
}

export function parseTab(src: string, stringCount: number): TabColumn[] {
  const cols: TabColumn[] = [];
  // Posição do `h`/`sl` de cada coluna, para apontar o erro de "sem próxima nota".
  const legatoAt = new Map<number, { h?: number; sl?: number }>();
  let pos = 0;

  const skipSpace = () => {
    while (pos < src.length && /\s/.test(src[pos]!)) pos++;
  };
  const readWord = (): Word => {
    const index = pos;
    while (pos < src.length && !WORD_END.test(src[pos]!)) pos++;
    return { text: src.slice(index, pos), index };
  };

  const parseNote = (w: Word): TabNote => {
    const m = /^(\d+|x)\.(\d+)$/.exec(w.text);
    if (!m) throw new TabParseError('Token inválido', w.text || src[w.index] || '', w.index);
    const fret = m[1] === 'x' ? 'x' : Number(m[1]);
    const string = Number(m[2]);
    if (string < 1 || string > stringCount) {
      throw new TabParseError(`Corda fora da afinação (1 a ${stringCount})`, w.text, w.index);
    }
    if (fret !== 'x' && fret > MAX_FRET) {
      throw new TabParseError(`Casa fora de 0 a ${MAX_FRET}`, w.text, w.index);
    }
    return { string, fret };
  };

  const parseEffects = (colIndex: number, isChord = false): TabEffect[] => {
    const effects: TabEffect[] = [];
    if (src[pos] !== '{') return effects;
    const open = pos;
    const close = src.indexOf('}', pos);
    if (close < 0) throw new TabParseError('Efeito sem “}”', '{', open);
    const end = close;
    pos++;
    for (;;) {
      while (pos < end && /\s/.test(src[pos]!)) pos++;
      if (pos >= end) break;
      const start = pos;
      while (pos < end && !/\s/.test(src[pos]!)) pos++;
      const word = src.slice(start, pos);
      switch (word) {
        case 'h':
        case 'sl': {
          effects.push({ kind: word });
          const at = legatoAt.get(colIndex) ?? {};
          at[word] = start;
          legatoAt.set(colIndex, at);
          break;
        }
        case 'v':
        case 'pm':
        case 'ph':
        case 'tp':
        case 'sd':
        case 'su':
          effects.push({ kind: word });
          break;
        case 'b': {
          if (isChord) throw new TabParseError('Bend só em nota solta', 'b', start);
          while (pos < end && /\s/.test(src[pos]!)) pos++;
          const ns = pos;
          while (pos < end && !/\s/.test(src[pos]!)) pos++;
          const n = src.slice(ns, pos);
          if (n !== '1' && n !== '2') {
            throw new TabParseError('Bend deve ser de 1 ou 2 semitons', `b ${n}`.trim(), start);
          }
          effects.push({ kind: 'b', semitones: Number(n) as 1 | 2 });
          break;
        }
        default:
          throw new TabParseError('Efeito desconhecido', word, start);
      }
    }
    pos = close + 1;
    return effects;
  };

  for (;;) {
    skipSpace();
    if (pos >= src.length) break;
    const ch = src[pos]!;
    if (ch === '|') {
      cols.push({ kind: 'bar' });
      pos++;
      continue;
    }
    if (ch === '(') {
      const open = pos;
      pos++;
      const notes: TabNote[] = [];
      for (;;) {
        skipSpace();
        if (pos >= src.length) throw new TabParseError('Acorde sem “)”', '(', open);
        if (src[pos] === ')') {
          pos++;
          break;
        }
        const w = readWord();
        if (!w.text) throw new TabParseError('Token inválido', src[pos]!, pos);
        const note = parseNote(w);
        if (notes.some((x) => x.string === note.string)) {
          throw new TabParseError(`Corda ${note.string} repetida no acorde`, w.text, w.index);
        }
        notes.push(note);
      }
      if (notes.length === 0) throw new TabParseError('Acorde vazio', '()', open);
      cols.push({ kind: 'beat', notes, effects: parseEffects(cols.length, true) });
      continue;
    }
    const w = readWord();
    if (!w.text) throw new TabParseError('Token inválido', ch, pos);
    if (w.text === 'r') {
      cols.push({ kind: 'rest' });
      continue;
    }
    const note = parseNote(w);
    cols.push({ kind: 'beat', notes: [note], effects: parseEffects(cols.length) });
  }

  // h/sl precisam de nota na mesma corda na coluna seguinte.
  cols.forEach((col, i) => {
    if (col.kind !== 'beat') return;
    for (const kind of ['h', 'sl'] as const) {
      if (!col.effects.some((e) => e.kind === kind)) continue;
      const idx = legatoAt.get(i)?.[kind] ?? 0;
      for (const n of col.notes) {
        const next = nextNote(cols, i, n.string);
        if (!next) throw new TabParseError(`“${kind}” sem próxima nota na corda ${n.string}`, kind, idx);
        if (n.fret === 'x' || next.fret === 'x') {
          throw new TabParseError(`“${kind}” não vale para nota abafada`, kind, idx);
        }
        if (n.fret === next.fret) {
          throw new TabParseError(`“${kind}” entre casas iguais`, kind, idx);
        }
      }
    }
  });

  return cols;
}

/** Nota da mesma corda na coluna seguinte (que deve ser um `beat`). */
export function nextNote(cols: readonly TabColumn[], index: number, string: number): TabNote | undefined {
  const next = cols[index + 1];
  if (!next || next.kind !== 'beat') return undefined;
  return next.notes.find((n) => n.string === string);
}
