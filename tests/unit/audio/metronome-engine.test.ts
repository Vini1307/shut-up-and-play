import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MetronomeParams } from '../../../src/audio/metronome/params';

const P: MetronomeParams = { bpm: 100, meter: '4/4', subdivision: 1, swing: 50, accents: ['a', 'n', 'n', 'n'] };

interface Repeat {
  id: number;
  cb: (time: number) => void;
  interval: string | number;
  start: string | number | undefined;
}

/** Tone falso: registra o que o motor agenda no Transport. */
function mockTone(gate?: Promise<void>) {
  const repeats: Repeat[] = [];
  const cleared: number[] = [];
  const attacks: { freq: number; time: number; vel: number }[] = [];
  const draws: { time: number; cb: () => void }[] = [];
  let events: { ticks: number; cb: (t: number) => void }[] = [];
  const synths: { disposed: boolean }[] = [];
  const transport = {
    bpm: { value: 120 },
    PPQ: 192,
    start: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(() => {
      events = [];
    }),
    clear: vi.fn((id: number) => cleared.push(id)),
    schedule: vi.fn(),
    scheduleOnce: vi.fn((cb: (t: number) => void, at: string) => {
      events.push({ ticks: parseInt(at, 10), cb });
      return events.length;
    }),
    getTicksAtTime: vi.fn(() => 0),
    scheduleRepeat: vi.fn((cb: (t: number) => void, interval: string | number, start?: string | number) => {
      const id = repeats.length + 1;
      repeats.push({ id, cb, interval, start });
      return id;
    }),
  };
  const toneStart = vi.fn(async () => {});
  vi.doMock('tone', async () => {
    await gate;
    class Synth {
      volume = { value: 0 };
      state = { disposed: false };
      constructor() {
        synths.push(this.state);
      }
      toDestination() {
        return this;
      }
      triggerAttackRelease(freq: number, _d: number, time: number, vel: number) {
        attacks.push({ freq, time, vel });
      }
      dispose() {
        this.state.disposed = true;
      }
    }
    return {
      start: toneStart,
      getTransport: () => transport,
      getDraw: () => ({
        schedule: (cb: () => void, time: number) => draws.push({ time, cb }),
        cancel: vi.fn(() => {
          draws.length = 0;
        }),
      }),
      Synth,
    };
  });
  /** Roda um compasso: o callback do repeat e depois os eventos do Transport, na hora que os ticks mandam. */
  function runBar(t0: number) {
    repeats[repeats.length - 1]!.cb(t0);
    const spb = 60 / transport.bpm.value;
    [...events].sort((a, b) => a.ticks - b.ticks).forEach((e) => e.cb(t0 + (e.ticks / 192) * spb));
  }
  return { toneStart, transport, repeats, cleared, attacks, draws, synths, runBar, getEvents: () => events };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.doUnmock('tone'));

async function make(gate?: Promise<void>) {
  const m = mockTone(gate);
  const { createMetronomeEngine } = await import('../../../src/audio/metronome/engine');
  return { ...m, engine: createMetronomeEngine() };
}

