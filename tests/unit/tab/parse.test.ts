import { describe, expect, it } from 'vitest';
import { TabParseError, parseTab } from '../../../src/tab';

const err = (src: string, n = 6): TabParseError => {
  try {
    parseTab(src, n);
  } catch (e) {
    expect(e).toBeInstanceOf(TabParseError);
    return e as TabParseError;
  }
  throw new Error('não lançou');
};

describe('parseTab', () => {
  it('lê notas, efeitos e barras', () => {
    const cols = parseTab('0.6{pm} 0.6{pm} 3.6 | 5.6{h} 7.6', 6);
    expect(cols).toHaveLength(6);
    expect(cols[0]).toEqual({ kind: 'beat', notes: [{ string: 6, fret: 0 }], effects: [{ kind: 'pm' }] });
    expect(cols[3]).toEqual({ kind: 'bar' });
    expect(cols[4]).toMatchObject({ effects: [{ kind: 'h' }] });
  });
  it('lê acorde com efeito', () => {
    const cols = parseTab('(0.6 2.5 2.4){sd}', 6);
    expect(cols).toEqual([
      {
        kind: 'beat',
        notes: [
          { string: 6, fret: 0 },
          { string: 5, fret: 2 },
          { string: 4, fret: 2 },
        ],
        effects: [{ kind: 'sd' }],
      },
    ]);
  });
  it('lê nota abafada, pausa e bend', () => {
    expect(parseTab('x.6', 6)[0]).toMatchObject({ notes: [{ string: 6, fret: 'x' }] });
    expect(parseTab('r', 6)).toEqual([{ kind: 'rest' }]);
    expect(parseTab('7.3{b 2 v}', 6)[0]).toMatchObject({ effects: [{ kind: 'b', semitones: 2 }, { kind: 'v' }] });
  });
  it('erros com posição', () => {
    expect(err('0.6 7.7').index).toBe(4);
    expect(err('25.1').index).toBe(0);
    expect(err('5.3{h}').index).toBe(4);
    expect(err('7.3{b 3}').index).toBe(4);
    expect(err('abc').index).toBe(0);
    expect(err('abc').token).toBe('abc');
  });
  it('h e sl exigem próxima coluna com a corda', () => {
    expect(err('5.3{h} | 7.3').token).toBe('h');
    expect(err('5.3{sl} 7.2').token).toBe('sl');
    expect(err('5.3{h} 5.3').message).toMatch(/iguais/);
  });
  it('rejeita bend em acorde e corda repetida no acorde', () => {
    expect(err('(0.6 2.5){b 1}').token).toBe('b');
    expect(err('(0.6 2.6)').index).toBe(5);
  });
  it('rejeita efeito desconhecido e estrutura aberta', () => {
    expect(err('5.3{zz}').token).toBe('zz');
    expect(err('(0.6 2.5').token).toBe('(');
    expect(err('5.3{h').token).toBe('{');
  });
});
