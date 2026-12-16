import type { HandLandmarker } from '@mediapipe/tasks-vision';
// O `exports` do pacote não expõe a pasta `wasm`: por isso o caminho relativo até ela.
import loaderUrl from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmUrl from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import modelUrl from '../assets/maestro/hand_landmarker.task?url';
import type { DetectedHand } from './gestures';

/**
 * Tamanhos já descomprimidos, para a porcentagem do download: com gzip, o `Content-Length` não
 * serve. Um teste confere com os arquivos.
 */
export const WASM_BYTES = 9_574_032;
export const MODEL_BYTES = 7_819_105;

export interface HandRecognizer {
  /**
   * Mãos do quadro atual. Síncrono e caro: quem chama decide o ritmo. `now` (ms) só cresce.
   * Lança se a placa de vídeo reiniciou: este reconhecedor não volta, é preciso criar outro.
   */
  detect(video: HTMLVideoElement, now: number): DetectedHand[];
  /** Nunca lança. */
  close(): void;
}

/** O download não terminou (rede, 404). Distinto de um erro ao ligar o reconhecedor. */
export class DownloadError extends Error {}

/** Menor módulo com uma instrução SIMD: só a versão SIMD do wasm é publicada. */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);

/** WebGL 2, que a biblioteca usa até no processador (a imagem entra por ele); `null` se não há. */
function probeGl(): WebGL2RenderingContext | null {
  return document.createElement('canvas').getContext('webgl2');
}

/** Solta o contexto de teste: o navegador só deixa alguns abertos. */
function releaseGl(gl: WebGL2RenderingContext | null): void {
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
}

/** Se este navegador consegue rodar o reconhecedor; conferido antes de baixar qualquer coisa. */
export function canRecognizeHands(): boolean {
  try {
    const gl = probeGl();
    releaseGl(gl);
    return gl !== null && WebAssembly.validate(SIMD_PROBE);
  } catch {
    return false;
  }
}

/**
 * Se a placa de vídeo desenha em textura de 32 bits. Sem isso a versão de GPU liga sem reclamar e
 * nunca acha mão nenhuma (medido na 0.10.21): é preciso ir direto para o processador.
 */
function gpuWorks(): boolean {
  const gl = probeGl();
  const ok = !!gl?.getExtension('EXT_color_buffer_float');
  releaseGl(gl);
  return ok;
}

async function download(url: string, signal: AbortSignal, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>[]> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok || !res.body) throw new Error(`${res.status} em ${url}`);
    const reader = res.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return chunks;
      chunks.push(value);
      onBytes(value.length);
    }
  } catch (e) {
    signal.throwIfAborted();
    throw new DownloadError('download do reconhecedor', { cause: e });
  }
}

/** Fecha sem lançar: com o WebGL perdido ou a ligação pela metade, a biblioteca pode reclamar. */
function shut(landmarker: HandLandmarker): void {
  try {
    landmarker.close();
  } catch {
    // não há mais o que soltar
  }
}

/**
 * A biblioteca guarda a fábrica do wasm numa variável global enquanto liga: duas ligações ao mesmo
 * tempo (cancelar e ativar de novo) se atrapalhariam. Uma espera a outra.
 */
let queue: Promise<unknown> = Promise.resolve();

/**
 * Baixa (só agora) e liga o reconhecedor de mãos, do próprio site. Usa a placa de vídeo e, se
 * ela não servir ou falhar, o processador. Abortar interrompe o download e fecha o que já tiver ligado.
 * `onProgress` recebe de 0 a 1.
 */
export async function createHandRecognizer(
  signal: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<HandRecognizer> {
  let got = 0;
  const onBytes = (n: number) => {
    got += n;
    onProgress?.(Math.min(1, got / (WASM_BYTES + MODEL_BYTES)));
  };
  // NÃO subir a versão de `@mediapipe/tasks-vision`: a partir da 1.0.0 ele envia métricas ao Google
  // (odml.pa.googleapis.com), e aqui nada pode sair do site. A 0.10.21 não envia nada.
  const library = import('@mediapipe/tasks-vision').catch((e: unknown) => {
    throw new DownloadError('biblioteca', { cause: e });
  });
  const [{ HandLandmarker }, wasm, model] = await Promise.all([
    library,
    download(wasmUrl, signal, onBytes),
    download(modelUrl, signal, onBytes),
  ]);
  signal.throwIfAborted();

  const wasmBlob = URL.createObjectURL(new Blob(wasm, { type: 'application/wasm' }));
  const modelBytes = new Uint8Array(await new Blob(model).arrayBuffer());

  const create = async (delegate: 'GPU' | 'CPU') => {
    signal.throwIfAborted();
    // Canvas nosso, para saber quando o WebGL cai: a biblioteca não avisa.
    const canvas = document.createElement('canvas');
    const gl = { lost: false };
    canvas.addEventListener('webglcontextlost', () => (gl.lost = true));
    const landmarker = await HandLandmarker.createFromOptions(
      { wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmBlob },
      // a biblioteca fica com os bytes que recebe: cada tentativa leva uma cópia
      { baseOptions: { modelAssetBuffer: modelBytes.slice(), delegate }, canvas, runningMode: 'VIDEO', numHands: 2 },
    );
    try {
      signal.throwIfAborted();
      // Um quadro vazio: falha de placa de vídeo só aparece na primeira detecção, e a primeira
      // detecção de verdade já sai rápida.
      const blank = document.createElement('canvas');
      blank.width = 640;
      blank.height = 480;
      blank.getContext('2d')?.fillRect(0, 0, 640, 480);
      landmarker.detectForVideo(blank, performance.now());
      return { landmarker, gl };
    } catch (e) {
      shut(landmarker);
      throw e;
    }
  };

  const turn = queue.then(async () => {
    try {
      if (gpuWorks()) return await create('GPU');
    } catch {
      // segue para o processador
    }
    return create('CPU');
  });
  queue = turn.catch(() => undefined);

  let ready: Awaited<typeof turn>;
  try {
    ready = await turn;
  } catch (e) {
    // o <script> do carregador que não baixa rejeita com um Event
    throw e instanceof Event ? new DownloadError('carregador') : e;
  } finally {
    URL.revokeObjectURL(wasmBlob);
  }
  const { landmarker, gl } = ready;
  if (signal.aborted) {
    shut(landmarker);
    signal.throwIfAborted();
  }

  return {
    detect(video, now) {
      if (gl.lost) throw new Error('WebGL perdido');
      const r = landmarker.detectForVideo(video, now);
      return r.landmarks.flatMap((points, i) => {
        const label = r.handedness[i]?.[0];
        // o rótulo já é a mão real da pessoa, porque o quadro não vem espelhado
        if (label?.categoryName !== 'Left' && label?.categoryName !== 'Right') return [];
        return [{ hand: label.categoryName, score: label.score, points: points.map(({ x, y }) => ({ x, y })) }];
      });
    },
    close: () => shut(landmarker),
  };
}
