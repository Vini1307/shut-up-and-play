import { url } from '../lib/url';
import { midiToFreq, type A4 } from '../theory/pitch';
import { parseChordSymbol } from '../theory/chords';
import { getTuning, type TuningId } from '../theory/tunings';
import { generateVoicings } from '../theory/voicings';
import type { TabStep } from '../tab/render';
import type { BatidaSlot } from './batida';
import { exclusiveSignal } from './exclusive';
import type { LoopBeat } from './loop';
import { strumSchedule, voicingMidis, type StrumDirection, type StrumEvent } from './schedule';

type ToneModule = typeof import('tone');
type Sampler = InstanceType<ToneModule['Sampler']>;
type Part = { stop(): unknown; dispose(): unknown };
type ClickSynth = InstanceType<ToneModule['Synth']>;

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
let strumInFlight: { promise: Promise<PlayResult>; signal: AbortSignal | undefined } | null = null;
/** Saída das batidas que dividem o mesmo `signal`. */
let strumOut: { signal: AbortSignal; run: (schedule: () => void) => void } | null = null;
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

/**
 * Liga o áudio, espera as amostras e chama `play` com o Sampler. Qualquer falha (módulo,
 * `start()`, amostras, prazo estourado) vira `load-failed`; nunca rejeita.
 */
async function withSampler(play: (T: ToneModule, synth: Sampler) => void): Promise<PlayResult> {
  try {
    // Com o módulo já carregado, `start()` roda de forma síncrona, ainda dentro do gesto:
    // no WebKit a ativação do usuário expira e um resume() fora dela fica pendente para sempre.
    const T = tone ?? (await loadTone());
    const started = settlesInTime(T.start(), START_TIMEOUT_MS);
    const sampler = loadSampler(T);
    const samplerOk = settlesInTime(sampler, SAMPLES_TIMEOUT_MS);
    if (!(await started) || !(await samplerOk)) return { ok: false, reason: 'load-failed' };
    play(T, await sampler);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'load-failed' };
  }
}

interface StrumOptions {
  onNote?: (stringIndex: number) => void;
  a4?: A4;
  signal?: AbortSignal;
}

function strum(events: StrumEvent[], { onNote, a4 = 440, signal }: StrumOptions): Promise<PlayResult> {
  const schedule = (T: ToneModule, synth: Sampler) => {
    const t0 = T.now();
    const draw = T.getDraw();
    events.forEach((e, i) => {
      const time = t0 + e.offsetMs / 1000;
      synth.triggerAttackRelease(
        midiToFreq(e.midi, a4),
        NOTE_SECONDS,
        time,
        velocityAt(i, events.length),
      );
      if (onNote) {
        draw.schedule(() => {
          if (!signal?.aborted) onNote(e.stringIndex);
        }, time);
      }
    });
  };
  return withSampler((T, synth) => {
    if (!signal) return schedule(T, synth);
    if (signal.aborted) return;
    if (strumOut?.signal !== signal) strumOut = { signal, run: silenceable(T, synth, signal) };
    strumOut.run(() => schedule(T, synth));
  });
}

/**
 * Toca uma batida. Nunca rejeita. Enquanto uma batida ainda está começando (carregando o
 * módulo ou esperando o `start()`), novos pedidos são ignorados e recebem a MESMA promessa
 * pendente, a não ser que a batida pendente já tenha sido calada: um segundo toque impaciente não
 * agenda a batida duas vezes. Abortar `signal` cala na hora o que soa; calada antes de carregar,
 * a batida não toca. Batidas seguidas podem usar o mesmo `signal`.
 */
export function playStrum(events: StrumEvent[], opts: StrumOptions = {}): Promise<PlayResult> {
  if (strumInFlight && !strumInFlight.signal?.aborted) return strumInFlight.promise;
  const promise = strum(events, opts).finally(() => {
    if (strumInFlight?.promise === promise) strumInFlight = null;
  });
  strumInFlight = { promise, signal: opts.signal };
  return promise;
}

/** Espaço padrão (ms) entre as notas de `playNotes` em sequência. */
const NOTES_GAP_MS = 700;
/** Velocidade fixa: no quiz de ouvido, nenhuma nota soa mais forte que a outra. */
const NOTES_VELOCITY = 0.85;

