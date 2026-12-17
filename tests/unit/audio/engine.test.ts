import { afterEach, describe, expect, it, vi } from 'vitest';
import type { strumSchedule } from '../../../src/audio/schedule';
import { parseTab, tabSteps, type TabStep } from '../../../src/tab';
import { getTuning } from '../../../src/theory';

const std = getTuning('padrao')!;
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
type PartLike = {
  cb: (time: number, v: unknown) => void;
  events: [number, unknown][];
  loop: boolean;
  loopEnd: number;
  disposed: boolean;
};
type GainLike = { initial?: number | undefined; dest: unknown; disposed: boolean; gain: { linearRampTo: ReturnType<typeof vi.fn> } };
const SAMPLER_OUT = 'saída do Sampler';
type Attack = { freq: unknown; dur: number; time: number; vel: number };

/** Tone falso: um Sampler que conta ataques; `start` e o carregamento podem ser trocados por teste. */
function mockTone(
  start: () => Promise<void>,
  opts: {
    samplerThrows?: boolean;
    loadError?: boolean;
    neverLoads?: boolean;
    now?: number;
  } = {},
) {
  const attacks: Attack[] = [];
  const draws: { time: number; cb: () => void }[] = [];
  const created: SamplerOpts[] = [];
  const parts: PartLike[] = [];
  const synths: unknown[] = [];
  const clicks: { freq: number; dur: number; time: number }[] = [];
  const transport = { start: vi.fn(), stop: vi.fn() };
  /** Saída em que cada ataque foi ligado, na ordem de `attacks`. */
  const outputs: unknown[] = [];
  const buses: GainLike[] = [];
  vi.doMock('tone', () => {
    class Gain {
      dest: unknown = null;
      disposed = false;
      gain = { linearRampTo: vi.fn() };
      constructor(public initial?: number) {
        buses.push(this);
      }
      connect(dest: unknown) {
        this.dest = dest;
        return this;
      }
      dispose() {
        this.disposed = true;
        return this;
      }
    }
    class Sampler {
      volume = { value: 0 };
      output: unknown = SAMPLER_OUT;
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
        outputs.push(this.output);
      }
    }
    class Synth {
      envelope = { release: 0.03 };
      constructor(o: unknown) {
        synths.push(o);
      }
      toDestination() {
        return this;
      }
      triggerAttackRelease(freq: number, dur: number, time: number) {
        clicks.push({ freq, dur, time });
      }
    }
    class Part {
      loop = false;
      loopEnd = 0;
      disposed = false;
      constructor(
        public cb: (time: number, v: unknown) => void,
        public events: [number, unknown][],
      ) {
        parts.push(this);
      }
      start() {
        return this;
      }
      stop() {
        return this;
      }
      dispose() {
        this.disposed = true;
        return this;
      }
    }
    return {
      start,
      getTransport: () => transport,
      Part,
      Synth,
      now: () => opts.now ?? 0,
      immediate: () => (opts.now ?? 0) - 0.1,
      Gain,
      Sampler,
      Frequency: (midi: number, unit: string) => ({
        toFrequency: () => ({ midi, unit }),
      }),
      getDraw: () => ({
        schedule: (cb: () => void, time: number) => draws.push({ time, cb }),
      }),
    };
  });
  return { attacks, draws, created, parts, synths, clicks, transport, outputs, buses };
}

const FAILED = { ok: false, reason: 'load-failed' };

