import { afterEach, describe, expect, it, vi } from 'vitest';
import type { strumSchedule } from '../../../src/audio/schedule';
import { midiToFreq } from '../../../src/theory/pitch';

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

type SamplerOpts = {
  urls: Record<string, string>;
  baseUrl: string;
  onload?: () => void;
  onerror?: (e: Error) => void;
};
type Attack = { freq: unknown; dur: number; time: number; vel: number };

/** Tone falso: um Sampler que conta ataques; `start` e o carregamento podem ser trocados por teste. */
function mockTone(
  start: () => Promise<void>,
  opts: { samplerThrows?: boolean; loadError?: boolean; neverLoads?: boolean; now?: number } = {},
) {
  const attacks: Attack[] = [];
  const draws: { time: number; cb: () => void }[] = [];
  const created: SamplerOpts[] = [];
  vi.doMock('tone', () => {
    class Sampler {
      volume = { value: 0 };
      constructor(o: SamplerOpts) {
        if (opts.samplerThrows) throw new Error('sem AudioContext');
        created.push(o);
        if (opts.neverLoads) return;
        queueMicrotask(() => (opts.loadError ? o.onerror?.(new Error('404')) : o.onload?.()));
      }
      toDestination() {
        return this;
      }
      triggerAttackRelease(freq: unknown, dur: number, time: number, vel: number) {
        attacks.push({ freq, dur, time, vel });
      }
    }
    return {
      start,
      now: () => opts.now ?? 0,
      Sampler,
      Frequency: (midi: number, unit: string) => ({ toFrequency: () => ({ midi, unit }) }),
      getDraw: () => ({ schedule: (cb: () => void, time: number) => draws.push({ time, cb }) }),
    };
  });
  return { attacks, draws, created };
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

  it('agenda um ataque por evento com velocidade decrescente e chama onNote', async () => {
    vi.resetModules();
    const start = vi.fn(async () => {});
    const { attacks, draws } = mockTone(start, { now: 10 });
    const { playStrum } = await import('../../../src/audio/engine');
    const onNote = vi.fn();
    expect(await playStrum(events, { onNote })).toEqual({ ok: true });
    expect(start).toHaveBeenCalledOnce();
    expect(attacks).toHaveLength(3);
    expect(attacks.map((a) => a.time)).toEqual([10, 10.025, 10.05]);
    expect(attacks.map((a) => a.freq)).toEqual([45, 52, 57].map((m) => midiToFreq(m, 440)));
    expect(attacks.every((a) => a.dur === 2.5)).toBe(true);
    const vel = attacks.map((a) => a.vel);
    expect(vel.every((v) => v > 0.7 && v <= 0.95)).toBe(true);
    expect(vel[2]!).toBeLessThan(vel[0]!);
    expect(draws.map((d) => d.time)).toEqual([10, 10.025, 10.05]);
    draws.forEach((d) => d.cb());
    expect(onNote.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
  });

  it('a4 muda a frequência da nota; sem a4 vale 440', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {});
    const { playStrum } = await import('../../../src/audio/engine');
    const a4Event = [{ midi: 69, stringIndex: 0, offsetMs: 0 }];
    await playStrum(a4Event, { a4: 432 });
    await playStrum(a4Event);
    expect(attacks.map((a) => a.freq)).toEqual([432, 440]);
  });

  it('usa um só Sampler com as amostras de violão sob o base path', async () => {
    vi.resetModules();
    const { created } = mockTone(async () => {});
    const { playStrum } = await import('../../../src/audio/engine');
    await playStrum(events);
    await playStrum(events);
    expect(created).toHaveLength(1);
    const opts = created[0]!;
    expect(opts.baseUrl).toBe('/shut-up-and-play/samples/violao/');
    expect(Object.keys(opts.urls)).toHaveLength(13);
    expect(opts.urls['G#2']).toBe('Gs2.mp3');
    expect(opts.urls.D5).toBe('D5.mp3');
  });

  it('preloadAudio (ocioso) não baixa amostras; preloadSamples (intenção) baixa, sem tocar', async () => {
    vi.resetModules();
    const { created, attacks } = mockTone(async () => {});
    const { preloadAudio, preloadSamples } = await import('../../../src/audio/engine');
    await preloadAudio();
    expect(created).toHaveLength(0);
    await preloadSamples();
    expect(created).toHaveLength(1);
    expect(attacks).toEqual([]);
  });

  it('no primeiro toque, start() roda síncrono e a batida espera as amostras', async () => {
    vi.resetModules();
    const start = vi.fn(async () => {});
    const { attacks, created } = mockTone(start);
    const { playStrum, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const p = playStrum(events);
    expect(start).toHaveBeenCalledOnce();
    expect(created).toHaveLength(1);
    expect(attacks).toEqual([]);
    await expect(p).resolves.toEqual({ ok: true });
    expect(attacks).toHaveLength(events.length);
  });

  it('falha ao carregar as amostras vira load-failed e a próxima tentativa recria o Sampler', async () => {
    vi.resetModules();
    const { attacks, created } = mockTone(async () => {}, { loadError: true });
    const { playStrum } = await import('../../../src/audio/engine');
    await expect(playStrum(events)).resolves.toEqual(FAILED);
    await expect(playStrum(events)).resolves.toEqual(FAILED);
    expect(created).toHaveLength(2);
    expect(attacks).toEqual([]);
  });

  it('amostras que nunca terminam de baixar viram load-failed depois do prazo', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    mockTone(async () => {}, { neverLoads: true });
    const { playStrum, SAMPLES_TIMEOUT_MS } = await import('../../../src/audio/engine');
    let result: unknown = null;
    void playStrum(events).then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(SAMPLES_TIMEOUT_MS - 1);
    expect(result).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual(FAILED);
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

  it('criar o Sampler lançando vira load-failed', async () => {
    vi.resetModules();
    mockTone(async () => {}, { samplerThrows: true });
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