/** Descida (s) ao calar um som exclusivo: curta, só para não estalar. */
const SILENCE_FADE_SECONDS = 0.03;

let notesInFlight: Promise<PlayResult> | null = null;

/**
 * Cria uma saída própria, que some quando `signal` aborta, e devolve a função que agenda nela.
 *
 * `releaseAll()` não serve: `triggerAttackRelease` já tira a nota da lista de fontes ativas do
 * Sampler ao agendar a soltura, então não sobra nada para ele parar. E `stop()` numa fonte que
 * ainda não começou mantém o ganho marcado para o início dela, e a nota soa mesmo assim. O Sampler
 * liga cada fonte ao seu `output` na hora do ataque; trocá-lo só durante o agendamento deixa estas
 * notas, e mais nenhuma, atrás do `bus`.
 */
function silenceable(T: ToneModule, synth: Sampler, signal: AbortSignal): (schedule: () => void) => void {
  const out = synth.output;
  const bus = new T.Gain(1).connect(out);
  signal.addEventListener(
    'abort',
    () => {
      // `immediate()`: o `now()` do Tone soma a antecedência, e o som antigo ainda duraria 0,1 s
      bus.gain.linearRampTo(0, SILENCE_FADE_SECONDS, T.immediate());
      setTimeout(() => bus.dispose(), SILENCE_FADE_SECONDS * 2000);
    },
    { once: true },
  );
  return (schedule) => {
    synth.output = bus;
    try {
      schedule();
    } finally {
      synth.output = out;
    }
  };
}

/**
 * Fila de `playNotes` e `playChords`: um pedido enquanto o anterior ainda carrega recebe a MESMA
 * promessa e não agenda nada. Dentro de `playExclusive`, o som pode ser calado; calado antes de
 * carregar, nada é agendado.
 */
function requestNotes(
  schedule: (T: ToneModule, synth: Sampler, signal: AbortSignal | null) => void,
): Promise<PlayResult> {
  if (notesInFlight) return notesInFlight;
  const signal = exclusiveSignal();
  const p = withSampler((T, synth) => {
    if (signal?.aborted) return;
    if (signal) silenceable(T, synth, signal)(() => schedule(T, synth, signal));
    else schedule(T, synth, null);
  }).finally(() => {
    if (notesInFlight === p) notesInFlight = null;
  });
  notesInFlight = p;
  return p;
}

/**
 * Toca notas soltas (quiz de ouvido) no mesmo Sampler da batida: em `sequence`, uma a cada
 * `gapMs` (700 ms por padrão); em `together`, todas no mesmo instante. `onNote(i)` roda na tela
 * no instante da i-ésima nota. Nunca rejeita. Como em
 * `playStrum`, um pedido enquanto o anterior ainda carrega recebe a MESMA promessa.
 *
 * Dentro de `playExclusive`, o som pode ser calado; calado antes de carregar, nada é agendado.
 */
export function playNotes(
  midis: number[],
  mode: 'sequence' | 'together',
  opts: { gapMs?: number; onNote?: (index: number) => void } = {},
): Promise<PlayResult> {
  const gapSec = (opts.gapMs ?? NOTES_GAP_MS) / 1000;
  return requestNotes((T, synth, signal) => {
    const t0 = T.now();
    const draw = opts.onNote ? T.getDraw() : null;
    midis.forEach((m, i) => {
      const time = mode === 'sequence' ? t0 + i * gapSec : t0;
      synth.triggerAttackRelease(midiToFreq(m, 440), NOTE_SECONDS, time, NOTES_VELOCITY);
      if (draw && opts.onNote) {
        const cb = opts.onNote;
        draw.schedule(() => {
          if (!signal?.aborted) cb(i);
        }, time);
      }
    });
  });
}

/**
 * Toca uma sequência de acordes (quiz de ouvido), um a cada `gapMs`: as notas de cada acorde
 * atacam juntas e soltam quando o próximo entra; o último soa inteiro. Nunca rejeita. Divide a
 * fila e o `playExclusive` com `playNotes`.
 */
