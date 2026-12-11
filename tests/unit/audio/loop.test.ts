import { describe, expect, it } from 'vitest';
import { progressionSchedule } from '../../../src/audio/loop';

describe('progressionSchedule', () => {
  it('um evento por tempo, acento no tempo 1 de cada compasso', () => {
    const { beats, durationSec } = progressionSchedule([['I'], ['V']], {
      bpm: 120,
    });
    expect(beats).toHaveLength(8);
    expect(beats.map((b) => b.timeSec)).toEqual([
      0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5,
    ]);
    expect(beats.flatMap((b, i) => (b.accent ? [i] : []))).toEqual([0, 4]);
    expect(beats.map((b) => b.barIndex)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(durationSec).toBe(4);
  });

  it('compasso dividido: metade dos tempos para cada acorde', () => {
    const { beats } = progressionSchedule([['vi7', 'v7']], { bpm: 60 });
    expect(beats.map((b) => b.chordIndex)).toEqual([0, 0, 1, 1]);
  });

  it('respeita beatsPerBar', () => {
    const { beats, durationSec } = progressionSchedule([['I']], {
      bpm: 60,
      beatsPerBar: 3,
    });
    expect(beats.map((b) => b.beat)).toEqual([0, 1, 2]);
    expect(durationSec).toBe(3);
  });
});