describe('playStrum', () => {
  it('resolve load-failed sem lançar quando tone falha', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('boom');
    });
    const { playStrum } = await import('../../../src/audio/engine');
    await expect(playStrum(events)).resolves.toEqual({
      ok: false,
      reason: 'load-failed',
    });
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
    const { playStrum, preloadAudio, START_TIMEOUT_MS } = await import('../../../src/audio/engine');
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

  it('com `signal`: abortar cala o que soa, sem tocar no resto, e os toques seguidos dividem a saída', async () => {
    vi.resetModules();
    const { attacks, outputs, buses, draws } = mockTone(async () => {}, { now: 10 });
    const { playStrum } = await import('../../../src/audio/engine');
    const stop = new AbortController();
    const onNote = vi.fn();
    await playStrum(events, { signal: stop.signal, onNote });
    await playStrum(events, { signal: stop.signal });
    expect(buses).toHaveLength(1);
    await playStrum(events);
    expect(attacks).toHaveLength(9);
    expect(outputs).toEqual([...Array(6).fill(buses[0]), ...Array(3).fill(SAMPLER_OUT)]);
    draws[0]!.cb();
    stop.abort();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
    draws.slice(1).forEach((d) => d.cb());
    expect(onNote.mock.calls).toEqual([[1]]);
    // sinal novo: saída nova
    await playStrum(events, { signal: new AbortController().signal });
    expect(buses).toHaveLength(2);
    expect(outputs.slice(9)).toEqual(Array(3).fill(buses[1]));
  });

  it('com `signal`: calado antes de carregar, não toca, e o pedido seguinte não fica preso nele', async () => {
    vi.resetModules();
    let release!: () => void;
    const { attacks } = mockTone(() => new Promise<void>((r) => (release = r)));
    const { playStrum, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const stop = new AbortController();
    const a = playStrum(events, { signal: stop.signal });
    const releaseA = release;
    stop.abort();
    const b = playStrum([events[0]!]);
    expect(b).not.toBe(a);
    releaseA();
    release();
    await expect(Promise.all([a, b])).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(attacks.map((x) => x.freq)).toEqual([midiToFreq(45, 440)]);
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

describe('loop da progressão', () => {
  const cycle = {
    beats: [
      {
        timeSec: 0,
        barIndex: 0,
        chordIndex: 0 as const,
        beat: 0,
        accent: true,
      },
      {
        timeSec: 0.5,
        barIndex: 0,
        chordIndex: 0 as const,
        beat: 1,
        accent: false,
      },
    ],
    durationSec: 1,
  };
  const strums = [[events]];

  it('startLoop inicia o Transport uma vez, em loop, e toca batida + clique a cada tempo', async () => {
    vi.resetModules();
    const { attacks, draws, parts, clicks, transport, synths } = mockTone(async () => {}, {
      now: 0,
    });
    const { startLoop, isLooping } = await import('../../../src/audio/engine');
    const onBeat = vi.fn();
    expect(await startLoop(cycle, strums, { onBeat })).toEqual({ ok: true });
    expect(transport.start).toHaveBeenCalledOnce();
    expect(isLooping()).toBe(true);
    expect(parts).toHaveLength(1);
    expect(parts[0]!.loop).toBe(true);
    expect(parts[0]!.loopEnd).toBe(1);
    expect(synths).toHaveLength(1);
    parts[0]!.events.forEach(([t, v]) => parts[0]!.cb(5 + t, v));
    expect(attacks).toHaveLength(events.length * 2);
    expect(attacks.slice(0, 3).map((a) => a.time)).toEqual([5, 5.025, 5.05]);
    expect(clicks.map((c) => c.freq)).toEqual([1500, 1000]);
    expect(clicks.map((c) => c.time)).toEqual([5, 5.5]);
    draws.forEach((d) => d.cb());
    expect(onBeat.mock.calls.map((c) => c[0].beat)).toEqual([0, 1]);
  });

  it('segundo startLoop descarta a Part anterior e deixa uma só ativa', async () => {
    vi.resetModules();
    const { parts } = mockTone(async () => {});
    const { startLoop } = await import('../../../src/audio/engine');
    await startLoop(cycle, strums);
    await startLoop(cycle, strums);
    expect(parts).toHaveLength(2);
    expect(parts[0]!.disposed).toBe(true);
    expect(parts.filter((p) => !p.disposed)).toHaveLength(1);
  });

  it('stopLoop para o Transport, descarta a Part e isLooping vira false', async () => {
    vi.resetModules();
    const { parts, transport } = mockTone(async () => {});
    const { startLoop, stopLoop, isLooping } = await import('../../../src/audio/engine');
    await startLoop(cycle, strums);
    stopLoop();
    expect(transport.stop).toHaveBeenCalled();
    expect(parts[0]!.disposed).toBe(true);
    expect(isLooping()).toBe(false);
  });

  it('stopLoop durante o carregamento das amostras cancela o startLoop pendente', async () => {
    vi.resetModules();
    const { created, parts, transport } = mockTone(async () => {}, { neverLoads: true });
    const { startLoop, stopLoop, isLooping } = await import('../../../src/audio/engine');
    const p = startLoop(cycle, strums);
    await vi.waitFor(() => expect(created).toHaveLength(1));
    stopLoop();
    created[0]!.onload?.();
    await expect(p).resolves.toEqual({ ok: true });
    expect(parts).toHaveLength(0);
    expect(transport.start).not.toHaveBeenCalled();
    expect(isLooping()).toBe(false);
  });

  it('um startLoop antigo que termina por último não instala o ciclo velho', async () => {
    vi.resetModules();
    let release!: () => void;
    const start = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>((r) => (release = r)))
      .mockImplementation(async () => {});
    const { parts, transport } = mockTone(start);
    const { startLoop, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const first = startLoop({ ...cycle, durationSec: 1 }, strums);
    const second = startLoop({ ...cycle, durationSec: 2 }, strums);
    await second;
    release();
    await first;
    expect(parts).toHaveLength(1);
    expect(parts[0]!.loopEnd).toBe(2);
    expect(parts[0]!.disposed).toBe(false);
    expect(transport.start).toHaveBeenCalledOnce();
  });

  it('startLoop com tone falhando resolve load-failed', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('boom');
    });
    const { startLoop, isLooping } = await import('../../../src/audio/engine');
    await expect(startLoop(cycle, strums)).resolves.toEqual(FAILED);
    expect(isLooping()).toBe(false);
  });
});

describe('batida com clique', () => {
  // D, U, x e pausa num tempo e meio; o clique cai nas colcheias pares
  const cycle = {
    slots: [
      { timeSec: 0, symbol: 'D' as const, beat: 0, onBeat: true },
      { timeSec: 0.25, symbol: 'U' as const, beat: 0, onBeat: false },
      { timeSec: 0.5, symbol: 'x' as const, beat: 1, onBeat: true },
      { timeSec: 0.75, symbol: '.' as const, beat: 1, onBeat: false },
    ],
    durationSec: 1,
  };
  const opts = { chord: 'Em', tuningId: 'padrao' as const };
  // Em na afinação padrão: 0 2 2 0 0 0 → seis cordas soando
  const EM = [40, 47, 52, 55, 59, 64];

  it('toca D para baixo, U para cima, x curto, pausa calada, e clica nos tempos', async () => {
    vi.resetModules();
    const { attacks, parts, clicks, draws, transport } = mockTone(async () => {});
    const { startBatida, isLooping } = await import('../../../src/audio/engine');
    const onSlot = vi.fn();
    expect(await startBatida(cycle, { ...opts, onSlot })).toEqual({ ok: true });
    expect(transport.start).toHaveBeenCalledOnce();
    expect(isLooping()).toBe(true);
    expect(parts).toHaveLength(1);
    expect(parts[0]!.loop).toBe(true);
    expect(parts[0]!.loopEnd).toBe(1);
    parts[0]!.events.forEach(([t, v]) => parts[0]!.cb(10 + t, v));
    const midis = attacks.map((a) => (a.freq as { midi: number }).midi);
    expect(midis.slice(0, 6)).toEqual(EM);
    expect(midis.slice(6, 12)).toEqual([...EM].reverse());
    expect(midis.slice(12)).toEqual(EM);
    expect(attacks).toHaveLength(18);
    expect(attacks.slice(12).every((a) => a.dur <= 0.05)).toBe(true);
    expect(attacks.slice(0, 12).every((a) => a.dur > 0.05)).toBe(true);
    expect(attacks[0]!.time).toBe(10);
    expect(attacks[6]!.time).toBe(10.25);
    expect(clicks.map((c) => c.time)).toEqual([10, 10.5]);
    draws.forEach((d) => d.cb());
    expect(onSlot.mock.calls.map((c) => c[0])).toEqual([0, 1, 2, 3]);
  });

  it('startBatida duas vezes deixa uma Part só', async () => {
    vi.resetModules();
    const { parts } = mockTone(async () => {});
    const { startBatida } = await import('../../../src/audio/engine');
    await startBatida(cycle, opts);
    await startBatida(cycle, opts);
    expect(parts.filter((p) => !p.disposed)).toHaveLength(1);
    expect(parts[0]!.disposed).toBe(true);
  });

  it('startBatida e startLoop dividem o ciclo: um descarta a Part do outro', async () => {
    vi.resetModules();
    const { parts } = mockTone(async () => {});
    const { startBatida, startLoop } = await import('../../../src/audio/engine');
    await startBatida(cycle, opts);
    await startLoop({ beats: [], durationSec: 1 }, []);
    expect(parts[0]!.disposed).toBe(true);
    await startBatida(cycle, opts);
    expect(parts[1]!.disposed).toBe(true);
    expect(parts.filter((p) => !p.disposed)).toHaveLength(1);
  });

  it('stopBatida para o Transport e descarta a Part', async () => {
    vi.resetModules();
    const { parts, transport } = mockTone(async () => {});
    const { startBatida, stopBatida, isLooping } = await import('../../../src/audio/engine');
    await startBatida(cycle, opts);
    stopBatida();
    expect(transport.stop).toHaveBeenCalled();
    expect(parts[0]!.disposed).toBe(true);
    expect(isLooping()).toBe(false);
  });

  it('stopBatida não derruba o loop do montador, nem stopLoop a batida', async () => {
    vi.resetModules();
    const { parts } = mockTone(async () => {});
    const { startBatida, startLoop, stopBatida, stopLoop } = await import('../../../src/audio/engine');
    await startLoop({ beats: [], durationSec: 1 }, []);
    stopBatida();
    expect(parts[0]!.disposed).toBe(false);
    await startBatida(cycle, opts);
    stopLoop();
    expect(parts[1]!.disposed).toBe(false);
  });

  it('acorde sem digitação ainda toca o clique', async () => {
    vi.resetModules();
    const { attacks, parts, clicks } = mockTone(async () => {});
    const { startBatida } = await import('../../../src/audio/engine');
    await startBatida(cycle, { ...opts, chord: 'não é acorde' });
    parts[0]!.events.forEach(([t, v]) => parts[0]!.cb(t, v));
    expect(attacks).toEqual([]);
    expect(clicks).toHaveLength(2);
  });
});

describe('playNotes', () => {
  it("'sequence' agenda uma nota a cada 0,7 s, no mesmo Sampler", async () => {
    vi.resetModules();
    const { attacks, created } = mockTone(async () => {}, { now: 10 });
    const { playNotes, playStrum } = await import('../../../src/audio/engine');
    expect(await playNotes([60, 64], 'sequence')).toEqual({ ok: true });
    expect(attacks.map((a) => a.time)).toEqual([10, 10.7]);
    expect(attacks.map((a) => a.freq)).toEqual([60, 64].map((m) => midiToFreq(m, 440)));
    await playStrum(events);
    expect(created).toHaveLength(1);
  });

  it('gapMs muda o espaço entre as notas', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 1 });
    const { playNotes } = await import('../../../src/audio/engine');
    await playNotes([60, 64, 67], 'sequence', { gapMs: 500 });
    expect(attacks.map((a) => a.time)).toEqual([1, 1.5, 2]);
  });

  it('onNote é chamado no horário de cada nota, com o índice', async () => {
    vi.resetModules();
    const { draws } = mockTone(async () => {}, { now: 2 });
    const { playNotes } = await import('../../../src/audio/engine');
    const onNote = vi.fn();
    expect(await playNotes([60, 62, 64], 'sequence', { gapMs: 300, onNote })).toEqual({ ok: true });
    expect(draws.map((d) => d.time)).toEqual([2, 2.3, 2.6]);
    draws.forEach((d) => d.cb());
    expect(onNote.mock.calls.map((c) => c[0])).toEqual([0, 1, 2]);
  });

  it('sem onNote não agenda nada na tela', async () => {
    vi.resetModules();
    const { draws } = mockTone(async () => {});
    const { playNotes } = await import('../../../src/audio/engine');
    await playNotes([60, 62], 'sequence');
    expect(draws).toEqual([]);
  });

  it("'together' agenda as notas no mesmo instante", async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 3 });
    const { playNotes } = await import('../../../src/audio/engine');
    expect(await playNotes([48, 52, 55], 'together')).toEqual({ ok: true });
    expect(attacks.map((a) => a.time)).toEqual([3, 3, 3]);
  });

  it('falha ao carregar o Tone resolve load-failed, sem rejeitar', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('boom');
    });
    const { playNotes } = await import('../../../src/audio/engine');
    await expect(playNotes([60, 64], 'sequence')).resolves.toEqual(FAILED);
  });

  it('amostras que não carregam viram load-failed', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { loadError: true });
    const { playNotes } = await import('../../../src/audio/engine');
    await expect(playNotes([60], 'together')).resolves.toEqual(FAILED);
    expect(attacks).toEqual([]);
  });

  it('um segundo pedido durante o carregamento recebe a mesma promessa', async () => {
    vi.resetModules();
    let release!: () => void;
    const start = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { attacks } = mockTone(start);
    const { playNotes, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const a = playNotes([60, 64], 'sequence');
    const b = playNotes([60, 64], 'sequence');
    expect(b).toBe(a);
    release();
    await expect(a).resolves.toEqual({ ok: true });
    expect(attacks).toHaveLength(2);
    start.mockImplementation(async () => {});
    await expect(playNotes([60], 'together')).resolves.toEqual({ ok: true });
    expect(attacks).toHaveLength(3);
  });
});

