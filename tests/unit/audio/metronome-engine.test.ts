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
function mockTone() {
  const repeats: Repeat[] = [];
  const cleared: number[] = [];
  const attacks: { freq: number; time: number; vel: number }[] = [];
  const draws: { time: number; cb: () => void }[] = [];
  const transport = {
    bpm: { value: 120 },
    PPQ: 192,
    start: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(),
    clear: vi.fn((id: number) => cleared.push(id)),
    getTicksAtTime: vi.fn(() => 0),
    scheduleRepeat: vi.fn((cb: (t: number) => void, interval: string | number, start?: string | number) => {
      const id = repeats.length + 1;
      repeats.push({ id, cb, interval, start });
      return id;
    }),
  };
  vi.doMock('tone', () => {
    class Synth {
      volume = { value: 0 };
      toDestination() {
        return this;
      }
      triggerAttackRelease(freq: number, _d: number, time: number, vel: number) {
        attacks.push({ freq, time, vel });
      }
      dispose() {}
    }
    return {
      start: vi.fn(async () => {}),
      getTransport: () => transport,
      getDraw: () => ({ schedule: (cb: () => void, time: number) => draws.push({ time, cb }) }),
      Synth,
    };
  });
  return { transport, repeats, cleared, attacks, draws };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.doUnmock('tone'));

async function make() {
  const m = mockTone();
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
    const { engine, repeats, attacks, draws } = await make();
    const beats: number[] = [];
    engine.onBeat((b) => beats.push(b));
    await engine.start(P);
    repeats[0]!.cb(10);
    expect(attacks.map((a) => a.freq)).toEqual([1760, 1320, 1320, 1320]);
    expect(attacks.map((a) => a.time)).toEqual([10, 10.6, 11.2, 11.8].map((t) => expect.closeTo(t, 6)));
    draws.forEach((d) => d.cb());
    expect(beats).toEqual([0, 1, 2, 3]);
  });

  it('mudar acento vale no próximo compasso sem reagendar; subdivisões saem mais baixas', async () => {
    const { engine, transport, repeats, attacks } = await make();
    await engine.start(P);
    engine.update({ ...P, subdivision: 2, accents: ['n', 'm', 'n', 'n'] });
    expect(transport.scheduleRepeat).toHaveBeenCalledTimes(1);
    repeats[0]!.cb(0);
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
});
