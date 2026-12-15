import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPitchDetector, createSmoother } from '../../audio/pitch';
import { keepScreenOn } from '../../lib/wakeLock';

export type MicState =
  | 'idle'
  | 'pedindo'
  | 'ouvindo'
  | 'negado'
  | 'sem-microfone'
  | 'inseguro'
  | 'sem-suporte'
  | 'erro';

const BUFFER_SIZE = 4096;
/**
 * Quanto a última leitura fica na tela depois que a corda deixa de ser ouvida.
 * Cordas agudas (a Mi aguda, sobretudo no violão) decaem rápido; sem isso a nota
 * e a instrução sumiam antes de dar tempo de ler.
 */
export const HOLD_MS = 2000;
/** Quanto esperar o AudioContext ligar antes de dar o microfone por perdido (só com `onReading`). */
export const CONTEXT_START_MS = 2000;

interface Session {
  stream: MediaStream;
  ctx: AudioContext;
  raf: number;
  wake: { release(): void } | null;
  /** Prazo para o contexto ligar. */
  watchdog?: ReturnType<typeof setTimeout>;
}

function errorState(e: unknown): MicState {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'negado';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'sem-microfone';
  return 'erro';
}

/**
 * Chama `lost` se o contexto não chegar a `running` em `CONTEXT_START_MS`, ou se sair de `running`
 * depois (uma ligação ou a Siri no iPhone: `suspended` ou `interrupted`).
 */
function watchContext(s: Session, lost: () => void): void {
  const { ctx } = s;
  if (!ctx.state) return;
  const running = () => ctx.state === 'running';
  let started = running();
  ctx.addEventListener?.('statechange', () => {
    if (running()) started = true;
    else if (started) lost();
  });
  if (!started) {
    s.watchdog = setTimeout(() => {
      if (!running()) lost();
    }, CONTEXT_START_MS);
  }
}

export interface MicPitchOptions {
  /**
   * Chamado a cada quadro com a saída do suavizador, sem o `HOLD_MS`: `null` assim que a nota se
   * perde. `now` é o relógio do quadro. Trocar a função não reinicia o microfone.
   */
  onReading?: (freq: number | null, now: number) => void;
}

export function useMicPitch(opts?: MicPitchOptions): {
  state: MicState;
  freq: number | null;
  start(): Promise<void>;
  stop(): void;
} {
  const [state, setState] = useState<MicState>('idle');
  const [freq, setFreq] = useState<number | null>(null);
  const session = useRef<Session | null>(null);
  const attempt = useRef(0);
  const mounted = useRef(true);
  const onReading = useRef(opts?.onReading);
  useLayoutEffect(() => {
    onReading.current = opts?.onReading;
  });

  const teardown = useCallback(() => {
    const s = session.current;
    session.current = null;
    if (!s) return;
    cancelAnimationFrame(s.raf);
    clearTimeout(s.watchdog);
    s.wake?.release();
    s.stream.getTracks().forEach((t) => t.stop());
    void s.ctx.close().catch(() => {});
  }, []);

  const stop = useCallback(() => {
    attempt.current++;
    teardown();
    if (mounted.current) {
      setFreq(null);
      setState('idle');
    }
  }, [teardown]);

  const start = useCallback(async () => {
    teardown();
    const id = ++attempt.current;
    setFreq(null);
    if (!window.isSecureContext) return setState('inseguro');
    if (!navigator.mediaDevices?.getUserMedia) return setState('sem-suporte');
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return setState('sem-suporte');

    setState('pedindo');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      if (id === attempt.current && mounted.current) setState(errorState(e));
      return;
    }
    if (id !== attempt.current || !mounted.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    let ctx: AudioContext | null = null;
    try {
      ctx = new Ctor();
      // no iOS Safari, um contexto criado após await pode ficar 'suspended'
      void ctx.resume?.()?.catch?.(() => {});
      const analyser = ctx.createAnalyser();
      analyser.fftSize = BUFFER_SIZE;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const detect = createPitchDetector(BUFFER_SIZE);
      const smoother = createSmoother(5);
      const buf = new Float32Array(BUFFER_SIZE);
      const sampleRate = ctx.sampleRate;
      const s: Session = { stream, ctx, raf: 0, wake: null };
      session.current = s;
      let heardAt = -Infinity;
      const tick = (now: number) => {
        analyser.getFloatTimeDomainData(buf);
        const f = smoother.push(detect(buf, sampleRate)?.freq ?? null);
        if (onReading.current) {
          onReading.current(f, now);
          // a função pode ter chamado stop(): o laço não pode se reagendar
          if (session.current !== s) return;
        }
        if (f !== null) {
          heardAt = now;
          setFreq(f);
        } else if (now - heardAt > HOLD_MS) {
          setFreq(null);
        }
        s.raf = requestAnimationFrame(tick);
      };
      s.raf = requestAnimationFrame(tick);
      // Permissão revogada, microfone desconectado ou contexto parado: sem isto, quem acompanha as
      // leituras só receberia silêncio. Só com `onReading`; o afinador segue como era.
      if (onReading.current) {
        const lost = () => {
          if (session.current !== s) return;
          stop();
          setState('erro');
        };
        stream.getTracks().forEach((t) => t.addEventListener?.('ended', lost));
        watchContext(s, lost);
      }
      s.wake = keepScreenOn();
      setState('ouvindo');
    } catch (e) {
      session.current = null;
      stream.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => {});
      setState('erro');
    }
  }, [teardown, stop]);

  // O indicador de microfone não pode ficar aceso numa aba em segundo plano.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && session.current) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stop]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      attempt.current++;
      teardown();
    };
  }, [teardown]);

  return { state, freq, start, stop };
}