describe('playNotes em playExclusive', () => {
  async function setup(start: () => Promise<void> = async () => {}) {
    vi.resetModules();
    const mock = mockTone(start, { now: 10 });
    const engine = await import('../../../src/audio/engine');
    const { playExclusive } = await import('../../../src/audio/exclusive');
    const play = (midis: number[]) => playExclusive(() => engine.playNotes(midis, 'sequence'));
    return { ...mock, ...engine, play };
  }

  it('cada som sai por um bus próprio; o novo cala o anterior, com a nota ainda não começada', async () => {
    const { play, buses, outputs, attacks } = await setup();
    await play([60, 64]).result;
    expect(attacks.map((a) => a.time)).toEqual([10, 10.7]);
    expect(buses).toHaveLength(1);
    expect(buses[0]!.dest).toBe(SAMPLER_OUT);
    // as duas notas, a que soa e a futura, só chegam à saída por este bus
    expect(outputs).toEqual([buses[0], buses[0]]);
    expect(buses[0]!.gain.linearRampTo).not.toHaveBeenCalled();
    vi.useFakeTimers();
    const second = play([62, 65]);
    // calado já no pedido, antes de o som novo carregar, e sem a antecedência do `now()`
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
    vi.advanceTimersByTime(100);
    expect(buses[0]!.disposed).toBe(true);
    vi.useRealTimers();
    expect(await second.result).toEqual({ ok: true });
    expect(outputs.slice(2)).toEqual([buses[1], buses[1]]);
    expect(buses[1]!.disposed).toBe(false);
    expect(buses[1]!.gain.linearRampTo).not.toHaveBeenCalled();
  });

  it('calado enquanto carrega, não agenda nada', async () => {
    let release!: () => void;
    const { play, attacks, buses, preloadAudio } = await setup(() => new Promise<void>((r) => (release = r)));
    await preloadAudio();
    const sound = play([60, 64]);
    sound.silence();
    release();
    expect(await sound.result).toEqual({ ok: true });
    expect(attacks).toEqual([]);
    expect(buses).toEqual([]);
  });

  it('`silence` de um som já substituído não cala o novo', async () => {
    const { play, buses } = await setup();
    const first = play([60]);
    await first.result;
    await play([62]).result;
    first.silence();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledTimes(1);
    expect(buses[1]!.gain.linearRampTo).not.toHaveBeenCalled();
  });

  it('nota calada não chama onNote', async () => {
    const { draws, playNotes } = await setup();
    const { playExclusive } = await import('../../../src/audio/exclusive');
    const onNote = vi.fn();
    const sound = playExclusive(() => playNotes([60, 64], 'sequence', { onNote }));
    await sound.result;
    draws[0]!.cb();
    sound.silence();
    draws[1]!.cb();
    expect(onNote.mock.calls).toEqual([[0]]);
  });

  it('quem não pede exclusividade toca direto no Sampler, sem bus, e um som exclusivo não o cala', async () => {
    const { play, playNotes, playStrum, outputs, buses } = await setup();
    await play([60]).result;
    await playNotes([62, 64], 'sequence');
    await playStrum(events);
    expect(outputs.slice(1)).toEqual(Array(5).fill(SAMPLER_OUT));
    expect(buses).toHaveLength(1);
  });
});