export function playChords(chords: number[][], opts: { gapMs: number }): Promise<PlayResult> {
  const gapSec = opts.gapMs / 1000;
  return requestNotes((T, synth) => {
    const t0 = T.now();
    chords.forEach((chord, i) => {
      const seconds = i < chords.length - 1 ? Math.min(NOTE_SECONDS, gapSec) : NOTE_SECONDS;
      for (const m of chord) {
        synth.triggerAttackRelease(midiToFreq(m, 440), seconds, t0 + i * gapSec, NOTES_VELOCITY);
      }
    });
  });
}

/** Palm mute na tab: a nota soa só um instante. */
const TAB_SHORT_SECONDS = 0.12;
/** `x` na tab: quase só o ataque, mais fraco que o palm mute, para não soar como nota. */
const TAB_MUTED_SECONDS = 0.03;
const TAB_MUTED_VELOCITY = 0.35;
/** Ataques do tremolo dentro de um passo. */
const TREMOLO_HITS = 4;

/** Em repetição: quanto (s) de som fica sempre agendado à frente, para um timer atrasado não abrir buraco. */
const LOOP_AHEAD_SECONDS = 2;

let stepsInFlight: { promise: Promise<PlayResult>; signal: AbortSignal | undefined } | null = null;

/**
 * Para cada passo e corda: quantos passos até a próxima nota na mesma corda (Infinity se não há).
 * Com `muteRests`, a pausa também conta: ela abafa todas as cordas.
 */
function stepsUntilNextOnString(steps: TabStep[], muteRests: boolean): Map<number, number>[] {
  const out = steps.map(() => new Map<number, number>());
  const nextAt = new Map<number, number>();
  let restAt = Infinity;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (muteRests && steps[i]!.notes.length === 0) restAt = i;
    for (const n of steps[i]!.notes) out[i]!.set(n.string, Math.min(nextAt.get(n.string) ?? Infinity, restAt) - i);
    for (const n of steps[i]!.notes) nextAt.set(n.string, i);
  }
  return out;
}

/**
 * Toca uma tab, um passo a cada `stepMs`. O passo pode ser uma nota, um acorde (notas juntas) ou
 * uma pausa (sem nota). Cada nota soa até a próxima nota da mesma corda (como na guitarra: a
 * corda só toca uma nota por vez). Palm mute soa curto; `x` é só um ataque fraco. Com `bendTo`, a
 * nota de chegada soa no meio do passo. `tremolo` ataca 4 vezes dentro do passo. `onStep(column)`
 * roda na tela no instante de cada passo. Nunca rejeita. Como em `playNotes`, um pedido enquanto
 * o anterior ainda carrega recebe a MESMA promessa, a não ser que o anterior já tenha sido calado.
 *
 * - `signal`: abortar cala na hora o que soa e o que está agendado.
 * - `loop`: repete até `signal` abortar (sem ele, toca uma vez). Cada volta é agendada antes de a
 *   anterior acabar, em hora contada desde o começo: sem buraco e sem somar atraso.
 * - `muteRests`: a pausa abafa as cordas. Sem ele, a nota segue soando por cima da pausa.
 */
