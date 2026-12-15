import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTEXT_START_MS, useMicPitch } from '../../../src/components/tuner/useMicPitch';

const track = { stop: vi.fn() };
const stream = { getTracks: () => [track] };
const analyser = {
  fftSize: 0,
  getFloatTimeDomainData: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
};
const source = { connect: vi.fn(), disconnect: vi.fn() };
const ctxClose = vi.fn().mockResolvedValue(undefined);
const ctxResume = vi.fn().mockResolvedValue(undefined);
const sentinel = { release: vi.fn().mockResolvedValue(undefined) };
const wakeRequest = vi.fn();
const getUserMedia = vi.fn();

class FakeAudioContext {
  sampleRate = 48000;
  createMediaStreamSource = vi.fn(() => source);
  createAnalyser = vi.fn(() => analyser);
  close = ctxClose;
  resume = ctxResume;
}

const original = {
  mediaDevices: Object.getOwnPropertyDescriptor(navigator, 'mediaDevices'),
  secure: Object.getOwnPropertyDescriptor(window, 'isSecureContext'),
  raf: window.requestAnimationFrame,
  caf: window.cancelAnimationFrame,
  AudioContext: (window as unknown as Record<string, unknown>).AudioContext,
};

function def(obj: object, key: string, value: unknown) {
  Object.defineProperty(obj, key, { value, configurable: true, writable: true });
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.clearAllMocks();
  getUserMedia.mockResolvedValue(stream);
  wakeRequest.mockResolvedValue(sentinel);
  def(navigator, 'mediaDevices', { getUserMedia });
  def(navigator, 'wakeLock', { request: wakeRequest });
  def(window, 'isSecureContext', true);
  def(window, 'AudioContext', FakeAudioContext);
  window.requestAnimationFrame = vi.fn(() => 7) as unknown as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = vi.fn();
});