describe('playChords', () => {
  const A7 = [45, 52, 55, 61];
  const D7 = [50, 57, 60, 66];

  async function setup(start: () => Promise<void> = async () => {}) {
    vi.resetModules();
    const mock = mockTone(start, { now: 10 });
    const engine = await import('../../../src/audio/engine');
    const { playExclusive } = await import('../../../src/audio/exclusive');
    return { ...mock, ...engine, playExclusive };
  }

  it('um acorde a cada gapMs, notas juntas, e cada acorde solta quando o próximo entra', async () => {
    const { playChords, attacks } = await setup();
    expect(await playChords([A7, A7, D7], { gapMs: 1200 })).toEqual({ ok: true });
    expect(attacks.map((a) => a.freq)).toEqual([...A7, ...A7, ...D7].map((m) => midiToFreq(m, 440)));
    attacks.forEach((a, i) => {
      const chord = Math.floor(i / 4);
      expect(a.time).toBeCloseTo(10 + chord * 1.2);
      if (chord < 2) expect(a.dur).toBeCloseTo(1.2);
    });
    // nenhuma nota soa mais forte que a outra; o último acorde não tem próximo e soa inteiro
    expect(new Set(attacks.map((a) => a.vel)).size).toBe(1);
    expect(attacks.at(-1)!.dur).toBe(2.5);
  });

  it('com espaço maior que a nota, a duração é a da nota', async () => {
    const { playChords, attacks } = await setup();
    await playChords([[45], [50]], { gapMs: 4000 });
    expect(attacks.map((a) => a.dur)).toEqual([2.5, 2.5]);
  });

  it('divide a fila com playNotes: pedido durante o carregamento recebe a mesma promessa', async () => {
    let release!: () => void;
    const { playChords, playNotes, preloadAudio, attacks } = await setup(
      () => new Promise<void>((r) => (release = r)),
    );
    await preloadAudio();
    const a = playChords([A7, D7], { gapMs: 1200 });
    expect(playChords([D7], { gapMs: 1200 })).toBe(a);
    expect(playNotes([60], 'sequence')).toBe(a);
    release();
    await a;
    expect(attacks).toHaveLength(8);
    const b = playNotes([60], 'sequence');
    expect(b).not.toBe(a);
    expect(playChords([A7], { gapMs: 1200 })).toBe(b);
    release();
    await b;
    expect(attacks).toHaveLength(9);
  });

  it('em playExclusive, calar corta os acordes que faltam', async () => {
    const { playChords, playExclusive, outputs, buses } = await setup();
    const sound = playExclusive(() => playChords([A7, D7], { gapMs: 1200 }));
    await sound.result;
    // todos os acordes, também os que ainda não começaram, só saem por este bus
    expect(buses).toHaveLength(1);
    expect(outputs).toEqual(Array(8).fill(buses[0]));
    sound.silence();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
  });

  it('calado enquanto carrega, não agenda nada', async () => {
    let release!: () => void;
    const { playChords, playExclusive, preloadAudio, attacks } = await setup(
      () => new Promise<void>((r) => (release = r)),
    );
    await preloadAudio();
    const sound = playExclusive(() => playChords([A7, D7], { gapMs: 1200 }));
    sound.silence();
    release();
    expect(await sound.result).toEqual({ ok: true });
    expect(attacks).toEqual([]);
  });

  it('falha de carregamento resolve load-failed, sem rejeitar', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('offline');
    });
    const { playChords } = await import('../../../src/audio/engine');
    await expect(playChords([A7], { gapMs: 1200 })).resolves.toEqual(FAILED);
  });
});

