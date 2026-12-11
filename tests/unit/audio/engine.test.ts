import { afterEach, describe, expect, it, vi } from 'vitest';
import type { strumSchedule } from '../../../src/audio/schedule';

type Events = ReturnType<typeof strumSchedule>;
const events: Events = [
  { midi: 45, stringIndex: 1, offsetMs: 0 },
  { midi: 52, stringIndex: 2, offsetMs: 25 },
  { midi: 57, stringIndex: 3, offsetMs: 50 },
];

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('tone');
});

describe('playStrum', () => {
  it('resolve load-failed sem lançar quando tone falha', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('boom');
    });
    const { playStrum } = await import('../../../src/audio/engine');
    await expect(playStrum(events)).resolves.toEqual({ ok: false, reason: 'load-failed' });
  });

  it('agenda um ataque por evento e chama onNote nos tempos certos', async () => {
    vi.resetModules();
    const attacks: { string: number; freq: unknown; time: number }[] = [];
    const draws: { time: number; cb: () => void }[] = [];
    let created = 0;
    const start = vi.fn(async () => {});
    vi.doMock('tone', () => {
      class PluckSynth {
        id = created++;
        volume = { value: 0 };
        toDestination() {
          return this;
        }
        triggerAttack(freq: unknown, time: number) {
          attacks.push({ string: this.id, freq, time });
        }
      }
      return {
        start,
        now: () => 10,
        PluckSynth,
        Frequency: (midi: number, unit: string) => ({ toFrequency: () => ({ midi, unit }) }),
        getDraw: () => ({
          schedule: (cb: () => void, time: number) => draws.push({ time, cb }),
        }),
      };
    });
    const { playStrum } = await import('../../../src/audio/engine');
    const onNote = vi.fn();
    const res = await playStrum(events, { onNote });
    expect(res).toEqual({ ok: true });
    expect(start).toHaveBeenCalledOnce();
    expect(attacks).toHaveLength(3);
    expect(attacks.map((a) => a.time)).toEqual([10, 10.025, 10.05]);
    expect(attacks.map((a) => a.freq)).toEqual([
      { midi: 45, unit: 'midi' },
      { midi: 52, unit: 'midi' },
      { midi: 57, unit: 'midi' },
    ]);
    expect(draws.map((d) => d.time)).toEqual([10, 10.025, 10.05]);
    draws.forEach((d) => d.cb());
    expect(onNote.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
  });
});
