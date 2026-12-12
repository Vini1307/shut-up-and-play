import { describe, expect, it } from 'vitest';
import { batidaSchedule, parseStrumPattern } from '../../../src/audio/batida';

describe('parseStrumPattern', () => {
  it('aceita espaços entre os símbolos', () => {
    expect(parseStrumPattern('D D U U D U')).toEqual(['D', 'D', 'U', 'U', 'D', 'U']);
  });

  it('lê D, U, x e . colados', () => {
    expect(parseStrumPattern('D.DU.UDU')).toHaveLength(8);
    expect(parseStrumPattern('Dx.U')).toEqual(['D', 'x', '.', 'U']);
  });

  it('outro caractere dá null', () => {
    expect(parseStrumPattern('DQ')).toBeNull();
    expect(parseStrumPattern('D D u U')).toBeNull();
  });

  it('exige de 4 a 16 símbolos', () => {
    expect(parseStrumPattern('DUD')).toBeNull();
    expect(parseStrumPattern('')).toBeNull();
    expect(parseStrumPattern('DUDU')).toHaveLength(4);
    expect(parseStrumPattern('DU'.repeat(8))).toHaveLength(16);
    expect(parseStrumPattern('DU'.repeat(8) + 'D')).toBeNull();
  });
});

describe('batidaSchedule', () => {
  it('cada símbolo é uma colcheia; o clique cai nas colcheias pares', () => {
    const { slots, durationSec } = batidaSchedule(parseStrumPattern('D D U U D U D U')!, { bpm: 60 });
    expect(slots).toHaveLength(8);
    expect(slots.map((s) => s.timeSec)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    expect(slots.flatMap((s, i) => (s.onBeat ? [i] : []))).toEqual([0, 2, 4, 6]);
    expect(slots.map((s) => s.beat)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(slots.map((s) => s.symbol).join('')).toBe('DDUUDUDU');
    expect(durationSec).toBe(4);
  });

  it('padrão de tamanho ímpar completa o último tempo com pausa', () => {
    const { slots, durationSec } = batidaSchedule(parseStrumPattern('DUDUDUD')!, { bpm: 120 });
    expect(slots).toHaveLength(8);
    expect(slots[7]!.symbol).toBe('.');
    expect(durationSec).toBe(2);
  });
});