describe('playSteps', () => {
  const step = (midis: number[], column: number, extra: Partial<TabStep> = {}): TabStep => ({
    midis,
    notes: midis.map((midi, k) => ({ midi, string: k + 1, muted: false })),
    short: false,
    tremolo: false,
    column,
    ...extra,
  });

  it('agenda um passo a cada stepMs e chama onStep com a coluna', async () => {
    vi.resetModules();
    const { attacks, draws } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    const onStep = vi.fn();
    const steps = [step([40], 0), step([45], 2), step([50], 3)];
    expect(await playSteps(steps, { stepMs: 250, onStep })).toEqual({ ok: true });
    expect(attacks.map((a) => a.time)).toEqual([0, 0.25, 0.5]);
    expect(attacks.map((a) => a.freq)).toEqual([40, 45, 50].map((m) => midiToFreq(m, 440)));
    expect(draws.map((d) => d.time)).toEqual([0, 0.25, 0.5]);
    draws.forEach((d) => d.cb());
    expect(onStep.mock.calls.map((c) => c[0])).toEqual([0, 2, 3]);
  });

  it('acorde ataca todas as notas no mesmo instante; pausa só avança o tempo', async () => {
    vi.resetModules();
    const { attacks, draws } = mockTone(async () => {}, { now: 1 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps([step([], 0), step([40, 47], 1)], { stepMs: 500, onStep: () => {} });
    expect(attacks.map((a) => a.time)).toEqual([1.5, 1.5]);
    expect(draws.map((d) => d.time)).toEqual([1, 1.5]);
  });

  it('bend agenda a nota de chegada no meio do passo', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps(tabSteps(parseTab('7.3{b 2} 9.3', 6), std), { stepMs: 400 });
    expect(attacks.map((a) => [a.freq, a.time])).toEqual([
      [midiToFreq(62, 440), 0],
      [midiToFreq(64, 440), 0.2],
      [midiToFreq(64, 440), 0.4],
    ]);
    // a nota de partida soa meio passo; a de chegada, até a próxima nota da corda
    expect(attacks.map((a) => a.dur)).toEqual([0.2, expect.closeTo(0.2, 6), 2.5]);
  });

  it('tremolo agenda 4 ataques dentro do passo', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps([step([52], 0, { tremolo: true }), step([52], 1)], { stepMs: 400 });
    expect(attacks.map((a) => a.time)).toEqual([0, 0.1, 0.2, 0.3, 0.4].map((t) => expect.closeTo(t, 6)));
    expect(attacks.slice(0, 4).map((a) => a.dur)).toEqual([0.1, 0.1, 0.1, 0.1]);
  });

  it('short usa a duração curta', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps([step([40], 0, { short: true }), step([40], 1)], { stepMs: 250 });
    expect(attacks[0]!.dur).toBeLessThanOrEqual(0.15);
    expect(attacks[1]!.dur).toBeGreaterThan(1);
  });

  it('a próxima nota na mesma corda corta a anterior; outra corda continua soando', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps(tabSteps(parseTab('(5.3 0.6) 7.3', 6), std), { stepMs: 1000 });
    expect(attacks.map((a) => [a.freq, a.dur])).toEqual([
      [midiToFreq(60, 440), 1],
      [midiToFreq(40, 440), 2.5],
      [midiToFreq(62, 440), 2.5],
    ]);
  });

  it('5.3{h} 7.3: a 1ª nota dura no máximo um passo', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps(tabSteps(parseTab('5.3{h} 7.3', 6), std), { stepMs: 500 });
    expect(attacks[0]!.dur).toBeLessThanOrEqual(0.5);
  });

  it('x é um ataque mais curto e mais fraco que o palm mute', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { now: 0 });
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps(tabSteps(parseTab('x.6 0.5{pm}', 6), std), { stepMs: 250 });
    const [x, pm] = attacks;
    expect(x!.dur).toBeCloseTo(0.03, 6);
    expect(pm!.dur).toBeCloseTo(0.12, 6);
    expect(x!.vel).toBeLessThan(pm!.vel);
  });

  it('sem onStep não agenda nada na tela', async () => {
    vi.resetModules();
    const { draws } = mockTone(async () => {});
    const { playSteps } = await import('../../../src/audio/engine');
    await playSteps([step([40], 0)], { stepMs: 250 });
    expect(draws).toEqual([]);
  });

  it('falha de carregamento resolve load-failed, sem rejeitar', async () => {
    vi.resetModules();
    const { attacks } = mockTone(async () => {}, { loadError: true });
    const { playSteps } = await import('../../../src/audio/engine');
    await expect(playSteps([step([40], 0)], { stepMs: 250 })).resolves.toEqual(FAILED);
    expect(attacks).toEqual([]);
  });

  it('um segundo pedido durante o carregamento recebe a mesma promessa', async () => {
    vi.resetModules();
    let release!: () => void;
    const start = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { attacks } = mockTone(start);
    const { playSteps, preloadAudio } = await import('../../../src/audio/engine');
    await preloadAudio();
    const a = playSteps([step([40], 0)], { stepMs: 250 });
    const b = playSteps([step([40], 0)], { stepMs: 250 });
    expect(b).toBe(a);
    release();
    await expect(a).resolves.toEqual({ ok: true });
    expect(attacks).toHaveLength(1);
  });
});

