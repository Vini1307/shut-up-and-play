import { describe, expect, it } from 'vitest';
import { getTuning, type Voicing } from '../../../src/theory';
import { strumSchedule, voicingMidis } from '../../../src/audio/schedule';

const am: Voicing = {
  frets: [null, 0, 2, 2, 1, 0],
  fingers: [null, 0, 2, 3, 1, 0],
  baseFret: 1,
  degrees: [null, '5', '1', '5', 'b3', '5'],
};

describe('voicingMidis', () => {
  it('Lá menor na afinação padrão', () => {
    expect(voicingMidis(am, getTuning('padrao')!)).toEqual([null, 45, 52, 57, 60, 64]);
  });
});

describe('strumSchedule', () => {
  const midis = voicingMidis(am, getTuning('padrao')!);
  it('down: cordas 1→5, 0..100ms, sem a corda abafada', () => {
    const ev = strumSchedule(midis, 'down', 25);
    expect(ev.map((e) => e.stringIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(ev.map((e) => e.offsetMs)).toEqual([0, 25, 50, 75, 100]);
    expect(ev.map((e) => e.midi)).toEqual([45, 52, 57, 60, 64]);
  });
  it('up: cordas 5→1, primeiro offset 0', () => {
    const ev = strumSchedule(midis, 'up', 25);
    expect(ev.map((e) => e.stringIndex)).toEqual([5, 4, 3, 2, 1]);
    expect(ev.map((e) => e.offsetMs)).toEqual([0, 25, 50, 75, 100]);
  });
  it('spreadMs padrão é 25', () => {
    expect(strumSchedule(midis, 'down').map((e) => e.offsetMs)).toEqual([0, 25, 50, 75, 100]);
  });
  it('vazio ou tudo null devolve []', () => {
    expect(strumSchedule([], 'down')).toEqual([]);
    expect(strumSchedule([null, null], 'up')).toEqual([]);
  });
});
