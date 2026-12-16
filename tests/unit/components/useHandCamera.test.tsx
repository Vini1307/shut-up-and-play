import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHandCamera } from '../../../src/components/harmony/useHandCamera';
import { canRecognizeHands, createHandRecognizer, DownloadError } from '../../../src/maestro/recognizer';

vi.mock('../../../src/maestro/recognizer', () => ({
  DownloadError: class DownloadError extends Error {},
  canRecognizeHands: vi.fn(() => true),
  createHandRecognizer: vi.fn(),
}));

let ended: () => void = () => {};
const track = { stop: vi.fn(), addEventListener: vi.fn((_: string, cb: () => void) => (ended = cb)) };
const stream = { getTracks: () => [track] };
const recognizer = { detect: vi.fn(() => []), close: vi.fn() };
const getUserMedia = vi.fn();
const onHands = vi.fn();

let frame: (() => void) | null = null;
let clock = 0;
/** Quanto a próxima detecção demora (ms). */
let cost = 0;

function def(obj: object, key: string, value: unknown) {
  Object.defineProperty(obj, key, { value, configurable: true, writable: true });
}

function fakeVideo(): HTMLVideoElement {
  return {
    srcObject: null,
    play: vi.fn(async () => {}),
    readyState: 4,
    videoWidth: 640,
    videoHeight: 480,
  } as unknown as HTMLVideoElement;
}

function setVisibility(v: 'hidden' | 'visible') {
  def(document, 'visibilityState', v);
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Promessa controlada pelo teste. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
  clock = 0;
  cost = 0;
  frame = null;
  getUserMedia.mockResolvedValue(stream);
  vi.mocked(canRecognizeHands).mockReturnValue(true);
  vi.mocked(createHandRecognizer).mockResolvedValue(recognizer);
  recognizer.detect.mockImplementation(() => {
    clock += cost;
    return [];
  });
  def(navigator, 'mediaDevices', { getUserMedia });
  def(window, 'isSecureContext', true);
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
    frame = cb;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = null;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (document as unknown as Record<string, unknown>).visibilityState;
  delete (navigator as unknown as Record<string, unknown>).mediaDevices;
});

const setup = () => renderHook(() => useHandCamera({ onHands }));
function runFrame() {
  const f = frame;
  frame = null;
  act(() => f?.());
}