export function playSteps(
  steps: TabStep[],
  opts: {
    stepMs: number;
    onStep?: (column: number) => void;
    signal?: AbortSignal;
    loop?: boolean;
    muteRests?: boolean;
  },
): Promise<PlayResult> {
  if (stepsInFlight && !stepsInFlight.signal?.aborted) return stepsInFlight.promise;
  const { signal } = opts;
  const loop = Boolean(opts.loop && signal && steps.length > 0);
  const stepSec = opts.stepMs / 1000;
  // em repetição, o que vem depois da última nota é a primeira da volta seguinte
  const until = stepsUntilNextOnString(loop ? [...steps, ...steps] : steps, opts.muteRests ?? false);

  const schedulePass = (T: ToneModule, synth: Sampler, t0: number) => {
    const draw = opts.onStep ? T.getDraw() : null;
    const hit = (midi: number, seconds: number, time: number, velocity = NOTES_VELOCITY) =>
      synth.triggerAttackRelease(midiToFreq(midi, 440), seconds, time, velocity);
    steps.forEach((step, i) => {
      const time = t0 + i * stepSec;
      const full = step.short ? TAB_SHORT_SECONDS : NOTE_SECONDS;
      step.notes.forEach((note, k) => {
        // a próxima nota na mesma corda corta esta
        const ring = (until[i]!.get(note.string) ?? Infinity) * stepSec;
        if (note.muted) {
          hit(note.midi, Math.min(TAB_MUTED_SECONDS, ring), time, TAB_MUTED_VELOCITY);
        } else if (step.tremolo) {
          const gap = stepSec / TREMOLO_HITS;
          for (let h = 0; h < TREMOLO_HITS; h++) hit(note.midi, Math.min(full, gap), time + h * gap);
        } else if (step.bendTo !== undefined && k === 0) {
          hit(note.midi, Math.min(full, stepSec / 2), time);
          hit(step.bendTo, Math.min(full, ring - stepSec / 2), time + stepSec / 2);
        } else {
          hit(note.midi, Math.min(full, ring), time);
        }
      });
      if (draw && opts.onStep) {
        const cb = opts.onStep;
        draw.schedule(() => {
          if (!signal?.aborted) cb(step.column);
        }, time);
      }
    });
  };

  const promise = withSampler((T, synth) => {
    if (signal?.aborted) return;
    const t0 = T.now();
    if (!signal) {
      schedulePass(T, synth, t0);
      return;
    }
    const inBus = silenceable(T, synth, signal);
    if (!loop) {
      inBus(() => schedulePass(T, synth, t0));
      return;
    }
    const passSec = steps.length * stepSec;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pass = 0;
    const fill = () => {
      const now = T.now();
      // aba suspensa: as voltas perdidas não tocam, e a próxima cai na mesma grade. A primeira toca
      // sempre: o relógio pode ter andado uns ms desde `t0`, e pular seria uma volta inteira muda
      if (pass > 0 && t0 + pass * passSec < now) pass = Math.ceil((now - t0) / passSec);
      for (; t0 + pass * passSec < now + LOOP_AHEAD_SECONDS; pass++) {
        const start = t0 + pass * passSec;
        inBus(() => schedulePass(T, synth, start));
      }
      timer = setTimeout(fill, (t0 + pass * passSec - LOOP_AHEAD_SECONDS - now) * 1000);
    };
    fill();
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  }).finally(() => {
    if (stepsInFlight?.promise === promise) stepsInFlight = null;
  });
  stepsInFlight = { promise, signal };
  return promise;
}

const CLICK_ACCENT_HZ = 1500;
const CLICK_HZ = 1000;
const CLICK_SECONDS = 0.03;
/** Batida abafada (`x`): o acorde soa só um instante. */
const MUTED_SECONDS = 0.05;

type CycleOwner = 'loop' | 'batida';

let clickSynth: ClickSynth | null = null;
let loopPart: Part | null = null;
/** Cada start/stop troca a geração: pedidos antigos ainda carregando se descartam. */
let loopGen = 0;
/** Quem pediu o ciclo atual (tocando ou carregando): o stop de um não derruba o do outro. */
let cycleOwner: CycleOwner | null = null;

/** Clique curto, criado uma vez (o do Metrônomo vive dentro do motor dele). */
function getClick(T: ToneModule): ClickSynth {
  clickSynth ??= new T.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.03 },
    volume: -14,
  }).toDestination();
  return clickSynth;
}

function disposePart(): void {
  if (!loopPart) return;
  loopPart.stop();
  loopPart.dispose();
  loopPart = null;
}

interface CycleVoices {
  /** Toca os eventos de uma batida a partir de `time`, cada nota com `seconds` de duração. */
  strum(evs: StrumEvent[], time: number, seconds?: number): void;
  click(accent: boolean, time: number): void;
  /** Chama `cb` na tela no instante `time` do áudio. */
  draw(cb: () => void, time: number): void;
}

/**
 * Instala um ciclo em loop no Transport (o mesmo para o montador e a batida). Só um ciclo por
 * vez: um novo descarta a Part anterior; um pedido velho que termina de carregar depois não
 * instala nada.
 */
