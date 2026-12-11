import { describe, expect, it } from 'vitest';
import {
  midiToNote,
  noteSymbol,
  notePt,
  parseNote,
  spellPitchClass,
  toPitchClass,
  tonalName,
  toUnicode,
} from '../../../src/theory/notes';

describe('parseNote', () => {
  it('aceita cifra, PT e unicode', () => {
    const cs = { letter: 'C', alt: 1 };
    expect(parseNote('Dó#')).toEqual(cs);
    expect(parseNote('C♯')).toEqual(cs);
    expect(parseNote('c#')).toEqual(cs);
    expect(parseNote('do#')).toEqual(cs);
    expect(parseNote('Db')).toEqual({ letter: 'D', alt: -1 });
    expect(parseNote('D♭')).toEqual({ letter: 'D', alt: -1 });
    expect(parseNote('ré#')).toEqual({ letter: 'D', alt: 1 });
    expect(parseNote('Mi♭')).toEqual({ letter: 'E', alt: -1 });
    expect(parseNote('Fá')).toEqual({ letter: 'F', alt: 0 });
    expect(parseNote('sol')).toEqual({ letter: 'G', alt: 0 });
    expect(parseNote('Lá')).toEqual({ letter: 'A', alt: 0 });
    expect(parseNote('Si')).toEqual({ letter: 'B', alt: 0 });
  });
  it('dobrados e ambiguidade de b', () => {
    expect(parseNote('b')).toEqual({ letter: 'B', alt: 0 });
    expect(parseNote('bb')).toEqual({ letter: 'B', alt: -1 });
    expect(parseNote('Bbb')).toEqual({ letter: 'B', alt: -2 });
    expect(parseNote('F##')).toEqual({ letter: 'F', alt: 2 });
    expect(parseNote('F𝄪')).toEqual({ letter: 'F', alt: 2 });
    expect(parseNote('B𝄫')).toEqual({ letter: 'B', alt: -2 });
  });
  it('inválido → null', () => {
    expect(parseNote('H')).toBeNull();
    expect(parseNote('')).toBeNull();
    expect(parseNote('C###')).toBeNull();
    expect(parseNote('Cx')).toBeNull();
    expect(parseNote('cconstructor')).toBeNull();
    expect(parseNote('doconstructor')).toBeNull();
    expect(parseNote('C__proto__')).toBeNull();
  });
});

describe('nomes', () => {
  it('noteSymbol', () => {
    expect(noteSymbol({ letter: 'C', alt: 1 })).toBe('C♯');
    expect(noteSymbol({ letter: 'B', alt: -1 })).toBe('B♭');
    expect(noteSymbol({ letter: 'E', alt: 0 })).toBe('E');
    expect(noteSymbol({ letter: 'F', alt: 2 })).toBe('F𝄪');
    expect(noteSymbol({ letter: 'B', alt: -2 })).toBe('B𝄫');
  });
  it('notePt', () => {
    expect(notePt({ letter: 'C', alt: 1 })).toBe('Dó♯');
    expect(notePt({ letter: 'B', alt: -1 })).toBe('Si♭');
    expect(notePt({ letter: 'E', alt: 0 })).toBe('Mi');
    expect(notePt({ letter: 'B', alt: -2 })).toBe('Si𝄫');
  });
});

describe('pitch class e MIDI', () => {
  it('toPitchClass', () => {
    expect(toPitchClass({ letter: 'C', alt: -1 })).toBe(11);
    expect(toPitchClass({ letter: 'B', alt: 1 })).toBe(0);
    expect(toPitchClass({ letter: 'F', alt: 2 })).toBe(7);
  });
  it('spellPitchClass', () => {
    expect(spellPitchClass(10, 'flat')).toEqual({ letter: 'B', alt: -1 });
    expect(spellPitchClass(10, 'sharp')).toEqual({ letter: 'A', alt: 1 });
    expect(spellPitchClass(0, 'flat')).toEqual({ letter: 'C', alt: 0 });
  });
  it('midiToNote', () => {
    expect(midiToNote(40, 'sharp')).toEqual({ note: { letter: 'E', alt: 0 }, octave: 2 });
    expect(midiToNote(60, 'flat')).toEqual({ note: { letter: 'C', alt: 0 }, octave: 4 });
    expect(midiToNote(70, 'flat')).toEqual({ note: { letter: 'B', alt: -1 }, octave: 4 });
  });
});

describe('toUnicode', () => {
  it('converte só em posição de acidente', () => {
    expect(toUnicode('Bbm7b5')).toBe('B♭m7♭5');
    expect(toUnicode('Bb')).toBe('B♭');
    expect(toUnicode('Ab/C')).toBe('A♭/C');
    expect(toUnicode('C/Bb')).toBe('C/B♭');
    expect(toUnicode('F#m7')).toBe('F♯m7');
    expect(toUnicode('C7b9')).toBe('C7♭9');
    expect(toUnicode('B')).toBe('B');
    expect(toUnicode('B/D#')).toBe('B/D♯');
    expect(toUnicode('Cm7(b5)')).toBe('Cm7(♭5)');
    expect(toUnicode('G13b13')).toBe('G13♭13');
  });
});

describe('tonalName', () => {
  it('escreve acidentes em ASCII, inclusive dobrados', () => {
    const t = (x: string) => tonalName(parseNote(x)!);
    expect(t('E')).toBe('E');
    expect(t('F#')).toBe('F#');
    expect(t('Bb')).toBe('Bb');
    expect(t('F𝄪')).toBe('F##');
    expect(t('B𝄫')).toBe('Bbb');
  });
});
