import { beatsPerBar, buildBar } from './pattern';
import type { MetronomeParams } from './params';

type ToneModule = typeof import('tone');
type Synth = InstanceType<ToneModule['Synth']>;

export interface MetronomeEngine {
  /** Nunca rejeita. Com o metrônomo já tocando, equivale a `update`. */
  start(p: MetronomeParams): Promise<{ ok: boolean }>;
  /** BPM vale na hora; compasso, subdivisão, swing e acentos valem a partir do próximo compasso. */
  update(p: MetronomeParams): void;
  stop(): void;
  /** Avisa cada pulso (0 = tempo 1) na hora em que ele soa, via Tone.getDraw(). */
  onBeat(cb: (beat: number) => void): () => void;
}

/** Quanto esperar o `start()` (resume do AudioContext) antes de desistir e avisar. */
const START_TIMEOUT_MS = 1500;

const FREQ = { acento: 1760, normal: 1320, sub: 880 } as const;
/** Subdivisões soam −10 dB abaixo dos pulsos (10^(−10/20)). */
const SUB_VELOCITY = 0.316;
const CLICK_SECONDS = 0.03;

let tone: ToneModule | null = null;
let loading: Promise<ToneModule> | null = null;

function loadTone(): Promise<ToneModule> {
  loading ??= import('tone').then(
    (m) => (tone = m),
    (e: unknown) => {
      loading = null; // deixa tentar de novo no próximo toque
      throw e;
    },
  );
  return loading;
}

function settlesInTime(p: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), ms);
    p.then(
      () => (clearTimeout(t), resolve(true)),
      () => (clearTimeout(t), resolve(false)),
    );
  });
}

export function createMetronomeEngine(): MetronomeEngine {
  const listeners = new Set<(beat: number) => void>();
  let current: MetronomeParams | null = null;
  let playing = false;
  let starting: Promise<{ ok: boolean }> | null = null;
  let repeatId: number | null = null;
  /** Pulsos por compasso do repeat agendado hoje. */
  let scheduledBeats = 0;
  let synth: Synth | null = null;
  /** Sobe a cada stop(): um start() ainda carregando o Tone não pode ligar o metrônomo depois de parado. */
  let generation = 0;

  /**
   * Um repeat por compasso, em TICKS (`Ni`), não em segundos: o intervalo acompanha o BPM do
   * Transport sem reagendar e não depende da fórmula de compasso do Tone (o pulso é sempre
   * a unidade do BPM, também em 6/8 e 7/8).
   *
   * Sem cliques dobrados: só existe UM repeat ativo por vez. Mudanças de acento, subdivisão e
   * swing são lidas de `current` na virada do compasso (nada é pré-agendado além do compasso
   * em curso). Mudança de compasso que altera os pulsos: o callback da virada toca o novo
   * compasso e troca o repeat por outro com o novo intervalo, começando exatamente um compasso
   * novo à frente; o antigo é limpo no mesmo instante, então nenhum tempo 1 se perde nem repete.
   */
  function schedule(T: ToneModule, startTicks: number): void {
    const transport = T.getTransport();
    const beats = beatsPerBar(current!.meter);
    scheduledBeats = beats;
    const interval = `${beats * transport.PPQ}i`;
    repeatId = transport.scheduleRepeat((time) => onBar(T, time), interval, `${startTicks}i`);
  }

  function onBar(T: ToneModule, time: number): void {
    if (!playing || !current) return;
    const p = current;
    const transport = T.getTransport();
    const ppq = transport.PPQ;
    const beats = beatsPerBar(p.meter);
    const barStart = Math.round(transport.getTicksAtTime(time));

    /*
     * Cada clique e cada pulso visual é um evento do Transport, posicionado em ticks a partir
     * do início do compasso: (1) Transport.cancel() em stop() os remove, então nada soa depois
     * de parar; (2) uma troca de BPM no meio do compasso não desloca nada, pois a grade de
     * ticks acompanha o BPM. O que cai exatamente no início do compasso toca já, com `time`.
     */
    const at = (ticks: number, fn: (t: number) => void) => {
      if (ticks <= 0) fn(time);
      else transport.schedule((t) => playing && fn(t), `${barStart + ticks}i`);
    };
    for (let b = 0; b < beats; b++) {
      at(b * ppq, (t) => T.getDraw().schedule(() => listeners.forEach((cb) => cb(b)), t));
    }
    for (const c of buildBar(p)) {
      at(Math.round(c.atBeats * ppq), (t) =>
        synth?.triggerAttackRelease(FREQ[c.level], CLICK_SECONDS, t, c.level === 'sub' ? SUB_VELOCITY : 1),
      );
    }

    if (beats !== scheduledBeats) {
      const barStart = Math.round(transport.getTicksAtTime(time));
      if (repeatId !== null) transport.clear(repeatId);
      schedule(T, barStart + beats * transport.PPQ);
    }
  }

  async function begin(p: MetronomeParams): Promise<{ ok: boolean }> {
    const gen = generation;
    current = p;
    try {
      // Com o módulo já carregado, `start()` roda síncrono, ainda dentro do gesto do usuário.
      const T = tone ?? (await loadTone());
      if (!(await settlesInTime(T.start(), START_TIMEOUT_MS))) return { ok: false };
      if (gen !== generation) return { ok: true };
      if (playing) return { ok: true };
      synth ??= new T.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.02 },
      }).toDestination();
      const transport = T.getTransport();
      const latest = current ?? p; // update() ou start() durante o carregamento valem mais que `p`
      current = latest;
      transport.bpm.value = latest.bpm;
      playing = true;
      schedule(T, 0);
      transport.start();
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  return {
    start(p) {
      if (playing) {
        this.update(p);
        return Promise.resolve({ ok: true });
      }
      if (starting) {
        current = p; // pedido repetido durante o arranque: só vale o parâmetro mais novo
        return starting;
      }
      const run = begin(p).finally(() => {
        starting = null;
      });
      starting = run;
      return run;
    },
    update(p) {
      current = p;
      if (playing && tone) tone.getTransport().bpm.value = p.bpm;
    },
    stop() {
      playing = false;
      generation++;
      if (!tone) return;
      const transport = tone.getTransport();
      if (repeatId !== null) transport.clear(repeatId);
      repeatId = null;
      transport.stop();
      transport.cancel(); // remove também os cliques e pulsos já agendados no Transport
      tone.getDraw().cancel();
      synth?.dispose(); // corta qualquer som já enviado ao áudio
      synth = null;
    },
    onBeat(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