describe('useHandCamera', () => {
  it('começa em idle, sem pedir a câmera nem baixar nada', () => {
    const { result } = setup();
    expect(result.current.state).toBe('idle');
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(createHandRecognizer).not.toHaveBeenCalled();
  });

  it.each([
    ['NotAllowedError', 'negado'],
    ['SecurityError', 'negado'],
    ['NotFoundError', 'sem-camera'],
    ['OverconstrainedError', 'sem-camera'],
    ['NotReadableError', 'em-uso'],
    ['AbortError', 'em-uso'],
    ['TypeError', 'erro'],
  ])('getUserMedia com %s vira %s, sem baixar nada', async (name, expected) => {
    getUserMedia.mockRejectedValue(new DOMException('', name));
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    expect(result.current.state).toBe(expected);
    expect(createHandRecognizer).not.toHaveBeenCalled();
  });

  it('página sem https, sem mediaDevices ou sem SIMD: avisa sem pedir a câmera', async () => {
    const { result } = setup();
    vi.mocked(canRecognizeHands).mockReturnValue(false);
    await act(() => result.current.start(fakeVideo()));
    expect(result.current.state).toBe('sem-suporte');
    vi.mocked(canRecognizeHands).mockReturnValue(true);
    def(navigator, 'mediaDevices', undefined);
    await act(() => result.current.start(fakeVideo()));
    expect(result.current.state).toBe('sem-suporte');
    def(window, 'isSecureContext', false);
    await act(() => result.current.start(fakeVideo()));
    expect(result.current.state).toBe('inseguro');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('passa por pedindo, carregando (com porcentagem) e ativa; pede câmera frontal 640×480 sem som', async () => {
    const cam = deferred<unknown>();
    const rec = deferred<typeof recognizer>();
    getUserMedia.mockReturnValue(cam.promise);
    vi.mocked(createHandRecognizer).mockReturnValue(rec.promise);
    const { result } = setup();
    const video = fakeVideo();
    let p!: Promise<void>;
    act(() => void (p = result.current.start(video)));
    expect(result.current.state).toBe('pedindo');
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    await act(async () => cam.resolve(stream));
    expect(result.current.state).toBe('carregando');
    expect(video.srcObject).toBe(stream);
    act(() => vi.mocked(createHandRecognizer).mock.calls[0]![1]!(0.426));
    expect(result.current.progress).toBe(42);
    await act(async () => {
      rec.resolve(recognizer);
      await p;
    });
    expect(result.current.state).toBe('ativa');
  });

  it('parar com o pedido de câmera aberto: a câmera que chega depois é solta e nada é baixado', async () => {
    const cam = deferred<unknown>();
    getUserMedia.mockReturnValue(cam.promise);
    const { result } = setup();
    act(() => void result.current.start(fakeVideo()));
    act(() => result.current.stop());
    expect(result.current.state).toBe('idle');
    await act(async () => cam.resolve(stream));
    expect(track.stop).toHaveBeenCalled();
    expect(createHandRecognizer).not.toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
  });

  it('parar durante o download: solta a câmera na hora, aborta e nada liga depois', async () => {
    const rec = deferred<typeof recognizer>();
    vi.mocked(createHandRecognizer).mockReturnValue(rec.promise);
    const { result } = setup();
    await act(async () => void result.current.start(fakeVideo()));
    expect(result.current.state).toBe('carregando');
    act(() => result.current.stop());
    expect(track.stop).toHaveBeenCalled();
    expect(vi.mocked(createHandRecognizer).mock.calls[0]![0].aborted).toBe(true);
    await act(async () => rec.resolve(recognizer));
    expect(recognizer.close).toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
    expect(frame).toBeNull();
  });

  it('desmontar durante o download solta a câmera e aborta', async () => {
    vi.mocked(createHandRecognizer).mockReturnValue(new Promise(() => {}));
    const { result, unmount } = setup();
    await act(async () => void result.current.start(fakeVideo()));
    unmount();
    expect(track.stop).toHaveBeenCalled();
    expect(vi.mocked(createHandRecognizer).mock.calls[0]![0].aborted).toBe(true);
  });

  it('download que falha vira erro com motivo, com a câmera solta, e dá para tentar de novo', async () => {
    vi.mocked(createHandRecognizer).mockRejectedValueOnce(new DownloadError());
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    expect([result.current.state, result.current.reason]).toEqual(['erro', 'download']);
    expect(track.stop).toHaveBeenCalled();
    await act(() => result.current.start(fakeVideo()));
    expect([result.current.state, result.current.reason]).toEqual(['ativa', null]);
  });

  it('aba escondida: solta a câmera, fecha o reconhecedor e diz o motivo', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    act(() => setVisibility('hidden'));
    expect([result.current.state, result.current.reason]).toEqual(['idle', 'aba']);
    expect(track.stop).toHaveBeenCalled();
    expect(recognizer.close).toHaveBeenCalled();
    expect(frame).toBeNull();
  });

  it('aba escondida enquanto o navegador pergunta: a câmera concedida é solta', async () => {
    const cam = deferred<unknown>();
    getUserMedia.mockReturnValue(cam.promise);
    const { result } = setup();
    act(() => void result.current.start(fakeVideo()));
    act(() => setVisibility('hidden'));
    await act(async () => cam.resolve(stream));
    expect([result.current.state, result.current.reason]).toEqual(['idle', 'aba']);
    expect(track.stop).toHaveBeenCalled();
    expect(createHandRecognizer).not.toHaveBeenCalled();
  });

  it('câmera desconectada no meio: erro com motivo', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    act(() => ended());
    expect([result.current.state, result.current.reason]).toEqual(['erro', 'desconectada']);
    expect(recognizer.close).toHaveBeenCalled();
  });

  it('detecção que falha no meio solta a câmera e vira erro', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    recognizer.detect.mockImplementation(() => {
      throw new Error('GPU reiniciou');
    });
    runFrame();
    expect(result.current.state).toBe('erro');
    expect(track.stop).toHaveBeenCalled();
    expect(frame).toBeNull();
  });

  it('no máximo 30 detecções por segundo numa tela de 120 Hz', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    for (let i = 0; i < 120; i++) {
      clock = 1000 + (i * 1000) / 120;
      runFrame();
    }
    expect(onHands).toHaveBeenCalledTimes(30);
  });

  it('detecção lenta (40 ms): espera o dobro antes da próxima', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    cost = 40;
    clock = 1000;
    runFrame(); // termina em 1040; a próxima só em 1120
    expect(recognizer.detect).toHaveBeenCalledTimes(1);
    clock = 1119;
    runFrame();
    expect(recognizer.detect).toHaveBeenCalledTimes(1);
    clock = 1121;
    runFrame();
    expect(recognizer.detect).toHaveBeenCalledTimes(2);
  });

  it('parar de dentro do onHands não deixa o laço vivo', async () => {
    const { result } = setup();
    await act(() => result.current.start(fakeVideo()));
    onHands.mockImplementationOnce(() => result.current.stop());
    runFrame();
    expect(frame).toBeNull();
    expect(result.current.state).toBe('idle');
  });
});
