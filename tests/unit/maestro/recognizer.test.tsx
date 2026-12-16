import { statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import pkg from '../../../package.json';
import { canRecognizeHands, createHandRecognizer, DownloadError, MODEL_BYTES, WASM_BYTES } from '../../../src/maestro/recognizer';

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@mediapipe/tasks-vision', () => ({ HandLandmarker: { createFromOptions: create } }));

const ROOT = path.resolve(import.meta.dirname, '../../..');
const points = Array.from({ length: 21 }, (_, i) => ({ x: i / 21, y: 0.5, z: 0, visibility: 0 }));

function fakeLandmarker() {
  return {
    detectForVideo: vi.fn(() => ({
      landmarks: [points, points],
      handedness: [[{ categoryName: 'Left', score: 0.9 }], [{ categoryName: 'Right', score: 0.8 }]],
    })),
    close: vi.fn(),
  };
}

const delegates = () => create.mock.calls.map((c) => c[1].baseOptions.delegate);
const live = () => new AbortController().signal;
const tick = () => new Promise((r) => setTimeout(r, 0));

let gl: { getExtension(name: string): unknown } | null;
/** WebGL simulado, com ou sem textura de 32 bits. */
const fakeGl = (float: boolean) => ({
  getExtension: (n: string) => (n === 'EXT_color_buffer_float' && !float ? null : { loseContext() {} }),
});

beforeEach(() => {
  gl = fakeGl(true);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((t: string) =>
    t === 'webgl2' ? gl : null) as never);
  create.mockReset();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(1000))));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('canRecognizeHands', () => {
  it('precisa de WebGL 2 e de wasm com SIMD', () => {
    expect(canRecognizeHands()).toBe(true);
    vi.spyOn(WebAssembly, 'validate').mockReturnValue(false);
    expect(canRecognizeHands()).toBe(false);
    vi.mocked(WebAssembly.validate).mockReturnValue(true);
    gl = null;
    expect(canRecognizeHands()).toBe(false);
  });
});

describe('createHandRecognizer', () => {
  it('a versão da biblioteca é exata (a partir da 1.0.0 ela envia métricas) e os tamanhos batem com os arquivos', () => {
    expect(pkg.dependencies['@mediapipe/tasks-vision']).toBe('0.10.21');
    const wasm = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm';
    expect(statSync(path.join(ROOT, wasm)).size).toBe(WASM_BYTES);
    expect(statSync(path.join(ROOT, 'src/assets/maestro/hand_landmarker.task')).size).toBe(MODEL_BYTES);
  });

  it('liga na GPU em modo vídeo com 2 mãos, e traduz o resultado para DetectedHand', async () => {
    const lm = fakeLandmarker();
    create.mockResolvedValue(lm);
    const progress = vi.fn();
    const rec = await createHandRecognizer(live(), progress);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]![1]).toMatchObject({ runningMode: 'VIDEO', numHands: 2, baseOptions: { delegate: 'GPU' } });
    expect(progress).toHaveBeenCalled();
    const hands = rec.detect(document.createElement('video'), 5);
    expect(hands.map((h) => [h.hand, h.score, h.points.length])).toEqual([['Left', 0.9, 21], ['Right', 0.8, 21]]);
    expect(hands[0]!.points[3]).toEqual({ x: 3 / 21, y: 0.5 });
    rec.close();
    expect(lm.close).toHaveBeenCalled();
  });

  it('placa de vídeo que reinicia (WebGL perdido): a próxima detecção lança', async () => {
    const lm = fakeLandmarker();
    create.mockResolvedValue(lm);
    const rec = await createHandRecognizer(live());
    const canvas = create.mock.calls[0]![1].canvas as HTMLCanvasElement;
    const video = document.createElement('video');
    expect(() => rec.detect(video, 1)).not.toThrow();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(() => rec.detect(video, 2)).toThrow(/WebGL/);
  });

  it('close nunca lança, mesmo se a biblioteca lançar', async () => {
    const lm = fakeLandmarker();
    lm.close.mockImplementation(() => {
      throw new Error('contexto perdido');
    });
    create.mockResolvedValue(lm);
    const rec = await createHandRecognizer(live());
    expect(() => rec.close()).not.toThrow();
    expect(lm.close).toHaveBeenCalled();
  });

  it('GPU que não liga: usa a CPU', async () => {
    create.mockRejectedValueOnce(new Error('sem GPU')).mockResolvedValueOnce(fakeLandmarker());
    await createHandRecognizer(live());
    expect(delegates()).toEqual(['GPU', 'CPU']);
  });

  it('GPU sem textura de 32 bits (ligaria, mas nunca acharia mãos): vai direto para a CPU', async () => {
    gl = fakeGl(false);
    create.mockResolvedValue(fakeLandmarker());
    await createHandRecognizer(live());
    expect(delegates()).toEqual(['CPU']);
  });

  it('GPU que só falha na primeira detecção: fecha e usa a CPU', async () => {
    const bad = fakeLandmarker();
    bad.detectForVideo.mockImplementation(() => {
      throw new Error('textura');
    });
    create.mockResolvedValueOnce(bad).mockResolvedValueOnce(fakeLandmarker());
    await createHandRecognizer(live());
    expect(bad.close).toHaveBeenCalled();
    expect(delegates()).toEqual(['GPU', 'CPU']);
  });

  it.each([
    ['404', async () => new Response('', { status: 404 })],
    ['rede', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('download que falha (%s) vira DownloadError, sem ligar nada', async (_, impl) => {
    vi.stubGlobal('fetch', vi.fn(impl));
    await expect(createHandRecognizer(live())).rejects.toBeInstanceOf(DownloadError);
    expect(create).not.toHaveBeenCalled();
  });

  it('abortar durante o download rejeita com AbortError e não liga nada', async () => {
    const control = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn((_: string, o: { signal: AbortSignal }) =>
        new Promise((_res, rej) => o.signal.addEventListener('abort', () => rej(o.signal.reason))),
      ),
    );
    const p = createHandRecognizer(control.signal);
    control.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(create).not.toHaveBeenCalled();
  });

  it('abortar enquanto liga fecha o que ligou e não tenta a CPU; a tentativa seguinte espera a vez', async () => {
    const first = fakeLandmarker();
    let done!: (v: unknown) => void;
    create.mockImplementationOnce(() => new Promise((r) => (done = r))).mockResolvedValueOnce(fakeLandmarker());
    const control = new AbortController();
    const p = createHandRecognizer(control.signal);
    const rejected = expect(p).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    control.abort();
    const second = createHandRecognizer(live());
    for (let i = 0; i < 5; i++) await tick();
    expect(create).toHaveBeenCalledTimes(1);
    done(first);
    await rejected;
    expect(first.close).toHaveBeenCalled();
    await second;
    expect(delegates()).toEqual(['GPU', 'GPU']);
  });
});