afterEach(() => {
  if (original.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', original.mediaDevices);
  else delete (navigator as unknown as Record<string, unknown>).mediaDevices;
  delete (navigator as unknown as Record<string, unknown>).wakeLock;
  if (original.secure) Object.defineProperty(window, 'isSecureContext', original.secure);
  else delete (window as unknown as Record<string, unknown>).isSecureContext;
  def(window, 'AudioContext', original.AudioContext);
  window.requestAnimationFrame = original.raf;
  window.cancelAnimationFrame = original.caf;
});

describe('useMicPitch', () => {
  it('começa em idle sem pedir o microfone', () => {
    const { result } = renderHook(() => useMicPitch());
    expect(result.current.state).toBe('idle');
    expect(result.current.freq).toBeNull();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it.each([
    ['NotAllowedError', 'negado'],
    ['SecurityError', 'negado'],
    ['NotFoundError', 'sem-microfone'],
    ['OverconstrainedError', 'sem-microfone'],
    ['AbortError', 'erro'],
  ])('getUserMedia rejeitando %s vira %s', async (name, expected) => {
    getUserMedia.mockRejectedValue(new DOMException('', name));
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe(expected);
  });

  it('erro que não é DOMException vira erro', async () => {
    getUserMedia.mockRejectedValue(new Error('x'));
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe('erro');
  });

  it('contexto inseguro vira inseguro sem chamar getUserMedia', async () => {
    def(window, 'isSecureContext', false);
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe('inseguro');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('sem mediaDevices vira sem-suporte', async () => {
    def(navigator, 'mediaDevices', undefined);
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe('sem-suporte');
  });

  it('sucesso: ouvindo, restrições de áudio, fftSize 4096 e wake lock', async () => {
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe('ouvindo');
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    expect(analyser.fftSize).toBe(4096);
    expect(ctxResume).toHaveBeenCalled();
    expect(wakeRequest).toHaveBeenCalledWith('screen');
    expect(window.requestAnimationFrame).toHaveBeenCalled();
  });

  it('lê o analisador em rAF com buffer de 4096 e expõe a frequência', async () => {
    let frame: FrameRequestCallback = () => {};
    window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    }) as unknown as typeof window.requestAnimationFrame;
    const sr = 48000;
    const f = 110;
    analyser.getFloatTimeDomainData.mockImplementation((buf: Float32Array) => {
      expect(buf.length).toBe(4096);
      for (let i = 0; i < buf.length; i++) buf[i] = 0.5 * Math.sin((2 * Math.PI * f * i) / sr);
    });
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    for (let i = 0; i < 6; i++) act(() => frame(0));
    expect(result.current.freq).not.toBeNull();
    expect(Math.abs(result.current.freq! - f)).toBeLessThan(1);
  });

  it('segura a última leitura por um tempo depois que a corda some (Mi aguda decai rápido)', async () => {
    let frame: FrameRequestCallback = () => {};
    window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    }) as unknown as typeof window.requestAnimationFrame;
    const sr = 48000;
    const f = 329.63;
    let silent = false;
    analyser.getFloatTimeDomainData.mockImplementation((buf: Float32Array) => {
      for (let i = 0; i < buf.length; i++) buf[i] = silent ? 0 : 0.5 * Math.sin((2 * Math.PI * f * i) / sr);
    });
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    let t = 1000;
    for (let i = 0; i < 6; i++) act(() => frame((t += 16)));
    const heard = result.current.freq;
    expect(heard).not.toBeNull();

    silent = true;
    for (let i = 0; i < 60; i++) act(() => frame((t += 16))); // ~1 s de silêncio
    expect(result.current.freq).toBe(heard);

    for (let i = 0; i < 120; i++) act(() => frame((t += 16))); // mais ~2 s
    expect(result.current.freq).toBeNull();
  });

  it('stop para as faixas, fecha o contexto, cancela o rAF e libera o wake lock', async () => {
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    await flush();
    act(() => result.current.stop());
    expect(track.stop).toHaveBeenCalled();
    expect(ctxClose).toHaveBeenCalled();
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(7);
    expect(sentinel.release).toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
    expect(result.current.freq).toBeNull();
  });

  it('unmount para faixas, fecha contexto e libera o sentinel', async () => {
    const { result, unmount } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    await flush();
    unmount();
    expect(track.stop).toHaveBeenCalled();
    expect(ctxClose).toHaveBeenCalled();
    expect(sentinel.release).toHaveBeenCalled();
  });

  it('stop durante o pedido de permissão não deixa o microfone aberto', async () => {
    let resolve!: (s: unknown) => void;
    getUserMedia.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useMicPitch());
    let p!: Promise<void>;
    act(() => {
      p = result.current.start();
    });
    expect(result.current.state).toBe('pedindo');
    act(() => result.current.stop());
    await act(async () => {
      resolve(stream);
      await p;
    });
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
  });

  it('falha ao montar o grafo de áudio: erro, faixas paradas e sem wake lock', async () => {
    analyser.connect.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    source.connect.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    expect(result.current.state).toBe('erro');
    expect(track.stop).toHaveBeenCalled();
    expect(ctxClose).toHaveBeenCalled();
    expect(wakeRequest).not.toHaveBeenCalled();
  });

  it('aba em segundo plano desliga o microfone', async () => {
    const { result } = renderHook(() => useMicPitch());
    await act(() => result.current.start());
    await flush();
    expect(result.current.state).toBe('ouvindo');
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    hidden.mockRestore();
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
  });

  describe('onReading', () => {
    /** Som controlado por `silent` e quadros disparados à mão. */
    function rig() {
      const r = { silent: false, frame: (() => {}) as FrameRequestCallback, t: 1000 };
      window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
        r.frame = cb;
        return 1;
      }) as unknown as typeof window.requestAnimationFrame;
      analyser.getFloatTimeDomainData.mockImplementation((buf: Float32Array) => {
        for (let i = 0; i < buf.length; i++) {
          buf[i] = r.silent ? 0 : 0.5 * Math.sin((2 * Math.PI * 110 * i) / 48000);
        }
      });
      const frames = (n: number) => {
        for (let i = 0; i < n; i++) act(() => r.frame((r.t += 16)));
      };
      return { r, frames };
    }

    it('recebe null logo que o suavizador perde a nota, com `freq` ainda segurado', async () => {
      const { r, frames } = rig();
      const onReading = vi.fn();
      const { result } = renderHook(() => useMicPitch({ onReading }));
      await act(() => result.current.start());
      frames(6);
      expect(onReading).toHaveBeenCalledTimes(6);
      expect(Math.abs(onReading.mock.lastCall![0] - 110)).toBeLessThan(1);
      expect(onReading.mock.lastCall![1]).toBe(r.t);
      r.silent = true;
      frames(3); // o suavizador tolera 2 quadros sem nota
      expect(onReading.mock.lastCall).toEqual([null, r.t]);
      expect(result.current.freq).not.toBeNull();
    });

    it('trocar a função não reinicia o microfone e a nova passa a valer', async () => {
      const { frames } = rig();
      const a = vi.fn();
      const b = vi.fn();
      const { result, rerender } = renderHook(({ fn }) => useMicPitch({ onReading: fn }), {
        initialProps: { fn: a },
      });
      await act(() => result.current.start());
      frames(1);
      rerender({ fn: b });
      frames(1);
      expect(a).toHaveBeenCalledTimes(1);
      expect(b).toHaveBeenCalledTimes(1);
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(track.stop).not.toHaveBeenCalled();
    });

    it('stop() de dentro da função encerra o laço de quadros', async () => {
      const { frames } = rig();
      let stop = () => {};
      const { result } = renderHook(() => useMicPitch({ onReading: () => stop() }));
      stop = result.current.stop;
      await act(() => result.current.start());
      frames(1);
      expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
      expect(result.current.state).toBe('idle');
    });

    it('permissão revogada no meio (a faixa termina): erro e tudo desligado', async () => {
      const live = Object.assign(new EventTarget(), { stop: vi.fn() });
      getUserMedia.mockResolvedValue({ getTracks: () => [live] });
      const { result } = renderHook(() => useMicPitch({ onReading: vi.fn() }));
      await act(() => result.current.start());
      expect(result.current.state).toBe('ouvindo');
      act(() => void live.dispatchEvent(new Event('ended')));
      expect(result.current.state).toBe('erro');
      expect(live.stop).toHaveBeenCalled();
      expect(ctxClose).toHaveBeenCalled();
    });

    it('a faixa de uma sessão antiga que termina não derruba a nova', async () => {
      const old = Object.assign(new EventTarget(), { stop: vi.fn() });
      getUserMedia.mockResolvedValueOnce({ getTracks: () => [old] });
      const { result } = renderHook(() => useMicPitch({ onReading: vi.fn() }));
      await act(() => result.current.start());
      await act(() => result.current.start());
      act(() => void old.dispatchEvent(new Event('ended')));
      expect(result.current.state).toBe('ouvindo');
    });
  });

  describe('contexto de áudio parado', () => {
    let ctx: StatefulContext;
    class StatefulContext extends EventTarget {
      state = 'suspended';
      sampleRate = 48000;
      createMediaStreamSource = vi.fn(() => source);
      createAnalyser = vi.fn(() => analyser);
      close = ctxClose;
      resume = ctxResume;
      constructor() {
        super();
        ctx = this;
      }
      become(state: string) {
        this.state = state;
        this.dispatchEvent(new Event('statechange'));
      }
    }
    const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      def(window, 'AudioContext', StatefulContext);
    });
    afterEach(() => void vi.useRealTimers());

    async function listen(onReading?: () => void) {
      const hook = renderHook(() => useMicPitch(onReading ? { onReading } : undefined));
      await act(() => hook.result.current.start());
      expect(hook.result.current.state).toBe('ouvindo');
      return hook.result;
    }

    it('não liga em 2 s: erro e microfone desligado', async () => {
      const result = await listen(vi.fn());
      await wait(CONTEXT_START_MS - 1);
      expect(result.current.state).toBe('ouvindo');
      await wait(1);
      expect(result.current.state).toBe('erro');
      expect(track.stop).toHaveBeenCalled();
      expect(ctxClose).toHaveBeenCalled();
    });

    it('liga a tempo: segue ouvindo', async () => {
      const result = await listen(vi.fn());
      await wait(500);
      act(() => ctx.become('running'));
      await wait(60_000);
      expect(result.current.state).toBe('ouvindo');
    });

    it.each(['interrupted', 'suspended'])('sai de running para %s no meio: erro na hora', async (state) => {
      const result = await listen(vi.fn());
      act(() => ctx.become('running'));
      act(() => ctx.become(state));
      expect(result.current.state).toBe('erro');
      expect(track.stop).toHaveBeenCalled();
    });

    it('stop() antes do prazo e o contexto antigo que fecha não viram erro nem derrubam a sessão nova', async () => {
      const result = await listen(vi.fn());
      const old = ctx;
      act(() => old.become('running'));
      act(() => result.current.stop());
      await act(() => result.current.start());
      act(() => ctx.become('running'));
      act(() => old.become('closed'));
      await wait(10_000);
      expect(result.current.state).toBe('ouvindo');
      act(() => result.current.stop());
      expect(vi.getTimerCount()).toBe(0);
      expect(result.current.state).toBe('idle');
    });

    it('sem onReading (afinador) nada muda', async () => {
      const result = await listen();
      await wait(10_000);
      act(() => ctx.become('running'));
      act(() => ctx.become('interrupted'));
      expect(result.current.state).toBe('ouvindo');
      expect(track.stop).not.toHaveBeenCalled();
    });
  });
});
