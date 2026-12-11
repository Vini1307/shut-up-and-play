import { describe, expect, it } from 'vitest';
import {
  CHORD_QUALITIES,
  assignFingers,
  fingerInstructions,
  generateVoicings,
  getTuning,
  parseChordSymbol,
  parseNote,
  toPitchClass,
  type SpelledNote,
  type Tuning,
  type Voicing,
} from '../../../src/theory';

const n = (s: string): SpelledNote => parseNote(s)!;
const tun = (id: string): Tuning => getTuning(id)!;
const padrao = tun('padrao');

function find(vs: Voicing[], frets: (number | null)[]): Voicing | undefined {
  return vs.find((v) => JSON.stringify(v.frets) === JSON.stringify(frets));
}

function lowestPc(v: Voicing, t: Tuning): number {
  const i = v.frets.findIndex((f) => f !== null);
  return (t.strings[i]! + v.frets[i]!) % 12;
}

describe('generateVoicings (padrao)', () => {
  it('Dó maior inclui a forma aberta x32010', () => {
    const v = find(generateVoicings(n('C'), 'maior', padrao), [null, 3, 2, 0, 1, 0]);
    expect(v).toBeDefined();
    expect(v!.fingers).toEqual([null, 3, 2, 0, 1, 0]);
    expect(v!.barre).toBeUndefined();
    expect(v!.baseFret).toBe(1);
    expect(v!.degrees).toEqual([null, '1', '3', '5', '1', '3']);
  });

  it('Lá menor inclui x02210', () => {
    const v = find(generateVoicings(n('A'), 'menor', padrao), [null, 0, 2, 2, 1, 0]);
    expect(v).toBeDefined();
    expect(v!.fingers).toEqual([null, 0, 2, 3, 1, 0]);
  });

  it('Mi maior inclui 022100', () => {
    const v = find(generateVoicings(n('E'), 'maior', padrao), [0, 2, 2, 1, 0, 0]);
    expect(v).toBeDefined();
    expect(v!.fingers).toEqual([0, 2, 3, 1, 0, 0]);
  });

  it('Fá maior inclui a pestana 133211', () => {
    const v = find(generateVoicings(n('F'), 'maior', padrao), [1, 3, 3, 2, 1, 1]);
    expect(v).toBeDefined();
    expect(v!.barre).toEqual({ fret: 1, fromString: 0, toString: 5 });
  });

  it('a nota mais grave soando é sempre a raiz (catálogo × C, F♯, B♭)', () => {
    for (const root of [n('C'), n('F#'), n('Bb')]) {
      for (const q of CHORD_QUALITIES) {
        const vs = generateVoicings(root, q.id, padrao);
        expect(vs.length, `${root.letter}${root.alt} ${q.id}`).toBeGreaterThan(0);
        for (const v of vs) {
          expect(v.frets).toHaveLength(6);
          expect(lowestPc(v, padrao)).toBe(toPitchClass(root));
        }
      }
    }
  });

  it('respeita limit e devolve resultado determinístico', () => {
    const a = generateVoicings(n('G'), 'maior', padrao, { limit: 3 });
    expect(a).toHaveLength(3);
    expect(generateVoicings(n('G'), 'maior', padrao, { limit: 3 })).toEqual(a);
  });
});

describe('ranking para iniciantes (padrao): a 1ª digitação é a forma clássica', () => {
  const X = null;
  const TOP: [string, (number | null)[][]][] = [
    ['C', [[X, 3, 2, 0, 1, 0]]],
    ['G', [[3, 2, 0, 0, 0, 3], [3, 2, 0, 0, 3, 3]]],
    ['D', [[X, X, 0, 2, 3, 2]]],
    ['A', [[X, 0, 2, 2, 2, 0]]],
    ['E', [[0, 2, 2, 1, 0, 0]]],
    ['Am', [[X, 0, 2, 2, 1, 0]]],
    ['Em', [[0, 2, 2, 0, 0, 0]]],
    ['Dm', [[X, X, 0, 2, 3, 1]]],
    ['F', [[1, 3, 3, 2, 1, 1]]],
    ['Bb', [[X, 1, 3, 3, 3, 1]]],
    ['F#m', [[2, 4, 4, 2, 2, 2]]],
    ['C7', [[X, 3, 2, 3, 1, 0]]],
    ['G7', [[3, 2, 0, 0, 0, 1]]],
    ['A7', [[X, 0, 2, 0, 2, 0]]],
    ['E5', [[0, 2, 2, X, X, X], [0, 2, X, X, X, X]]],
  ];
  for (const [sym, allowed] of TOP) {
    it(sym, () => {
      const p = parseChordSymbol(sym)!;
      const top = generateVoicings(p.root, p.quality, padrao)[0]!;
      expect(allowed).toContainEqual(top.frets);
    });
  }

  it('Em, A e D sem pestana', () => {
    const em = find(generateVoicings(n('E'), 'menor', padrao), [0, 2, 2, 0, 0, 0])!;
    expect(em.fingers).toEqual([0, 1, 2, 0, 0, 0]);
    expect(em.barre).toBeUndefined();
    expect(generateVoicings(n('A'), 'maior', padrao)[0]!.barre).toBeUndefined();
    expect(generateVoicings(n('D'), 'maior', padrao)[0]!.barre).toBeUndefined();
  });
});

