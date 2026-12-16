import { useEffect, useMemo, useRef, useState } from 'react';
import {
  maestroSilence,
  maestroStrum,
  maestroVolume,
  preloadSamples,
  unlockAudio,
} from '../../audio/engine';
import { shouldShowIosNotice } from '../../audio/iosNotice';
import { MAESTRO_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { strumSchedule, voicingMidis } from '../../audio/schedule';
import type { ProgressionState } from '../../lib/progressionState';
import { cueFor, gestureChord, type GestureCue } from '../../maestro/chords';
import { createConductor } from '../../maestro/conductor';
import { readHands, type Degree, type DetectedHand, type HandsReading, type Point } from '../../maestro/gestures';
import { chordNotes, formatDegree, getTuning } from '../../theory';
import { noVoicingMessage, voicingDiagram } from '../chord/diagram';
import { Fretboard } from '../fretboard/Fretboard';
import { useSettings } from '../settings/useSettings';
import { cameraMessage } from './cameraMessages';
import { GESTURE_FINGERS, GestureHand } from './GestureHand';
import { firstVoicing, resolveChord } from './ProgressionBuilder';
import { useHandCamera } from './useHandCamera';
import styles from './MaestroPanel.module.css';

export interface MaestroPanelProps {
  state: ProgressionState;
  /** Tipo de acorde da página: vale quando a mão do tipo não aparece. */
  kind: GestureCue['kind'];
  /** Em uso. Quando vira `false` por fora (o loop tocou), a câmera desliga. */
  on: boolean;
  onChange: (on: boolean) => void;
}

const DEGREES = [1, 2, 3, 4, 5, 6, 7] as const;

const GESTURE_NAMES: Record<Degree, string> = {
  0: 'mão fechada',
  1: '1 dedo',
  2: '2 dedos',
  3: '3 dedos',
  4: '4 dedos',
  5: 'mão aberta',
  6: 'indicador e mínimo',
  7: 'polegar e mínimo',
};
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const KIND_NAMES: Record<GestureCue['kind'], string> = {
  triades: 'tríade (3 notas)',
  tetrades: 'tétrade (4 notas)',
};
const KIND_FINGERS: Record<GestureCue['kind'], string> = {
  triades: '1 a 3 dedos',
  tetrades: '4 ou 5 dedos',
};

/** Ligações entre os 21 pontos da mão, para desenhar sobre o vídeo. */
const CHAINS = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [0, 17],
];

/** Quanto uma dica precisa durar para trocar a da tela: sem isso ela pisca a cada quadro. */
const HINT_MS = 400;

/** Média por quadro acima da qual o aparelho é lento demais, e por quanto tempo ela é medida. */
const SLOW_FRAME_MS = 200;
const SLOW_CHECK_MS = 3000;
const SLOW_MESSAGE = 'Seu aparelho está lento para isso. Segure cada gesto um pouco mais.';

/**
 * O que muda a cada quadro e não vai para a tela. `volume` é o último enviado ao motor; `frames` e
 * `elapsed` medem o ritmo das leituras.
 */
const LIVE = { tilted: false, sounding: false, volume: 0, hint: '', hintSince: 0, lastAt: 0, frames: 0, elapsed: 0 };

interface View {
  cue: GestureCue | null;
  /** Porcentagem, de 5 em 5. */
  volume: number;
  hint: string;
}
const EMPTY: View = { cue: null, volume: 80, hint: '' };

/** Desenha as mãos sobre o vídeo: a do acorde com pontos na cor do tema, a outra com pontos brancos. */
function drawHands(canvas: HTMLCanvasElement, video: HTMLVideoElement, hands: DetectedHand[], main: 'Left' | 'Right') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = (canvas.width = video.videoWidth);
  const h = (canvas.height = video.videoHeight);
  const at = (p: Point): [number, number] => [p.x * w, p.y * h];
  const color = getComputedStyle(canvas).color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { hand, points } of hands) {
    const lines = new Path2D();
    for (const chain of CHAINS) {
      chain.forEach((i, n) => (n === 0 ? lines.moveTo(...at(points[i]!)) : lines.lineTo(...at(points[i]!))));
    }
    // branco sobre preto: aparece em qualquer fundo
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.stroke(lines);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke(lines);
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(...at(p), 5, 0, 2 * Math.PI);
      ctx.fillStyle = hand === main ? color : '#fff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = hand === main ? '#fff' : '#000';
      ctx.stroke();
    }
  }
}