async function runCycle<E extends { timeSec: number }>(
  events: E[],
  durationSec: number,
  onEvent: (voices: CycleVoices, time: number, e: E, index: number) => void,
  gen: number,
): Promise<PlayResult> {
  try {
    const T = tone ?? (await loadTone());
    const started = settlesInTime(T.start(), START_TIMEOUT_MS);
    const sampler = loadSampler(T);
    const samplerOk = settlesInTime(sampler, SAMPLES_TIMEOUT_MS);
    if (!(await started) || !(await samplerOk)) return { ok: false, reason: 'load-failed' };
    const synth = await sampler;
    if (gen !== loopGen) return { ok: true }; // parado ou substituído enquanto carregava
    const click = getClick(T);
    const draw = T.getDraw();
    const voices: CycleVoices = {
      strum: (evs, time, seconds = NOTE_SECONDS) =>
        evs.forEach((e, i) =>
          synth.triggerAttackRelease(
            T.Frequency(e.midi, 'midi').toFrequency(),
            seconds,
            time + e.offsetMs / 1000,
            velocityAt(i, evs.length),
          ),
        ),
      click: (accent, time) =>
        click.triggerAttackRelease(accent ? CLICK_ACCENT_HZ : CLICK_HZ, CLICK_SECONDS, time),
      draw: (cb, time) => draw.schedule(cb, time),
    };
    // Um ciclo novo substitui o antigo: nunca duas Parts tocando.
    T.getTransport().stop();
    disposePart();
    const part = new T.Part(
      (time, value) => {
        const { event, index } = value as { event: E; index: number };
        onEvent(voices, time, event, index);
      },
      events.map((event, index) => [event.timeSec, { event, index }]),
    );
    part.loop = true;
    part.loopEnd = durationSec;
    part.start(0);
    loopPart = part;
    T.getTransport().start();
    return { ok: true };
  } catch {
    return { ok: false, reason: 'load-failed' };
  }
}

function claimCycle(owner: CycleOwner): number {
  cycleOwner = owner;
  return ++loopGen;
}

/** Para o ciclo, se ele (tocando ou ainda carregando) é de `owner`. */
function stopCycle(owner: CycleOwner): void {
  if (cycleOwner !== owner) return;
  cycleOwner = null;
  loopGen++;
  disposePart();
  tone?.getTransport().stop();
}

/**
 * Toca a progressão em ciclo, com clique. `strums[barIndex][chordIndex]` é a batida para baixo
 * do acorde. Chamar de novo com o loop tocando substitui o ciclo (e para a batida). Nunca rejeita.
 */
export function startLoop(
  cycle: { beats: LoopBeat[]; durationSec: number },
  strums: StrumEvent[][][],
  opts: { onBeat?: (b: LoopBeat) => void } = {},
): Promise<PlayResult> {
  return runCycle(
    cycle.beats,
    cycle.durationSec,
    (v, time, b) => {
      v.strum(strums[b.barIndex]?.[b.chordIndex] ?? [], time);
      v.click(b.accent, time);
      if (opts.onBeat) {
        const cb = opts.onBeat;
        v.draw(() => cb(b), time);
      }
    },
    claimCycle('loop'),
  );
}

export function stopLoop(): void {
  stopCycle('loop');
}

/** Batidas para baixo e para cima da 1ª digitação do acorde (sem o baixo de `X/Y`); vazias se não há. */
function chordStrums(chord: string, tuningId: TuningId): Record<StrumDirection, StrumEvent[]> {
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const parsed = parseChordSymbol(chord.split('/')[0] ?? '');
  const voicing = parsed ? generateVoicings(parsed.root, parsed.quality, tuning, { limit: 1 })[0] : undefined;
  const midis = voicing ? voicingMidis(voicing, tuning) : [];
  return { down: strumSchedule(midis, 'down'), up: strumSchedule(midis, 'up') };
}

/**
 * Toca uma batida em ciclo com o acorde dado, e o clique nas colcheias do tempo. Usa o mesmo
 * ciclo do `startLoop`: começar um para o outro. Chamar de novo substitui o ciclo. Nunca rejeita.
 */
