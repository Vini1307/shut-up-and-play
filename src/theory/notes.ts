export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; // 0 = Dó
export type Accidentals = 'sharp' | 'flat' | 'auto'; // 'auto' = grafia correta do tom/acorde
export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export type Alt = -2 | -1 | 0 | 1 | 2;
export interface SpelledNote {
  letter: Letter;
  alt: Alt;
}
export type Midi = number; // 40 = Mi grave da guitarra (E2)

const LETTER_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const PT_NAMES: Record<Letter, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

// Nomes PT sem acento, em minúsculas (ordem importa: tenta antes das letras inglesas).
const PT_LOOKUP: [string, Letter][] = [
  ['sol', 'G'],
  ['do', 'C'],
  ['re', 'D'],
  ['mi', 'E'],
  ['fa', 'F'],
  ['la', 'A'],
  ['si', 'B'],
];

const ACCIDENTALS: Record<string, Alt> = {
  '': 0,
  '#': 1,
  '♯': 1,
  b: -1,
  '♭': -1,
  '##': 2,
  '𝄪': 2,
  bb: -2,
  '𝄫': -2,
};

export function parseNote(input: string): SpelledNote | null {
  const s = input
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  let letter: Letter | undefined;
  let rest = '';
  for (const [name, l] of PT_LOOKUP) {
    if (s.startsWith(name)) {
      const r = s.slice(name.length);
      if (Object.hasOwn(ACCIDENTALS, r)) {
        letter = l;
        rest = r;
        break;
      }
    }
  }
  if (!letter) {
    const l = s.charAt(0).toUpperCase();
    if (!/^[A-G]$/.test(l)) return null;
    letter = l as Letter;
    rest = s.slice(1);
  }
  if (!Object.hasOwn(ACCIDENTALS, rest)) return null;
  return { letter, alt: ACCIDENTALS[rest]! };
}

export function toPitchClass(n: SpelledNote): PitchClass {
  return ((((LETTER_PC[n.letter] + n.alt) % 12) + 12) % 12) as PitchClass;
}

const ALT_SYMBOL: Record<Alt, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };

export function noteSymbol(n: SpelledNote): string {
  return n.letter + ALT_SYMBOL[n.alt];
}

/** Nome ASCII que o tonal entende: letra + '#'/'b' repetidos (F𝄪 → "F##", B𝄫 → "Bbb"). */
export function tonalName(n: SpelledNote): string {
  return n.letter + (n.alt > 0 ? '#'.repeat(n.alt) : 'b'.repeat(-n.alt));
}

export function notePt(n: SpelledNote): string {
  return PT_NAMES[n.letter] + ALT_SYMBOL[n.alt];
}

const SHARP_SPELLING: [Letter, Alt][] = [
  ['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0],
  ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0],
];
const FLAT_SPELLING: [Letter, Alt][] = [
  ['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
  ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0],
];

export function spellPitchClass(pc: PitchClass, prefer: 'sharp' | 'flat'): SpelledNote {
  const [letter, alt] = (prefer === 'sharp' ? SHARP_SPELLING : FLAT_SPELLING)[pc]!;
  return { letter, alt };
}

export function midiToNote(
  m: Midi,
  prefer: 'sharp' | 'flat',
): { note: SpelledNote; octave: number } {
  const pc = (((m % 12) + 12) % 12) as PitchClass;
  return { note: spellPitchClass(pc, prefer), octave: Math.floor(m / 12) - 1 };
}

// Só para símbolos de acorde/cifra, não para texto livre.
export function toUnicode(s: string): string {
  const chars = [...s];
  let out = '';
  let afterRoot = false; // logo depois de uma raiz/baixo (A–G) ou de um bemol dela
  let rootPosition = true; // início ou depois de '/'
  chars.forEach((ch, i) => {
    const next = chars[i + 1] ?? '';
    if (ch === '#') {
      out += '♯';
      afterRoot = false;
    } else if (ch === 'b' && (afterRoot || /\d/.test(next))) {
      out += '♭';
      // mantém afterRoot: "Bbb" = B𝄫 vira B♭♭
    } else {
      out += ch;
      afterRoot = rootPosition && /[A-G]/.test(ch);
    }
    rootPosition = ch === '/';
  });
  return out;
}