describe('playSteps com sinal, repetição e pausa abafada', () => {
  const PASS = 8; // 8 passos de 250 ms: 2 s por volta
  const SRC = '(0.6 2.5) r 0.6{pm} 3.6 5.5 r 5.5 3.5';
  const steps = tabSteps(parseTab(SRC, 6), std);

  async function setup(start: () => Promise<void> = async () => {}) {
    vi.resetModules();
    const clock = { now: 10 };
    const mock = mockTone(start, clock);
    const engine = await import('../../../src/audio/engine');
    await engine.preloadAudio();
    return { ...mock, ...engine, clock };
  }
  /** Anda o relógio do áudio e o dos timers juntos. */
  async function advance(clock: { now: number }, seconds: number) {
    for (let t = 0; t < seconds * 10; t++) {
      clock.now += 0.1;
      await vi.advanceTimersByTimeAsync(100);
    }
  }

  it('com sinal, abortar cala o que soa e o que ainda vem, e o destaque para', async () => {
    const { playSteps, buses, outputs, draws } = await setup();
    const stop = new AbortController();
    const onStep = vi.fn();
    await playSteps(steps, { stepMs: 250, signal: stop.signal, onStep });
    expect(buses).toHaveLength(1);
    expect(new Set(outputs)).toEqual(new Set([buses[0]]));
    draws[0]!.cb();
    stop.abort();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
    draws[1]!.cb();
    expect(onStep).toHaveBeenCalledTimes(1);
  });

  it('parado enquanto carrega não toca nada, e o pedido seguinte toca mesmo assim', async () => {
    const release: (() => void)[] = [];
    const { playSteps, attacks } = await setup(() => new Promise<void>((r) => release.push(r)));
    const first = new AbortController();
    const a = playSteps(steps, { stepMs: 250, signal: first.signal });
    first.abort();
    const b = playSteps([steps[2]!], { stepMs: 250, signal: new AbortController().signal });
    expect(b).not.toBe(a);
    release.forEach((r) => r());
    expect(await a).toEqual({ ok: true });
    expect(await b).toEqual({ ok: true });
    expect(attacks).toHaveLength(1);
  });

  it('loop: cada volta começa exatamente onde a outra acaba, sem somar atraso', async () => {
    vi.useFakeTimers();
    const { playSteps, draws, clock } = await setup();
    const stop = new AbortController();
    await playSteps(steps, { stepMs: 250, loop: true, signal: stop.signal, onStep: () => {} });
    await advance(clock, 61);
    expect(draws.length).toBeGreaterThanOrEqual(31 * PASS);
    draws.forEach((d, i) => expect(d.time).toBeCloseTo(10 + i * 0.25, 6));
    // sempre há som agendado à frente, e nunca a fila inteira
    expect(draws.at(-1)!.time).toBeGreaterThan(clock.now + 1);
    expect(draws.at(-1)!.time).toBeLessThan(clock.now + 5);
    stop.abort();
    const before = draws.length;
    await advance(clock, 10);
    expect(draws).toHaveLength(before);
  });

  it('loop: timer atrasado pula voltas perdidas e volta na grade, sem tocar tudo de uma vez', async () => {
    vi.useFakeTimers();
    const { playSteps, draws, clock } = await setup();
    const stop = new AbortController();
    await playSteps(steps, { stepMs: 250, loop: true, signal: stop.signal, onStep: () => {} });
    const before = draws.length;
    clock.now += 21;
    await vi.advanceTimersByTimeAsync(2000);
    const late = draws.slice(before);
    expect(late[0]!.time).toBeGreaterThanOrEqual(clock.now);
    expect((late[0]!.time - 10) / 2).toBeCloseTo(Math.round((late[0]!.time - 10) / 2), 6);
    stop.abort();
  });

  it('loop: o relógio do áudio anda enquanto a volta é montada, e a primeira volta toca mesmo assim', async () => {
    const { playSteps, draws, clock } = await setup();
    const stop = new AbortController();
    let now = clock.now;
    Object.defineProperty(clock, 'now', { get: () => (now += 0.003) });
    await playSteps(steps, { stepMs: 250, loop: true, signal: stop.signal, onStep: () => {} });
    // uma volta tem 2 s: sem a primeira, o som só começaria em 12
    expect(draws[0]!.time).toBeLessThan(10.1);
    stop.abort();
  });

  it('loop: a última nota da corda soa até a primeira da volta seguinte', async () => {
    const { playSteps, attacks } = await setup();
    const stop = new AbortController();
    // corda 5 só no passo 2 de 4: soa até o passo 2 da outra volta
    await playSteps(tabSteps(parseTab('0.6 2.5 0.6 3.6', 6), std), { stepMs: 250, loop: true, signal: stop.signal });
    expect(attacks.slice(0, 4).map((a) => a.dur)).toEqual([0.5, 1, 0.25, 0.25]);
    stop.abort();
  });

  it('com muteRests, a pausa corta todas as cordas; sem, a nota segue soando', async () => {
    const { playSteps, attacks } = await setup();
    const tab = tabSteps(parseTab('(0.6 2.5) r 3.6', 6), std);
    await playSteps(tab, { stepMs: 250, muteRests: true });
    expect(attacks.map((a) => a.dur)).toEqual([0.25, 0.25, 2.5]);
    await playSteps(tab, { stepMs: 250 });
    expect(attacks.slice(3).map((a) => a.dur)).toEqual([0.5, 2.5, 2.5]);
  });
});