export function startBatida(
  cycle: { slots: BatidaSlot[]; durationSec: number },
  opts: { chord: string; tuningId: TuningId; onSlot?: (index: number) => void },
): Promise<PlayResult> {
  const { down, up } = chordStrums(opts.chord, opts.tuningId);
  return runCycle(
    cycle.slots,
    cycle.durationSec,
    (v, time, slot, index) => {
      if (slot.symbol === 'D') v.strum(down, time);
      else if (slot.symbol === 'U') v.strum(up, time);
      else if (slot.symbol === 'x') v.strum(down, time, MUTED_SECONDS);
      if (slot.onBeat) v.click(index === 0, time);
      if (opts.onSlot) {
        const cb = opts.onSlot;
        v.draw(() => cb(index), time);
      }
    },
    claimCycle('batida'),
  );
}

export function stopBatida(): void {
  stopCycle('batida');
}

export function isLooping(): boolean {
  return loopPart !== null;
}

type MaestroBus = InstanceType<ToneModule['Gain']>;

/** Descida (s) do volume do Maestro: curta, só para a mudança não estalar. */
const MAESTRO_VOLUME_RAMP_SECONDS = 0.05;

let maestroBus: MaestroBus | null = null;
/** Cada acorde, silêncio ou novo pedido troca a geração: o que ainda carrega e é velho se descarta. */
let maestroGen = 0;
/** Último volume pedido (por `maestroStrum` ou `maestroVolume`): um acorde que ainda carrega sai com ele. */
let maestroLevel = 1;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Cala o acorde do Maestro que soa (30 ms de descida); não faz nada se não há. */
function cutMaestro(T: ToneModule): void {
  const old = maestroBus;
  maestroBus = null;
  if (!old) return;
  // `immediate()`: o `now()` do Tone soma a antecedência, e o som antigo ainda duraria 0,1 s
  old.gain.linearRampTo(0, SILENCE_FADE_SECONDS, T.immediate());
  setTimeout(() => old.dispose(), SILENCE_FADE_SECONDS * 2000);
}

/**
 * Toca um acorde do Modo Maestro: corta o anterior em 30 ms e soa no `volume` (0 a 1). Fora da
 * fila do `playStrum`: se um pedido novo chega enquanto o áudio carrega, vale o mais novo e o
 * velho não toca. Nunca rejeita.
 */
export function maestroStrum(events: StrumEvent[], volume: number): Promise<PlayResult> {
  const gen = ++maestroGen;
  maestroLevel = clamp01(volume);
  return withSampler((T, synth) => {
    if (gen !== maestroGen) return;
    cutMaestro(T);
    // como em `silenceable`: o Sampler liga cada nota à saída na hora do ataque
    const out = synth.output;
    const bus = new T.Gain(maestroLevel).connect(out);
    maestroBus = bus;
    synth.output = bus;
    try {
      const t0 = T.now();
      events.forEach((e, i) =>
        synth.triggerAttackRelease(midiToFreq(e.midi, 440), NOTE_SECONDS, t0 + e.offsetMs / 1000, velocityAt(i, events.length)),
      );
    } finally {
      synth.output = out;
    }
  });
}

/** Muda o volume (0 a 1) do acorde que soa, com uma rampa curta, e do que ainda está carregando. Sem som ou sem Tone.js, só guarda o valor. */
export function maestroVolume(volume: number): void {
  maestroLevel = clamp01(volume);
  if (!tone || !maestroBus) return;
  try {
    maestroBus.gain.linearRampTo(maestroLevel, MAESTRO_VOLUME_RAMP_SECONDS, tone.immediate());
  } catch {
    // o contexto de áudio pode já ter sido fechado
  }
}

/** Cala o acorde do Maestro; um pedido que ainda carrega deixa de tocar. Nunca lança. */
export function maestroSilence(): void {
  maestroGen++;
  if (!tone) return;
  try {
    cutMaestro(tone);
  } catch {
    // idem
  }
}

/**
 * Liga o áudio dentro do gesto do clique (no WebKit a ativação do usuário expira). Com o Tone.js
 * carregado, chama `start()` na hora; senão, só começa a carregá-lo. Nunca lança.
 */
export function unlockAudio(): void {
  try {
    if (tone) void Promise.resolve(tone.start()).catch(() => undefined);
    else void preloadAudio();
  } catch {
    // sem áudio: o primeiro acorde avisa
  }
}
