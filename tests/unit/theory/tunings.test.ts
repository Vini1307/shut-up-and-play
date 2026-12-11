import { describe, expect, it } from 'vitest';
import { TUNINGS, TUNING_IDS, getTuning, tuningLabel, uniformOffset } from '../../../src/theory/tunings';

describe('catálogo de afinações', () => {
  it('getTuning devolve o mesmo objeto para o id e para o alias', () => {
    expect(getTuning('drop-d-bemol')).toBe(getTuning('drop-c-sustenido'));
    expect(getTuning('mi-bemol')).toBe(getTuning('meio-tom-abaixo'));
    expect(getTuning('um-tom-abaixo')).toBe(getTuning('d-padrao'));
  });

  it('getTuning não casa chaves do protótipo nem ids desconhecidos', () => {
    expect(getTuning('x')).toBeUndefined();
    expect(getTuning('constructor')).toBeUndefined();
    expect(getTuning('toString')).toBeUndefined();
    expect(getTuning('__proto__')).toBeUndefined();
    expect(getTuning('hasOwnProperty')).toBeUndefined();
  });

  it('IDs e aliases são únicos e TUNING_IDS lista os 15 ids', () => {
    const keys = TUNINGS.flatMap((t) => [t.id, ...t.aliases]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(TUNINGS).toHaveLength(15);
    expect(TUNING_IDS).toEqual(TUNINGS.map((t) => t.id));
  });

  it('toda afinação tem 6 ou 7 cordas em ordem crescente estrita', () => {
    for (const t of TUNINGS) {
      expect([6, 7]).toContain(t.strings.length);
      for (let i = 1; i < t.strings.length; i++) {
        expect(t.strings[i]!).toBeGreaterThan(t.strings[i - 1]!);
      }
    }
  });

  it('valores MIDI conferidos com a arquitetura', () => {
    const expected: Record<string, number[]> = {
      padrao: [40, 45, 50, 55, 59, 64],
      'meio-tom-abaixo': [39, 44, 49, 54, 58, 63],
      'd-padrao': [38, 43, 48, 53, 57, 62],
      'do-padrao': [36, 41, 46, 51, 55, 60],
      'si-padrao': [35, 40, 45, 50, 54, 59],
      'drop-d': [38, 45, 50, 55, 59, 64],
      'drop-c-sustenido': [37, 44, 49, 54, 58, 63],
      'drop-c': [36, 43, 48, 53, 57, 62],
      'drop-b': [35, 42, 47, 52, 56, 61],
      'drop-a': [33, 40, 45, 50, 54, 59],
      'open-g': [38, 43, 50, 55, 59, 62],
      'open-d': [38, 45, 50, 54, 57, 62],
      'open-e': [40, 47, 52, 56, 59, 64],
      '7-cordas-padrao': [35, 40, 45, 50, 55, 59, 64],
      '7-cordas-la': [33, 38, 43, 48, 53, 57, 62],
    };
    for (const [id, strings] of Object.entries(expected)) {
      expect(getTuning(id)?.strings).toEqual(strings);
    }
  });

  it('family e heavierStrings', () => {
    expect(getTuning('padrao')).toMatchObject({ family: 'padrao', heavierStrings: false });
    for (const id of ['meio-tom-abaixo', 'd-padrao', 'do-padrao', 'si-padrao']) {
      expect(getTuning(id)).toMatchObject({ family: 'abaixada' });
    }
    for (const id of ['drop-d', 'drop-c-sustenido', 'drop-c', 'drop-b', 'drop-a']) {
      expect(getTuning(id)).toMatchObject({ family: 'drop' });
    }
    for (const id of ['open-g', 'open-d', 'open-e']) {
      expect(getTuning(id)).toMatchObject({ family: 'aberta' });
    }
    for (const id of ['7-cordas-padrao', '7-cordas-la']) {
      expect(getTuning(id)).toMatchObject({ family: '7-cordas' });
    }
    for (const id of ['do-padrao', 'si-padrao', 'drop-c', 'drop-b', 'drop-a', '7-cordas-la']) {
      expect(getTuning(id)?.heavierStrings).toBe(true);
    }
  });

  it('objetos e arrays são congelados', () => {
    expect(Object.isFrozen(TUNINGS)).toBe(true);
    const t = getTuning('drop-d')!;
    expect(Object.isFrozen(t)).toBe(true);
    expect(Object.isFrozen(t.strings)).toBe(true);
    expect(Object.isFrozen(t.aliases)).toBe(true);
  });
});

describe('tuningLabel', () => {
  it('grave → agudo, com unicode', () => {
    expect(tuningLabel(getTuning('drop-d')!)).toBe('D A D G B E');
    expect(tuningLabel(getTuning('7-cordas-la')!)).toBe('A D G C F A D');
    expect(tuningLabel(getTuning('padrao')!)).toBe('E A D G B E');
  });

  it('grafia pelo campo spelling', () => {
    expect(tuningLabel(getTuning('meio-tom-abaixo')!)).toBe('E♭ A♭ D♭ G♭ B♭ E♭');
    expect(tuningLabel(getTuning('do-padrao')!)).toBe('C F B♭ E♭ G C');
    expect(tuningLabel(getTuning('drop-c-sustenido')!)).toBe('C♯ G♯ C♯ F♯ A♯ D♯');
    expect(tuningLabel(getTuning('drop-a')!)).toBe('A E A D F♯ B');
    expect(tuningLabel(getTuning('open-d')!)).toBe('D A D F♯ A D');
    expect(tuningLabel(getTuning('open-e')!)).toBe('E B E G♯ B E');
    expect(tuningLabel(getTuning('si-padrao')!)).toBe('B E A D F♯ B');
  });

  it('uniformOffset: afinações abaixadas por igual dão o desvio; as demais, null', () => {
    const off = (id: string) => uniformOffset(getTuning(id)!);
    expect(off('padrao')).toBe(0);
    expect(off('meio-tom-abaixo')).toBe(-1);
    expect(off('d-padrao')).toBe(-2);
    expect(off('do-padrao')).toBe(-4);
    expect(off('si-padrao')).toBe(-5);
    expect(off('drop-d')).toBeNull();
    expect(off('open-g')).toBeNull();
    expect(off('7-cordas-padrao')).toBeNull();
  });
});
