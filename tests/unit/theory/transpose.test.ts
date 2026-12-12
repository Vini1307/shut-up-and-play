import { describe, expect, it } from 'vitest';
import {
  capoSuggestions,
  parseChordLine,
  parseChordSymbol,
  tokenSymbol,
  transposeTokens,
  type LineToken,
} from '../../../src/theory';

const chords = (line: string) =>
  line
    .split(' ')
    .map((s) => parseChordSymbol(s)!)
    .map((c) => ({ root: c.root, quality: c.quality }));
const symbols = (tokens: LineToken[]) =>
  tokens.filter((t) => t.kind === 'chord').map(tokenSymbol);

describe('parseChordLine', () => {
  it('separa acordes, baixo e texto, preservando o original', () => {
    const input = 'Intro: G D/F# Em7 | C7M  (2x)';
    const tokens = parseChordLine(input);
    const chordTokens = tokens.filter((t) => t.kind === 'chord');
    expect(chordTokens.map((t) => t.original)).toEqual(['G', 'D/F#', 'Em7', 'C7M']);
    const d = chordTokens[1]!;
    expect(d.kind === 'chord' && d.bass).toEqual({ letter: 'F', alt: 1 });
    expect(chordTokens[0]!.kind === 'chord' && chordTokens[0]!.bass).toBeNull();
    const texts = tokens.filter((t) => t.kind === 'text').map((t) => t.original);
    expect(texts).toContain('Intro:');
    expect(texts).toContain('|');
    expect(texts).toContain('(2x)');
    expect(tokens.map((t) => t.original).join('')).toBe(input);
  });

  it('lê bemol e nome em português; o desconhecido vira texto', () => {
    const tokens = parseChordLine('Bb Dó xyz');
    expect(tokens.filter((t) => t.kind === 'chord').map((t) => t.original)).toEqual(['Bb', 'Dó']);
    const bb = tokens[0]!;
    expect(bb.kind === 'chord' && bb.root).toEqual({ letter: 'B', alt: -1 });
    const doo = tokens[2]!;
    expect(doo.kind === 'chord' && doo.root).toEqual({ letter: 'C', alt: 0 });
    expect(doo.kind === 'chord' && doo.quality).toBe('maior');
    expect(tokens[4]).toEqual({ kind: 'text', original: 'xyz' });
    expect(tokens.map((t) => t.original).join('')).toBe('Bb Dó xyz');
  });
});

describe('transposeTokens', () => {
  const run = (line: string, n: number, acc: 'auto' | 'sharp' | 'flat') =>
    symbols(transposeTokens(parseChordLine(line), n, acc));

  it('auto: transpõe raiz e baixo no tom de destino', () => {
    expect(run('G D/F# Em C', 2, 'auto')).toEqual(['A', 'E/G♯', 'F♯m', 'D']);
  });
  it('auto: o tom de destino decide ♯ ou ♭', () => {
    expect(run('C F G', 1, 'auto')).toEqual(['D♭', 'G♭', 'A♭']);
  });
  it('sharp força ♯', () => {
    expect(run('C F G', 1, 'sharp')).toEqual(['C♯', 'F♯', 'G♯']);
  });
  it('flat força ♭', () => {
    expect(run('C F G', 1, 'flat')).toEqual(['D♭', 'G♭', 'A♭']);
  });
  it('uma oitava inteira devolve o mesmo acorde (tom menor)', () => {
    expect(run('Am', -12, 'auto')).toEqual(['Am']);
  });
  it('texto passa sem mudança', () => {
    const out = transposeTokens(parseChordLine('Intro: G | C'), 2, 'auto');
    expect(out.map(tokenSymbol).join('')).toBe('Intro: A | D');
  });
  it('sem acordes não muda nada', () => {
    const t = parseChordLine('só letra');
    expect(transposeTokens(t, 3, 'auto')).toEqual(t);
  });
});

describe('capoSuggestions', () => {
  it('A E F#m D: capo 2 dá G D Em C', () => {
    expect(capoSuggestions(chords('A E F#m D'))[0]).toEqual({
      capo: 2,
      shapes: ['G', 'D', 'Em', 'C'],
      easy: 4,
    });
  });
  it('considera a afinação meio tom abaixo; empate vai para a casa menor', () => {
    expect(capoSuggestions(chords('Eb Ab Db'), { tuningOffset: -1 })[0]).toEqual({
      capo: 0,
      shapes: ['E', 'A', 'D'],
      easy: 3,
    });
  });
  it('devolve 3 opções e nunca passa de maxCapo', () => {
    const all = capoSuggestions(chords('A E F#m D'));
    expect(all).toHaveLength(3);
    expect(all.every((o) => o.capo <= 7)).toBe(true);
    expect(capoSuggestions(chords('A E'), { maxCapo: 2 }).every((o) => o.capo <= 2)).toBe(true);
  });
});
