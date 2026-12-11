import type { StrumEvent } from './schedule';

type ToneModule = typeof import('tone');
type Pluck = InstanceType<ToneModule['PluckSynth']>;

export type PlayResult = { ok: true } | { ok: false; reason: 'load-failed' };

/** Quanto esperar o `start()` (resume do AudioContext) antes de desistir e avisar. */
export const START_TIMEOUT_MS = 1500;

let tone: ToneModule | null = null;
let loading: Promise<ToneModule> | null = null;
let inFlight: Promise<PlayResult> | null = null;
// PluckSynth é monofônico e não serve de voz do PolySynth: um por corda, criado sob demanda.
const synths = new Map<number, Pluck>();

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

/**
 * Começa a baixar o Tone.js antes do toque (ao apontar/focar o botão ou com o navegador ocioso),
 * para que o `start()` rode ainda dentro do gesto do usuário. Nunca rejeita.
 */
export function preloadAudio(): Promise<void> {
  return loadTone().then(
    () => undefined,
    () => undefined,
  );
}

function synthFor(T: ToneModule, stringIndex: number): Pluck {
  let s = synths.get(stringIndex);
  if (!s) {
    s = new T.PluckSynth().toDestination();
    s.volume.value = -6;
    synths.set(stringIndex, s);
  }
  return s;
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
  opts: { onNote?: (stringIndex: number) => void },
): Promise<PlayResult> {
  try {
    // Com o módulo já carregado, `start()` roda de forma síncrona, ainda dentro do gesto:
    // no WebKit a ativação do usuário expira e um resume() fora dela fica pendente para sempre.
    const T = tone ?? (await loadTone());
    if (!(await settlesInTime(T.start(), START_TIMEOUT_MS))) {
      return { ok: false, reason: 'load-failed' };
    }
    const t0 = T.now();
    const draw = T.getDraw();
    for (const e of events) {
      const time = t0 + e.offsetMs / 1000;
      synthFor(T, e.stringIndex).triggerAttack(T.Frequency(e.midi, 'midi').toFrequency(), time);
      if (opts.onNote) {
        const cb = opts.onNote;
        draw.schedule(() => cb(e.stringIndex), time);
      }
    }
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
  opts: { onNote?: (stringIndex: number) => void } = {},
): Promise<PlayResult> {
  if (inFlight) return inFlight;
  const p = strum(events, opts).finally(() => {
    if (inFlight === p) inFlight = null;
  });
  inFlight = p;
  return p;
}
