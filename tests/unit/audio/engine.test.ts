import { afterEach, describe, expect, it, vi } from 'vitest';
import type { strumSchedule } from '../../../src/audio/schedule';

type Events = ReturnType<typeof strumSchedule>;
const events: Events = [
  { midi: 45, stringIndex: 1, offsetMs: 0 },
  { midi: 52, stringIndex: 2, offsetMs: 25 },
  { midi: 57, stringIndex: 3, offsetMs: 50 },
];

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
  vi.doUnmock('tone');
});

/** Tone falso: conta ataques; `start` e `PluckSynth` podem ser trocados por teste. */
function mockTone(
  start: () => Promise<void>,
  opts: { synthThrows?: boolean } = {},
): { attacks: number[] } {
  const attacks: number[] = [];
  vi.doMock('tone', () => {
    class PluckSynth {
      volume = { value: 0 };
      constructor() {
        if (opts.synthThrows) throw new Error('sem AudioContext');
      }
      toDestination() {
        return this;
      }
      triggerAttack(_f: unknown, time: number) {
        attacks.push(time);
      }
    }
    return {
      start,
      now: () => 0,
      PluckSynth,
      Frequency: () => ({ toFrequency: () => 440 }),
      getDraw: () => ({ schedule: () => {} }),
    };
  });
  return { attacks };
}

const FAILED = { ok: false, reason: 'load-failed' };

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

  it('start() que rejeita vira load-failed', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {
      throw new Error('NotAllowedError');
    });
    const { playStrum } = await import('../../../src/audio/engine');
    await expect(playStrum(events)).resolves.toEqual(FAILED);
    expect(attacks).toEqual([]);
  });

  it('start() que nunca resolve vira load-failed depois do prazo', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    const { attacks } = mockTone(() => new Promise<void>(() => {}));
    const { playStrum, preloadAudio, START_TIMEOUT_MS } = await import(
      '../../../src/audio/engine'
    );
    await preloadAudio();
    let result: unknown = null;
    void playStrum(events).then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS - 1);
    expect(result).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual(FAILED);
    expect(attacks).toEqual([]);
  });

  it('criar o synth lançando vira load-failed', async () => {
    vi.resetModules();
    mockTone(async () => {}, { synthThrows: true });
    const { playStrum } = await import('../../../src/audio/engine');
    await expect(playStrum(events)).resolves.toEqual(FAILED);
  });

  it('pedidos simultâneos recebem a mesma promessa e agendam uma vez só', async () => {
    vi.resetModules();
    let release!: () => void;
    const start = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { attacks } = mockTone(start);
    const { playStrum, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const a = playStrum(events);
    const b = playStrum(events);
    expect(b).toBe(a);
    release();
    await expect(a).resolves.toEqual({ ok: true });
    expect(start).toHaveBeenCalledOnce();
    expect(attacks).toHaveLength(events.length);
    // terminado o primeiro, um novo toque volta a tocar
    start.mockImplementation(async () => {});
    await expect(playStrum(events)).resolves.toEqual({ ok: true });
    expect(attacks).toHaveLength(events.length * 2);
  });

  it('com o módulo pré-carregado, start() roda de forma síncrona no toque', async () => {
    vi.resetModules();
    const start = vi.fn(async () => {});
    mockTone(start);
    const { playStrum, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const p = playStrum(events);
    expect(start).toHaveBeenCalledOnce(); // antes de qualquer await
    await p;
  });

  it('preloadAudio nunca rejeita, e uma falha deixa tentar de novo', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('offline');
    });
    const { preloadAudio } = await import('../../../src/audio/engine');
    await expect(preloadAudio()).resolves.toBeUndefined();
    await expect(preloadAudio()).resolves.toBeUndefined();
  });
});