describe('generateVoicings (outras afinações)', () => {
  it('drop-d: Ré power chord inclui 000xxx', () => {
    const v = find(generateVoicings(n('D'), '5', tun('drop-d')), [0, 0, 0, null, null, null]);
    expect(v).toBeDefined();
    expect(v!.fingers).toEqual([0, 0, 0, null, null, null]);
    expect(v!.degrees).toEqual(['1', '5', '1', null, null, null]);
  });

  it('7-cordas-la: Lá menor tem 7 cordas e baixo em Lá', () => {
    const t = tun('7-cordas-la');
    const vs = generateVoicings(n('A'), 'menor', t);
    expect(vs.length).toBeGreaterThanOrEqual(1);
    for (const v of vs) {
      expect(v.frets).toHaveLength(7);
      expect(lowestPc(v, t)).toBe(9);
    }
  });
});

describe('assignFingers', () => {
  it('mais de 4 dedos → null', () => {
    expect(assignFingers([1, 2, 3, 4, 5, 6])).toBeNull();
  });

  it('pestana só quando faltariam dedos', () => {
    expect(assignFingers([1, 3, 3, 2, 1, 1])).toEqual({
      fingers: [1, 3, 4, 2, 1, 1],
      barre: { fret: 1, fromString: 0, toString: 5 },
    });
    expect(assignFingers([2, 4, 4, 2, 2, 2])).toEqual({
      fingers: [1, 2, 3, 1, 1, 1],
      barre: { fret: 2, fromString: 0, toString: 5 },
    });
    expect(assignFingers([null, 0, 2, 2, 2, 0])).toEqual({ fingers: [null, 0, 1, 2, 3, 0] });
    expect(assignFingers([null, null, 0, 2, 3, 2])).toEqual({ fingers: [null, null, 0, 1, 3, 2] });
    expect(assignFingers([0, 2, 2, 0, 0, 0])).toEqual({ fingers: [0, 1, 2, 0, 0, 0] });
    expect(assignFingers([1, 0, 1, null, null, null])).toEqual({ fingers: [1, 0, 2, null, null, null] });
    // 5 notas mas corda solta no meio: sem pestana possível
    expect(assignFingers([1, 0, 3, 2, 1, 1])).toBeNull();
  });
});

describe('fingerInstructions', () => {
  it('Lá menor', () => {
    const v = find(generateVoicings(n('A'), 'menor', padrao), [null, 0, 2, 2, 1, 0])!;
    const lines = fingerInstructions(v, padrao);
    expect(lines).toContain('Indicador na casa 1 da corda Si (2ª)');
    expect(lines).toEqual([
      'Indicador na casa 1 da corda Si (2ª)',
      'Médio na casa 2 da corda Ré (4ª)',
      'Anelar na casa 2 da corda Sol (3ª)',
      'Cordas soltas: Lá (5ª), Mi (1ª)',
      'Não toque: Mi (6ª)',
    ]);
  });

  it('pestana do Fá', () => {
    const v = find(generateVoicings(n('F'), 'maior', padrao), [1, 3, 3, 2, 1, 1])!;
    expect(fingerInstructions(v, padrao)[0]).toBe(
      'Pestana com o indicador na casa 1, da corda Mi (6ª) à corda Mi (1ª)',
    );
  });
});