/** Modo Maestro: tocar a progressão com gestos na frente da câmera. */
export function MaestroPanel({ state, kind, on, onChange }: MaestroPanelProps) {
  const { tonic, mode, bars } = state;
  const { tuning: tuningId, leftHanded, labelMode } = useSettings();
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const mainSide = leftHanded ? 'direita' : 'esquerda';
  const otherSide = leftHanded ? 'esquerda' : 'direita';

  const [view, setView] = useState<View>(EMPTY);
  const [audioFailed, setAudioFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [position, setPosition] = useState(0);
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(shouldShowIosNotice()), []);

  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const live = useRef({ ...LIVE });

  const chordOf = (cue: GestureCue) => gestureChord(cue, tonic, mode);
  const conductor = useMemo(
    () => createConductor(kind, { chordKey: (cue) => gestureChord(cue, tonic, mode).symbol }),
    [kind, tonic, mode],
  );

  // ---------- guia ----------
  const { playable, skipped } = useMemo(() => {
    const steps = bars.flat().map((token) => ({
      symbol: resolveChord(token, tonic, mode)?.symbol ?? formatDegree(token),
      cue: cueFor(token, tonic, mode),
    }));
    return {
      // `sounds`: como o gesto escreve o acorde; a cifra da progressão pode ter outra grafia (bVI em Lá menor)
      playable: steps.flatMap(({ symbol, cue }) =>
        cue ? [{ symbol, cue, sounds: gestureChord(cue, tonic, mode).symbol }] : [],
      ),
      skipped: [...new Set(steps.filter((s) => !s.cue).map((s) => s.symbol))],
    };
  }, [bars, tonic, mode]);
  useEffect(() => setPosition(0), [playable]);
  const next = playable[position];

  // ---------- leitura ----------
  function play(cue: GestureCue, volume: number) {
    const chord = chordOf(cue);
    const voicing = firstVoicing(chord, tuning);
    if (!voicing) maestroSilence();
    else {
      void maestroStrum(strumSchedule(voicingMidis(voicing, tuning), 'down'), volume).then((r) => setAudioFailed(!r.ok));
    }
    if (next?.sounds === chord.symbol) setPosition((position + 1) % playable.length);
  }

  function hintFor(r: HandsReading | null): string {
    if (!r) return `Não vejo sua mão ${mainSide}. Levante-a na frente da câmera.`;
    const seen = `Vejo sua mão ${mainSide}: ${GESTURE_NAMES[r.degree]}${r.tilted ? ', inclinada' : ''}.`;
    return r.volume === null ? `${seen} Levante a ${otherSide} para mudar o volume.` : seen;
  }

  /** Avisa, uma vez, se as leituras vêm devagar demais. */
  function checkPace(now: number) {
    const l = live.current;
    // uma pausa longa (o computador dormiu) não é lentidão: conta no máximo 1 s
    if (l.lastAt) {
      l.elapsed += Math.min(now - l.lastAt, 1000);
      l.frames++;
    }
    l.lastAt = now;
    if (l.elapsed < SLOW_CHECK_MS) return;
    if (l.elapsed / l.frames > SLOW_FRAME_MS) setSlow(true);
    l.elapsed = l.frames = 0;
  }

  function onHands(hands: DetectedHand[], now: number) {
    const v = video.current;
    const l = live.current;
    checkPace(now);
    const aspect = v && v.videoHeight > 0 ? v.videoWidth / v.videoHeight : 4 / 3;
    const reading = readHands(hands, { aspect, leftHanded, wasTilted: l.tilted });
    if (reading) l.tilted = reading.tilted; // mão que falha num quadro não perde a inclinação

    const out = conductor.push(reading, now);
    if (out.play) {
      play(out.play, out.volume);
      l.volume = out.volume;
    } else if (l.sounding && !out.current) maestroSilence();
    else if (out.current && Math.abs(out.volume - l.volume) >= 0.01) {
      maestroVolume(out.volume);
      l.volume = out.volume;
    }
    l.sounding = out.current !== null;

    if (v && canvas.current) drawHands(canvas.current, v, hands, leftHanded ? 'Right' : 'Left');

    const hint = hintFor(reading);
    if (hint !== l.hint) {
      l.hint = hint;
      l.hintSince = now;
    }
    const steady = now - l.hintSince >= HINT_MS;
    const volume = Math.round(out.volume * 20) * 5;
    setView((cur) => {
      const shown = steady ? hint : cur.hint;
      return cur.cue === out.current && cur.volume === volume && cur.hint === shown
        ? cur
        : { cue: out.current, volume, hint: shown };
    });
  }

  const camera = useHandCamera({ onHands });
  const active = camera.state === 'ativa';
  const busy = camera.state === 'pedindo' || camera.state === 'carregando';

  // Ao parar, ou ao mudar o tom ou o tipo com a câmera ligada, o acorde antigo se cala e a leitura
  // recomeça: a mão parada toca o acorde do tom novo.
  useEffect(() => {
    if (!active) return;
    return () => {
      maestroSilence();
      conductor.reset();
      live.current = { ...LIVE };
      setView(EMPTY);
    };
  }, [active, conductor]);

  // O loop tocou, "Parar câmera", seção fechada ou ilha desmontada.
  const { stop } = camera;
  useEffect(() => {
    if (!on) return;
    return stop;
  }, [on, stop]);

  // com a câmera ligada, o vídeo e o acorde cabem na tela sem a pessoa rolar com a mão no ar
  useEffect(() => {
    if (active) top.current?.scrollIntoView?.({ block: 'start' });
  }, [active]);

  function activate() {
    unlockAudio();
    void preloadSamples();
    setAudioFailed(false);
    setPosition(0);
    onChange(true);
    void camera.start(video.current!);
  }

  // ---------- render ----------
  const chord = view.cue && chordOf(view.cue);
  const voicing = useMemo(() => chord && firstVoicing(chord, tuning), [chord?.symbol, tuning]);
  const message = cameraMessage(camera.state, camera.reason);
  const ready = camera.state === 'carregando' && camera.progress >= 100;
  const simple = (degree: GestureCue['degree'], tilted = false) => gestureChord({ degree, tilted, kind }, tonic, mode).symbol;

  let buttonLabel = 'Tentar de novo';
  if (active) buttonLabel = 'Parar câmera';
  else if (busy) buttonLabel = 'Cancelar';
  else if (camera.state === 'idle') buttonLabel = 'Ativar câmera';

  return (
    <details
      className={styles.panel}
      data-testid="maestro"
      onToggle={(e) => {
        if (!e.currentTarget.open) onChange(false);
      }}
    >
      <summary className={styles.summary}>
        <span className={styles.name}>Modo Maestro</span>{' '}
        <span className={styles.tagline}>toque com as mãos, pela câmera</span>
      </summary>

      <div className={styles.body} ref={top}>
        {!active && (
          <ul className={styles.intro}>
            <li>
              Levante os dedos na frente da câmera e o acorde toca: uma mão escolhe o acorde, a outra cuida do volume.
            </li>
            <li>Funciona melhor no computador, com boa luz e as duas mãos dentro da imagem.</li>
            <li>Na primeira vez, baixa cerca de 11 MB.</li>
            {ios && <li>No iPhone, desligue o modo silencioso para ouvir.</li>}
            <li>
              <strong>A imagem da câmera é analisada no seu aparelho e não sai dele.</strong>
            </li>
          </ul>
        )}

        <div className={styles.bar}>
          {/* um botão só, que muda de função: o foco do teclado não se perde */}
          <button
            type="button"
            className={active || busy ? styles.secondary : styles.primary}
            onPointerDown={() => void preloadSamples()}
            onClick={(e) => {
              if (e.detail > 1) return; // o 2º clique de um clique duplo cancelaria o 1º
              if (active || busy) onChange(false);
              else activate();
            }}
          >
            {buttonLabel}
          </button>
          <p role="status" className={styles.status}>
            {ready ? 'Preparando… A página pode travar por alguns segundos.' : message}
            {active && slow && ` ${SLOW_MESSAGE}`}
          </p>
        </div>
        {camera.state === 'carregando' && (
          <div className={styles.download}>
            <progress max={100} value={camera.progress} aria-label="Download do reconhecedor de mãos" />
            <span aria-hidden="true">{camera.progress}%</span>
          </div>
        )}
        {audioFailed && (
          <p role="alert" className={styles.notice}>
            {MAESTRO_AUDIO_FAILED_MESSAGE}
          </p>
        )}

        <div className={styles.stage} hidden={!active && camera.state !== 'carregando'}>
          <div className={styles.camera} aria-hidden="true">
            <video ref={video} className={styles.frame} playsInline muted />
            <canvas ref={canvas} className={styles.frame} hidden={!active} />
          </div>
          {active && (
            <section className={styles.guide} aria-label="Próximo acorde da progressão">
              <div className={styles.next} data-testid="maestro-guia">
                {next ? (
                  <>
                    <p className={styles.nextChord}>Próximo: {next.symbol}</p>
                    <div className={styles.pair}>
                      {/* na ordem em que a pessoa se vê: esquerda à esquerda */}
                      {(['esquerda', 'direita'] as const).map((side) =>
                        side === mainSide ? (
                          <p key={side} className={styles.cue}>
                            <GestureHand fingers={GESTURE_FINGERS[next.cue.degree]} side={side} tilted={next.cue.tilted} />
                            <span>
                              Mão {side}: {GESTURE_NAMES[next.cue.degree]}
                              {next.cue.tilted && ', inclinada'}
                            </span>
                          </p>
                        ) : (
                          <p key={side} className={styles.cue}>
                            <GestureHand fingers={GESTURE_FINGERS[next.cue.kind === 'triades' ? 3 : 5]} side={side} />
                            <span>
                              Mão {side}: {KIND_FINGERS[next.cue.kind]}
                            </span>
                          </p>
                        ),
                      )}
                    </div>
                    {chord?.symbol === next.sounds && (
                      <p>É o mesmo acorde. Feche a mão e abra de novo para repetir.</p>
                    )}
                  </>
                ) : (
                  <p>Nenhum acorde desta progressão tem gesto. Toque livre com os gestos abaixo.</p>
                )}
              </div>
              {next && skipped.length > 0 && (
                <p className={styles.muted}>
                  {skipped.join(', ')} não {skipped.length > 1 ? 'têm' : 'tem'} gesto neste tom: a guia pula.
                </p>
              )}
            </section>
          )}
          {active && (
            <section className={styles.now} aria-label="Acorde atual">
              <div className={styles.reading}>
                <p className={styles.chord} data-testid="maestro-acorde">
                  {chord ? chord.symbol : '–'}
                </p>
                <dl className={styles.facts}>
                  <div>
                    <dt>Grau</dt>
                    <dd>{chord ? formatDegree(chord.degree) : '–'}</dd>
                  </div>
                  <div>
                    <dt>Tipo</dt>
                    <dd>{view.cue ? KIND_NAMES[view.cue.kind] : '–'}</dd>
                  </div>
                  <div>
                    <dt>Volume</dt>
                    <dd>{view.volume}%</dd>
                  </div>
                </dl>
              </div>
              <div className={styles.diagram}>
                {chord && voicing && (
                  <Fretboard
                    tuning={tuning}
                    orientation="vertical"
                    {...voicingDiagram(chord.symbol, voicing, tuning, labelMode, chordNotes(chord.root, chord.quality))}
                    leftHanded={leftHanded}
                  />
                )}
                {chord && !voicing && <p className={styles.muted}>{noVoicingMessage(chord.symbol, tuning.name)}</p>}
              </div>
              <p className={styles.hint}>{view.hint}</p>
            </section>
          )}
        </div>

        <section className={styles.gestures} aria-label="Gestos">
          <div className={styles.block}>
            <h3 id="maestro-mao-acorde" className={styles.title}>
              Mão {mainSide}: escolhe o acorde
            </h3>
            <ul className={styles.cards} aria-labelledby="maestro-mao-acorde">
              {DEGREES.map((d) => (
                <li key={d} className={styles.card}>
                  <GestureHand fingers={GESTURE_FINGERS[d]} side={mainSide} />
                  <span>{capital(GESTURE_NAMES[d])}</span>
                  <b className={styles.cardChord}>{simple(d)}</b>
                </li>
              ))}
              <li className={styles.card}>
                <GestureHand fingers={GESTURE_FINGERS[0]} side={mainSide} />
                <span>{capital(GESTURE_NAMES[0])}</span>
                <b>silêncio</b>
              </li>
              <li className={styles.card}>
                <GestureHand fingers={GESTURE_FINGERS[1]} side={mainSide} tilted />
                <span>Mão inclinada</span>
                <b>
                  {simple(1)} vira {simple(1, true)}
                </b>
              </li>
            </ul>
            <p className={styles.muted}>
              Inclinar muda o clima: o acorde maior (alegre) vira menor (triste), e o contrário. Para repetir o mesmo
              acorde, feche a mão e abra de novo.
            </p>
          </div>
          <div className={styles.block}>
            <h3 id="maestro-mao-volume" className={styles.title}>
              Mão {otherSide}: volume e tipo
            </h3>
            <ul className={styles.cards} aria-labelledby="maestro-mao-volume">
              <li className={styles.card}>
                <GestureHand fingers={GESTURE_FINGERS[5]} side={otherSide} moves />
                <span>Mais alta ou mais baixa</span>
                <b>som forte ou fraco</b>
              </li>
              {(['triades', 'tetrades'] as const).map((k) => (
                <li key={k} className={styles.card}>
                  <GestureHand fingers={GESTURE_FINGERS[k === 'triades' ? 3 : 5]} side={otherSide} />
                  <span>{KIND_FINGERS[k]}</span>
                  <b>
                    {k === 'triades' ? '3' : '4'} notas: {gestureChord({ degree: 1, tilted: false, kind: k }, tonic, mode).symbol}
                  </b>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </details>
  );
}
