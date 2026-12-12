import { url } from '../lib/url';
import { midiToFreq, type A4 } from '../theory/pitch';
import type { StrumEvent } from './schedule';

type ToneModule = typeof import('tone');
type Sampler = InstanceType<ToneModule['Sampler']>;

export type PlayResult = { ok: true } | { ok: false; reason: 'load-failed' };

/** Quanto esperar o `start()` (resume do AudioContext) antes de desistir e avisar. */
export const START_TIMEOUT_MS = 1500;

/** Quanto esperar o download das amostras antes de desistir e avisar. */
export const SAMPLES_TIMEOUT_MS = 10000;

/** Duração (s) de cada nota; o Sampler repete as notas entre as amostras e deixa soar. */
const NOTE_SECONDS = 2.5;

// Amostras de violão (uma a cada terça menor); o Sampler afina as notas intermediárias.
// Arquivos usam `s` no lugar de `#` (G#2 -> Gs2.mp3).
const SAMPLE_NOTES = ['D2', 'F2', 'G#2', 'B2', 'D3', 'F3', 'G#3', 'B3', 'D4', 'F4', 'G#4', 'B4', 'D5'];

let tone: ToneModule | null = null;
let loading: Promise<ToneModule> | null = null;
let inFlight: Promise<PlayResult> | null = null;
let samplerLoading: Promise<Sampler> | null = null;

/** Carrega o módulo do Tone.js uma única vez (compartilhado com o metrônomo). */
export function loadTone(): Promise<ToneModule> {
  loading ??= import('tone').then(
    (m) => (tone = m),
    (e: unknown) => {
      loading = null; // deixa tentar de novo no próximo toque
      throw e;
    },
  );
  return loading;
}

/** O módulo do Tone.js se já foi carregado; permite chamar `start()` de forma síncrona no gesto. */
export function getLoadedTone(): ToneModule | null {
  return tone;
}

function createSampler(T: ToneModule): Promise<Sampler> {
  const urls = Object.fromEntries(SAMPLE_NOTES.map((n) => [n, `${n.replace('#', 's')}.mp3`]));
  return new Promise<Sampler>((resolve, reject) => {
    const sampler: Sampler = new T.Sampler({
      urls,
      baseUrl: url('samples/violao/'),
      release: 0.8,
      onload: () => resolve(sampler),
      onerror: (e: Error) => reject(e),
    }).toDestination();
    sampler.volume.value = -6;
  });
}

/** Um único Sampler, criado (e baixado) uma vez; falha libera nova tentativa no próximo toque. */
function loadSampler(T: ToneModule): Promise<Sampler> {
  samplerLoading ??= createSampler(T).catch((e: unknown) => {
    samplerLoading = null;
    throw e;
  });
  return samplerLoading;
}

/**
 * Aquece só o módulo do Tone.js (JS), com o navegador ocioso: não gasta dados com as amostras
 * de quem nunca toca. Nunca rejeita.
 */
export function preloadAudio(): Promise<void> {
  return loadTone().then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Aquece o módulo e baixa as amostras quando há intenção de tocar (apontar/focar o botão), para
 * que o primeiro toque soe sem espera. Nunca rejeita.
 */
export function preloadSamples(): Promise<void> {
  return loadTone()
    .then((T) => loadSampler(T))
    .then(
      () => undefined,
      () => undefined,
    );
}

/** Velocidade por posição na batida: cai de ~0.9 a ~0.75, com uma variação pequena e fixa. */
function velocityAt(i: number, n: number): number {
  const ramp = n > 1 ? i / (n - 1) : 0;
  const wobble = i % 2 === 0 ? 0.02 : -0.02;
  return Math.min(1, Math.max(0.1, 0.9 - 0.15 * ramp + wobble));
}

/** true se `p` resolver antes do prazo; false se rejeitar ou demorar demais. */
function settlesInTime(p: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), ms);
    p.then(
      () => {
        clearTimeout(t);
        resolve(true);
      },
      () => {
        clearTimeout(t);
        resolve(false);
      },
    );
  });
}

async function strum(
  events: StrumEvent[],
  opts: { onNote?: (stringIndex: number) => void; a4?: A4 },
): Promise<PlayResult> {
  try {
    // Com o módulo já carregado, `start()` roda de forma síncrona, ainda dentro do gesto:
    // no WebKit a ativação do usuário expira e um resume() fora dela fica pendente para sempre.
    const T = tone ?? (await loadTone());
    const started = settlesInTime(T.start(), START_TIMEOUT_MS);
    const sampler = loadSampler(T);
    const samplerOk = settlesInTime(sampler, SAMPLES_TIMEOUT_MS);
    if (!(await started) || !(await samplerOk)) return { ok: false, reason: 'load-failed' };
    const synth = await sampler;
    const t0 = T.now();
    const draw = T.getDraw();
    events.forEach((e, i) => {
      const time = t0 + e.offsetMs / 1000;
      synth.triggerAttackRelease(
        midiToFreq(e.midi, opts.a4 ?? 440),
        NOTE_SECONDS,
        time,
        velocityAt(i, events.length),
      );
      if (opts.onNote) {
        const cb = opts.onNote;
        draw.schedule(() => cb(e.stringIndex), time);
      }
    });
    return { ok: true };
  } catch {
    return { ok: false, reason: 'load-failed' };
  }
}

/**
 * Toca uma batida. Nunca rejeita. Enquanto uma batida ainda está começando (carregando o
 * módulo ou esperando o `start()`), novos pedidos são ignorados e recebem a MESMA promessa
 * pendente: um segundo toque impaciente não agenda a batida duas vezes.
 */
export function playStrum(
  events: StrumEvent[],
  opts: { onNote?: (stringIndex: number) => void; a4?: A4 } = {},
): Promise<PlayResult> {
  if (inFlight) return inFlight;
  const p = strum(events, opts).finally(() => {
    if (inFlight === p) inFlight = null;
  });
  inFlight = p;
  return p;
}