describe('canal do Modo Maestro', () => {
  const CHORD = [
    { midi: 48, stringIndex: 1, offsetMs: 0 },
    { midi: 55, stringIndex: 2, offsetMs: 20 },
  ];

  async function setup(start: () => Promise<void> = async () => {}) {
    vi.resetModules();
    const mock = mockTone(start, { now: 10 });
    const engine = await import('../../../src/audio/engine');
    return { ...mock, ...engine };
  }

  it('toca o acorde por um bus próprio, com o volume pedido', async () => {
    const { maestroStrum, attacks, buses, outputs } = await setup();
    expect(await maestroStrum(CHORD, 0.4)).toEqual({ ok: true });
    expect(attacks.map((a) => a.time)).toEqual([10, 10.02]);
    expect(buses).toHaveLength(1);
    expect(buses[0]!.initial).toBe(0.4);
    expect(buses[0]!.dest).toBe(SAMPLER_OUT);
    expect(outputs).toEqual([buses[0], buses[0]]);
  });

  it('limita o volume a 0..1', async () => {
    const { maestroStrum, buses } = await setup();
    await maestroStrum(CHORD, 7);
    await maestroStrum(CHORD, -3);
    await maestroStrum(CHORD, Number.NaN);
    expect(buses.map((b) => b.initial)).toEqual([1, 0, 0]);
  });

  it('acorde novo corta o anterior em 30 ms, sem o `now()` de antecedência', async () => {
    const { maestroStrum, buses } = await setup();
    await maestroStrum(CHORD, 1);
    vi.useFakeTimers();
    await maestroStrum(CHORD, 1);
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
    expect(buses[1]!.gain.linearRampTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(buses[0]!.disposed).toBe(true);
    expect(buses[1]!.disposed).toBe(false);
  });

  it('um acorde do Maestro não corta o som de quem não é do Maestro', async () => {
    const { maestroStrum, playStrum, outputs, buses } = await setup();
    await playStrum(events);
    await maestroStrum(CHORD, 1);
    expect(outputs[0]).toBe(SAMPLER_OUT);
    expect(buses).toHaveLength(1);
    expect(buses[0]!.gain.linearRampTo).not.toHaveBeenCalled();
  });

  it('maestroVolume faz uma rampa curta no acorde que soa e limita a 0..1', async () => {
    const { maestroStrum, maestroVolume, buses } = await setup();
    await maestroStrum(CHORD, 0.5);
    maestroVolume(0.9);
    expect(buses[0]!.gain.linearRampTo).toHaveBeenLastCalledWith(0.9, 0.05, 9.9);
    maestroVolume(4);
    expect(buses[0]!.gain.linearRampTo).toHaveBeenLastCalledWith(1, 0.05, 9.9);
    maestroVolume(-1);
    expect(buses[0]!.gain.linearRampTo).toHaveBeenLastCalledWith(0, 0.05, 9.9);
  });

  it('maestroVolume, maestroSilence e unlockAudio não lançam com o Tone.js ainda não carregado', async () => {
    vi.resetModules();
    const engine = await import('../../../src/audio/engine');
    expect(() => {
      engine.maestroVolume(0.5);
      engine.maestroSilence();
      engine.unlockAudio();
    }).not.toThrow();
  });

  it('maestroSilence cala o acorde que soa; sem acorde, não faz nada', async () => {
    const { maestroStrum, maestroSilence, buses } = await setup();
    maestroSilence();
    await maestroStrum(CHORD, 1);
    vi.useFakeTimers();
    maestroSilence();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, 0.03, 9.9);
    vi.advanceTimersByTime(100);
    expect(buses[0]!.disposed).toBe(true);
    maestroSilence();
    expect(buses[0]!.gain.linearRampTo).toHaveBeenCalledTimes(1);
  });

  it('maestroSilence antes de carregar impede o som', async () => {
    const releases: (() => void)[] = [];
    const { maestroStrum, maestroSilence, attacks, buses, preloadAudio } = await setup(
      () => new Promise<void>((r) => releases.push(r)),
    );
    await preloadAudio();
    const p = maestroStrum(CHORD, 1);
    await vi.waitFor(() => expect(releases).toHaveLength(1));
    maestroSilence();
    releases.forEach((r) => r());
    expect(await p).toEqual({ ok: true });
    expect(attacks).toEqual([]);
    expect(buses).toEqual([]);
  });

  it('enquanto o áudio carrega, vale o pedido mais novo (sem a fila do playStrum)', async () => {
    const releases: (() => void)[] = [];
    const { maestroStrum, attacks, buses, preloadAudio } = await setup(
      () => new Promise<void>((r) => releases.push(r)),
    );
    await preloadAudio();
    const first = maestroStrum([{ midi: 40, stringIndex: 0, offsetMs: 0 }], 0.3);
    const second = maestroStrum([{ midi: 60, stringIndex: 0, offsetMs: 0 }], 0.6);
    await vi.waitFor(() => expect(releases).toHaveLength(2));
    releases.forEach((r) => r());
    expect(await first).toEqual({ ok: true });
    expect(await second).toEqual({ ok: true });
    expect(attacks.map((a) => a.freq)).toEqual([midiToFreq(60, 440)]);
    expect(buses.map((b) => b.initial)).toEqual([0.6]);
  });

  it('maestroVolume durante o carregamento vale para o acorde que ainda vai tocar', async () => {
    const releases: (() => void)[] = [];
    const { maestroStrum, maestroVolume, buses, preloadAudio } = await setup(
      () => new Promise<void>((r) => releases.push(r)),
    );
    await preloadAudio();
    const p = maestroStrum(CHORD, 0.2);
    await vi.waitFor(() => expect(releases).toHaveLength(1));
    maestroVolume(0.9);
    releases.forEach((r) => r());
    expect(await p).toEqual({ ok: true });
    expect(buses.map((b) => b.initial)).toEqual([0.9]);
  });

  it('falha ao carregar vira load-failed, sem lançar', async () => {
    vi.resetModules();
    vi.doMock('tone', () => {
      throw new Error('boom');
    });
    const { maestroStrum } = await import('../../../src/audio/engine');
    await expect(maestroStrum(CHORD, 1)).resolves.toEqual(FAILED);
  });

  it('unlockAudio chama start() de forma síncrona, no gesto, quando o Tone.js já carregou', async () => {
    const start = vi.fn(async () => {});
    const { unlockAudio, preloadAudio } = await setup(start);
    await preloadAudio();
    unlockAudio();
    expect(start).toHaveBeenCalledOnce();
  });

  it('unlockAudio não lança nem rejeita se o start() falhar', async () => {
    const { unlockAudio, preloadAudio } = await setup(async () => {
      throw new Error('negado');
    });
    await preloadAudio();
    expect(() => unlockAudio()).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });
});