describe('motor do metrônomo', () => {
  it('start duas vezes mantém um único scheduleRepeat ativo', async () => {
    const { engine, transport, repeats } = await make();
    expect(await engine.start(P)).toEqual({ ok: true });
    expect(await engine.start({ ...P, bpm: 90 })).toEqual({ ok: true });
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(1);
    expect(repeats).toHaveLength(1);
    expect(transport.start).toHaveBeenCalledTimes(1);
    expect(transport.bpm.value).toBe(90);
  });

  it('stop limpa o repeat, para e cancela o Transport', async () => {
    const { engine, transport, cleared } = await make();
    await engine.start(P);
    engine.stop();
    expect(cleared).toEqual([1]);
    expect(transport.stop).toHaveBeenCalled();
    expect(transport.cancel).toHaveBeenCalled();
  });

  it('update({ bpm: 120 }) muda o BPM do Transport na hora', async () => {
    const { engine, transport } = await make();
    await engine.start(P);
    engine.update({ ...P, bpm: 120 });
    expect(transport.bpm.value).toBe(120);
  });

  it('o compasso agendado toca os cliques do padrão atual (acento mais agudo) e avisa os pulsos', async () => {
    const { engine, attacks, draws, runBar } = await make();
    const beats: number[] = [];
    engine.onBeat((b) => beats.push(b));
    await engine.start(P);
    runBar(10);
    expect(attacks.map((a) => a.freq)).toEqual([1760, 1320, 1320, 1320]);
    expect(attacks.map((a) => a.time)).toEqual([10, 10.6, 11.2, 11.8].map((t) => expect.closeTo(t, 6)));
    draws.forEach((d) => d.cb());
    expect(beats).toEqual([0, 1, 2, 3]);
  });

  it('mudar acento vale no próximo compasso sem reagendar; subdivisões saem mais baixas', async () => {
    const { engine, transport, attacks, runBar } = await make();
    await engine.start(P);
    engine.update({ ...P, subdivision: 2, accents: ['n', 'm', 'n', 'n'] });
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(1);
    runBar(0);
    expect(attacks.filter((a) => a.freq === 880).length).toBe(3);
    expect(attacks.every((a) => a.freq !== 1760)).toBe(true);
    expect(Math.max(...attacks.filter((a) => a.freq === 880).map((a) => a.vel))).toBeLessThan(0.5);
  });

  it('mudar de compasso reagenda no próximo compasso, sem dobrar cliques', async () => {
    const { engine, transport, repeats, cleared } = await make();
    await engine.start(P);
    engine.update({ ...P, meter: '3/4', accents: ['a', 'n', 'n'] });
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(1); // nada muda até a virada do compasso
    repeats[0]!.cb(0);
    expect(cleared).toEqual([1]);
    expect(repeats).toHaveLength(2);
    expect(repeats[1]!.interval).toBe(`${3 * 192}i`);
    expect(repeats[1]!.start).toBe(`${3 * 192}i`);
  });

  it('stop sem start e depois de parar não quebra; start de novo agenda de novo', async () => {
    const { engine, transport } = await make();
    engine.stop();
    await engine.start(P);
    engine.stop();
    await engine.start(P);
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(2);
  });

  it('nunca rejeita: falha ao carregar o Tone vira { ok: false }', async () => {
    vi.doMock('tone', () => {
      throw new Error('sem rede');
    });
    const { createMetronomeEngine } = await import('../../../src/audio/metronome/engine');
    expect(await createMetronomeEngine().start(P)).toEqual({ ok: false });
  });

  it('depois de stop nenhum clique já agendado chega ao synth e o synth é cortado', async () => {
    const { engine, attacks, getEvents, synths, repeats } = await make();
    await engine.start(P);
    repeats[0]!.cb(0);
    const pending = [...getEvents()];
    expect(pending.length).toBeGreaterThan(0);
    engine.stop();
    expect(getEvents()).toHaveLength(0); // cancel() os removeu do Transport
    attacks.length = 0;
    pending.forEach((e) => e.cb(1)); // mesmo se algum escapasse, o motor não toca
    expect(attacks).toHaveLength(0);
    expect(synths[0]!.disposed).toBe(true);
  });

  it('cliques são eventos de uma vez só (scheduleOnce), para a linha do tempo não crescer', async () => {
    const { engine, transport, runBar } = await make();
    await engine.start(P);
    runBar(0);
    expect(transport.scheduleOnce).toHaveBeenCalled();
    expect(transport.schedule).not.toHaveBeenCalled();
  });

  it('stop cancela os pulsos visuais pendentes (sem destaque velho depois de parar e tocar)', async () => {
    const { engine, draws, runBar } = await make();
    await engine.start(P);
    runBar(0);
    expect(draws.length).toBeGreaterThan(0);
    engine.stop();
    expect(draws).toHaveLength(0);
  });

  it('mudar o BPM no meio do compasso mantém todos os cliques na grade de ticks do compasso', async () => {
    const { engine, getEvents, repeats, transport } = await make();
    await engine.start({ ...P, bpm: 60 });
    repeats[0]!.cb(0);
    transport.getTicksAtTime.mockReturnValue(0);
    engine.update({ ...P, bpm: 120 });
    const ticks = getEvents().map((e) => e.ticks);
    expect(ticks.length).toBeGreaterThan(0);
    for (const t of ticks) {
      expect(t % 192).toBe(0);
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThan(4 * 192);
    }
  });

  it('mudanças feitas enquanto o Tone carrega não se perdem', async () => {
    const { engine, transport } = await make();
    const pending = engine.start({ ...P, bpm: 80 });
    engine.update({ ...P, bpm: 81 });
    expect(await pending).toEqual({ ok: true });
    expect(transport.bpm.value).toBe(81);
  });

  it('Tocar, Parar, Tocar enquanto o Tone carrega: depois de carregar o metrônomo toca de verdade', async () => {
    let open!: () => void;
    const { engine, transport } = await make(new Promise<void>((r) => (open = r)));
    const first = engine.start(P);
    engine.stop();
    const second = engine.start(P);
    open();
    expect(await second).toEqual({ ok: true });
    await first;
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(1);
    expect(transport.start).toHaveBeenCalledTimes(1);
  });

  it('Tocar, Parar enquanto o Tone carrega: depois de carregar nada é agendado', async () => {
    let open!: () => void;
    const { engine, transport } = await make(new Promise<void>((r) => (open = r)));
    const first = engine.start(P);
    engine.stop();
    open();
    await first;
    expect(transport.scheduleRepeat).not.toHaveBeenCalled();
    expect(transport.start).not.toHaveBeenCalled();
  });

  it('com o Tone já carregado, start() chama Tone.start() de forma síncrona, dentro do gesto', async () => {
    const { engine, toneStart } = await make();
    const { loadTone } = await import('../../../src/audio/engine');
    await loadTone();
    void engine.start(P); // sem await: nada além do código síncrono roda
    expect(toneStart).toHaveBeenCalledTimes(1);
  });
});
