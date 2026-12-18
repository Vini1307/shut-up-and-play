import { describe, expect, it } from 'vitest';
import {
  CHORD_QUALITIES,
  ROOTS,
  TUNINGS,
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

// classe de altura da nota mais grave que soa (por altura MIDI, não pelo índice da corda)
function lowestPc(v: Voicing, t: Tuning): number {
  const pitches = v.frets.flatMap((f, s) => (f === null ? [] : [t.strings[s]! + f]));
  return Math.min(...pitches) % 12;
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

  it('a nota mais grave soando é a raiz em todas as afinações × 12 raízes × catálogo', () => {
    for (const t of TUNINGS) {
      for (const { note } of ROOTS) {
        for (const q of CHORD_QUALITIES) {
          for (const v of generateVoicings(note, q.id, t)) {
            expect(v.frets).toHaveLength(t.strings.length);
            expect(lowestPc(v, t), `${t.id} ${note.letter}${note.alt} ${q.id} ${v.frets.join(',')}`).toBe(
              toPitchClass(note),
            );
          }
        }
      }
    }
  });

  it('corda solta mais grave que o baixo preso não entra (C13 8 0 0 0 5 6, D5 10 0 7)', () => {
    const c13 = generateVoicings(n('C'), '13', padrao, { limit: 1000 });
    expect(find(c13, [8, 0, 0, 0, 5, 6])).toBeUndefined();
    const d5 = generateVoicings(n('D'), '5', padrao, { limit: 1000 });
    expect(find(d5, [10, 0, 7, null, null, null])).toBeUndefined();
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
    ['Bm', [[X, 2, 4, 4, 3, 2]]],
    ['C#m', [[X, 4, 6, 6, 5, 4]]],
    ['G#m', [[4, 6, 6, 4, 4, 4]]],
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

// Extensões: a lista sempre traz a melhor digitação móvel (sem corda solta) com baixo
// na 5ª e na 6ª cordas mais agudas, mesmo que a pontuação as deixasse de fora.
describe('extensões (9, 11, 13, 7♯9)', () => {
  const EXT = CHORD_QUALITIES.filter((c) => c.group === 'extensao').map((c) => c.id);
  const bassIndex = (v: Voicing): number => v.frets.findIndex((f) => f !== null);
  const movable = (v: Voicing): boolean => !v.frets.includes(0);

  it('E7(♯9) na padrão inclui o "acorde Hendrix" x 7 6 7 8 x', () => {
    expect(find(generateVoicings(n('E'), '7-sustenido-9', padrao), [null, 7, 6, 7, 8, null])).toBeDefined();
  });

  it('12 raízes × 6 extensões na padrão: móvel com baixo na 5ª e na 6ª corda, até 8, sem repetidas', () => {
    for (const { note } of ROOTS) {
      for (const q of EXT) {
        const all = generateVoicings(note, q, padrao, { limit: 1000 });
        const vs = generateVoicings(note, q, padrao);
        const nome = `${note.letter}${note.alt} ${q}`;
        expect(vs.length, nome).toBeLessThanOrEqual(8);
        expect(new Set(vs.map((v) => v.frets.join(','))).size, nome).toBe(vs.length);
        for (const bass of [1, 0]) {
          if (all.some((v) => movable(v) && bassIndex(v) === bass)) {
            expect(vs.some((v) => movable(v) && bassIndex(v) === bass), `${nome} baixo ${bass}`).toBe(true);
          }
        }
      }
    }
  });

  it('o resultado continua na ordem da pontuação e o começo não muda', () => {
    const all = generateVoicings(n('E'), '7-sustenido-9', padrao, { limit: 1000 });
    const vs = generateVoicings(n('E'), '7-sustenido-9', padrao);
    const pos = vs.map((v) => all.findIndex((a) => a.frets.join() === v.frets.join()));
    expect(pos).toEqual([...pos].sort((a, b) => a - b));
    expect(vs.slice(0, 3).map((v) => v.frets)).toEqual(all.slice(0, 3).map((v) => v.frets));
  });

  it('com limit 1 ou 2 vale só a pontuação', () => {
    for (const limit of [1, 2]) {
      const all = generateVoicings(n('B'), '13', padrao, { limit: 1000 });
      expect(generateVoicings(n('B'), '13', padrao, { limit }).map((v) => v.frets)).toEqual(
        all.slice(0, limit).map((v) => v.frets),
      );
    }
  });

  it('sem digitação em 4 casas, a extensão aceita 5 (Fm9 na Open D)', () => {
    const openD = tun('open-d');
    expect(generateVoicings(n('F'), 'm9', openD, { maxSpan: 4 })).toEqual([]);
    const vs = generateVoicings(n('F'), 'm9', openD);
    expect(vs.length).toBeGreaterThanOrEqual(3);
    for (const v of vs) {
      const pressed = v.frets.filter((f): f is number => f !== null && f > 0);
      expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(4);
    }
  });

  it('todas as afinações × 12 raízes × 6 extensões têm ao menos 3 digitações', () => {
    for (const t of TUNINGS) {
      for (const { note } of ROOTS) {
        for (const q of EXT) {
          expect(generateVoicings(note, q, t).length, `${t.id} ${note.letter}${note.alt} ${q}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe('power chords: a 1ª digitação fica nas cordas graves', () => {
  const X = null;
  const TOP: [string, string, (number | null)[][]][] = [
    ['padrao', 'C5', [[X, 3, 5, 5, X, X], [X, 3, 5, X, X, X]]],
    ['padrao', 'G5', [[3, 5, 5, X, X, X], [3, 5, X, X, X, X]]],
    ['padrao', 'A5', [[X, 0, 2, 2, X, X], [X, 0, 2, X, X, X]]],
    ['padrao', 'F5', [[1, 3, 3, X, X, X], [1, 3, X, X, X, X]]],
    ['padrao', 'E5', [[0, 2, 2, X, X, X], [0, 2, X, X, X, X]]],
    ['drop-d', 'D5', [[0, 0, 0, X, X, X]]],
    ['drop-d', 'F5', [[3, 3, 3, X, X, X]]],
  ];
  for (const [t, sym, allowed] of TOP) {
    it(`${t} ${sym}`, () => {
      const p = parseChordSymbol(sym)!;
      const top = generateVoicings(p.root, p.quality, tun(t))[0]!;
      expect(allowed).toContainEqual(top.frets);
    });
  }
});

describe('power chord de um dedo em generateVoicings', () => {
  it('drop-d F5 3 3 3 → dedos 1 1 1 com pestana', () => {
    const v = find(generateVoicings(n('F'), '5', tun('drop-d')), [3, 3, 3, null, null, null])!;
    expect(v.fingers).toEqual([1, 1, 1, null, null, null]);
    expect(v.barre).toEqual({ fret: 3, fromString: 0, toString: 2 });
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

  it('power chord de uma casa só: um dedo (pestana) nas cordas vizinhas', () => {
    expect(assignFingers([3, 3, 3, null, null, null], true)).toEqual({
      fingers: [1, 1, 1, null, null, null],
      barre: { fret: 3, fromString: 0, toString: 2 },
    });
    // sem a opção, a regra geral segue valendo
    expect(assignFingers([3, 3, 3, null, null, null])).toEqual({
      fingers: [1, 2, 3, null, null, null],
    });
    // casas diferentes: dedos normais
    expect(assignFingers([1, 3, 3, null, null, null], true)).toEqual({
      fingers: [1, 2, 3, null, null, null],
    });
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
