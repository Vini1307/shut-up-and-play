import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepScreenOn } from '../../lib/wakeLock';
import type { DetectedHand } from '../../maestro/gestures';
import { canRecognizeHands, createHandRecognizer, DownloadError, type HandRecognizer } from '../../maestro/recognizer';

export type CameraState =
  | 'idle'
  | 'pedindo'
  | 'carregando'
  | 'ativa'
  | 'negado'
  | 'sem-camera'
  | 'em-uso'
  | 'inseguro'
  | 'sem-suporte'
  | 'erro';

/** Por que parou, quando o estado sozinho não diz: `aba` vem com `idle`; os outros, com `erro`. */
export type StopReason = 'aba' | 'download' | 'desconectada';

/** Intervalo mínimo entre detecções: 30 por segundo, com folga para o relógio do quadro oscilar. */
const MIN_GAP_MS = 1000 / 30 - 4;
/** Detecção mais longa que isto é lenta: a próxima espera o dobro do tempo dela. */
const SLOW_MS = 25;

interface Session {
  stream: MediaStream;
  video: HTMLVideoElement;
  raf: number;
  wake: { release(): void } | null;
  recognizer: HandRecognizer | null;
}

function errorState(e: unknown): CameraState {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'negado';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'sem-camera';
  if (name === 'NotReadableError' || name === 'AbortError') return 'em-uso';
  return 'erro';
}

export interface HandCameraOptions {
  /** A cada detecção, com as mãos do quadro (pode ser nenhuma). `now` em ms. Trocar a função não reinicia a câmera. */
  onHands(hands: DetectedHand[], now: number): void;
}

/**
 * Câmera e reconhecedor de mãos do Modo Maestro. Nada é pedido nem baixado antes de `start`.
 * `stop` vale em qualquer fase: solta a câmera na hora e interrompe o download.
 */
export function useHandCamera({ onHands }: HandCameraOptions): {
  state: CameraState;
  reason: StopReason | null;
  /** Download do reconhecedor, de 0 a 100; só em `carregando`. */
  progress: number;
  start(video: HTMLVideoElement): Promise<void>;
  stop(): void;
} {
  const [state, setState] = useState<CameraState>('idle');
  const [reason, setReason] = useState<StopReason | null>(null);
  const [progress, setProgress] = useState(0);
  const session = useRef<Session | null>(null);
  /** Uma tentativa por `start`; abortar encerra a atual em qualquer fase. */
  const attempt = useRef<AbortController | null>(null);
  const handsRef = useRef(onHands);
  useLayoutEffect(() => {
    handsRef.current = onHands;
  });

  const teardown = useCallback(() => {
    attempt.current?.abort();
    attempt.current = null;
    const s = session.current;
    session.current = null;
    if (!s) return;
    cancelAnimationFrame(s.raf);
    s.wake?.release();
    s.stream.getTracks().forEach((t) => t.stop());
    s.video.srcObject = null;
    s.recognizer?.close();
  }, []);

  const finish = useCallback(
    (next: CameraState, why: StopReason | null = null) => {
      teardown();
      setReason(why);
      setState(next);
    },
    [teardown],
  );

  const stop = useCallback(() => finish('idle'), [finish]);

  const start = useCallback(
    async (video: HTMLVideoElement) => {
      teardown();
      setReason(null);
      setProgress(0);
      if (!window.isSecureContext) return setState('inseguro');
      if (!navigator.mediaDevices?.getUserMedia || !canRecognizeHands()) return setState('sem-suporte');

      const control = new AbortController();
      const { signal } = control;
      attempt.current = control;
      setState('pedindo');
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (e) {
        if (!signal.aborted) finish(errorState(e));
        return;
      }
      // cancelado ou saiu da página com o pedido aberto: a luz da câmera apaga já
      if (signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const s: Session = { stream, video, raf: 0, wake: null, recognizer: null };
      session.current = s;
      if (document.visibilityState === 'hidden') return finish('idle', 'aba');
      stream.getTracks().forEach((t) =>
        t.addEventListener('ended', () => {
          if (session.current === s) finish('erro', 'desconectada');
        }),
      );
      setState('carregando');

      try {
        video.srcObject = stream;
        // sem esperar: o laço só lê quando há quadro
        void video.play().catch(() => undefined);
        const recognizer = await createHandRecognizer(signal, (f) => {
          if (!signal.aborted) setProgress(Math.floor(f * 100));
        });
        if (signal.aborted) return recognizer.close();
        s.recognizer = recognizer;

        let nextAt = 0;
        const tick = () => {
          const now = performance.now();
          if (now >= nextAt && video.readyState >= 2 && video.videoWidth > 0) {
            let hands: DetectedHand[];
            try {
              hands = recognizer.detect(video, now);
            } catch {
              return finish('erro'); // a placa de vídeo reiniciou, ou a detecção falhou
            }
            const end = performance.now();
            nextAt = end - now > SLOW_MS ? end + 2 * (end - now) : now + MIN_GAP_MS;
            handsRef.current(hands, now);
            // quem recebe pode ter chamado stop(): o laço não pode se reagendar
            if (session.current !== s) return;
          }
          s.raf = requestAnimationFrame(tick);
        };
        s.raf = requestAnimationFrame(tick);
        s.wake = keepScreenOn();
        setState('ativa');
      } catch (e) {
        if (!signal.aborted) finish('erro', e instanceof DownloadError ? 'download' : null);
      }
    },
    [teardown, finish],
  );

  // A câmera não pode ficar acesa numa aba em segundo plano.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && session.current) finish('idle', 'aba');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [finish]);

  useEffect(() => teardown, [teardown]);

  return { state, reason, progress, start, stop };
}
