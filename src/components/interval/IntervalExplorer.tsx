import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { playNotes, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { INTERVAL_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import {
  intervalTitle,
  resolveIntervalParam,
  resolveRootParam,
  resolveTuningParam,
} from '../../lib/intervalRoutes';
import { replaceSearch, writeParam } from '../../lib/urlState';
import { isMotionReduced, updateSettings } from '../settings/actions';
import { useSettings } from '../settings/useSettings';
import { $settings } from '../../stores/settings';
import {
  ROOTS,
  getInterval,
  getTuning,
  spelledInterval,
  intervalShapes,
  notePt,
  noteSymbol,
  type IntervalId,
  type TuningId,
} from '../../theory';
import { LabelModeToggle } from '../chord/LabelModeToggle';
import { TuningSelect } from '../chord/TuningSelect';
import { Fretboard, type FretboardMarker } from '../fretboard/Fretboard';
import { IntervalPicker } from './IntervalPicker';
import styles from './IntervalExplorer.module.css';

export interface IntervalExplorerProps {
  /** Página do intervalo: fixo, sem seletor. Sem ele (índice), o seletor lê e grava `?intervalo=`. */
  intervalId?: IntervalId;
}

/** Espaço entre as duas notas em "Subindo"/"Descendo". */
const GAP_MS = 600;
/** O destaque some este tempo depois da última nota. */
const CLEAR_MS = 500;
const MAX_FRET = 24;
/** Casas mínimas à vista num diagrama (um intervalo de casas curto não vira um toco). */
const MIN_ROWS = 4;
const DEFAULT_ROOT = 'la';
const DEFAULT_INTERVAL: IntervalId = 'quinta-justa';

/** O que está aceso no primeiro diagrama. */
type Lit = 'root' | 'targets' | 'both';

type PlayKind = 'up' | 'down' | 'together';

const PLAY_BUTTONS: { kind: PlayKind; label: string }[] = [
  { kind: 'up', label: 'Subindo' },
  { kind: 'down', label: 'Descendo' },
  { kind: 'together', label: 'Juntas' },
];

/** Ferramenta de intervalo: tônica, afinação, rótulos, os dois desenhos no braço e "Ouvir". */
export function IntervalExplorer({ intervalId }: IntervalExplorerProps) {
  const { labelMode, leftHanded } = useSettings();

  const [tuningId, setTuningId] = useState<TuningId>(() => $settings.get().tuning);
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const [rootSlug, setRootSlug] = useState(DEFAULT_ROOT);
  const [pickedId, setPickedId] = useState<IntervalId>(DEFAULT_INTERVAL);
  const id = intervalId ?? pickedId;
  const [lit, setLit] = useState<Lit | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);

  /** Cada execução (e cada troca de intervalo/tônica/afinação) troca a geração: destaques velhos param. */
  const gen = useRef(0);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  /** Execução esperando o áudio carregar: o motor devolveria a mesma promessa. */
  const loading = useRef(false);

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(shouldShowIosNotice()), []);
  useIdleAudioPreload();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(clearTimer.current);
    };
  }, []);

  // a URL manda (antes da pintura); parâmetro inválido cai no padrão e some da URL
  useLayoutEffect(() => {
    const saved = $settings.get().tuning;
    const t = resolveTuningParam(window.location.search, saved);
    setTuningId(t.tuning);
    if (t.canonicalSearch !== null) replaceSearch(t.canonicalSearch);
    else if (!new URLSearchParams(window.location.search).has('afinacao') && saved !== 'padrao') {
      writeParam('afinacao', saved);
    }
    const r = resolveRootParam(window.location.search);
    setRootSlug(r.root);
    if (r.canonicalSearch !== null) replaceSearch(r.canonicalSearch);
    if (!intervalId) {
      const i = resolveIntervalParam(window.location.search);
      setPickedId(i.id);
      if (i.canonicalSearch !== null) replaceSearch(i.canonicalSearch);
    } else if (new URLSearchParams(window.location.search).has('intervalo')) {
      // na página do intervalo, `?intervalo=` não manda em nada: sai da URL
      writeParam('intervalo', null);
    }
    // só na montagem: depois, quem escreve na URL são os controles
  }, []);

  // a grafia da tônica pode mudar (Lá♭ + 2m → Sol♯ → Lá): a letra da nota do intervalo tem de bater
  const base = (ROOTS.find((r) => r.slug === rootSlug) ?? ROOTS.find((r) => r.slug === DEFAULT_ROOT)!).note;
  const { root, target } = spelledInterval(base, id);
  const info = getInterval(id);
  const shapes = useMemo(() => intervalShapes(tuning, root, id), [tuning, root, id]);

  function stopHighlight() {
    gen.current++;
    clearTimeout(clearTimer.current);
    setLit(null);
  }

  function chooseTuning(t: TuningId) {
    stopHighlight();
    setTuningId(t);
    updateSettings({ tuning: t });
    writeParam('afinacao', t === 'padrao' ? null : t);
  }

  function chooseRoot(slug: string) {
    stopHighlight();
    setRootSlug(slug);
    writeParam('tonica', slug === DEFAULT_ROOT ? null : slug);
  }

  function chooseInterval(next: IntervalId) {
    stopHighlight();
    setPickedId(next);
    writeParam('intervalo', next === DEFAULT_INTERVAL ? null : next);
  }

  async function play(kind: PlayKind) {
    if (loading.current) return;
    const first = shapes[0];
    if (!first) return;
    stopHighlight();
    const my = gen.current;
    const low = first.rootMidi;
    const high = low + info.semitones;
    const midis = kind === 'down' ? [high, low] : [low, high];
    const roles: Lit[] =
      kind === 'up' ? ['root', 'targets'] : kind === 'down' ? ['targets', 'root'] : ['both', 'both'];
    const highlight = !isMotionReduced();
    loading.current = true;
    const result = await playNotes(midis, kind === 'together' ? 'together' : 'sequence', {
      gapMs: GAP_MS,
      ...(highlight
        ? {
            onNote: (i: number) => {
              if (!mounted.current || gen.current !== my) return;
              setLit(roles[i]!);
              if (i === midis.length - 1) {
                clearTimeout(clearTimer.current);
                clearTimer.current = setTimeout(() => {
                  if (mounted.current && gen.current === my) setLit(null);
                }, CLEAR_MS);
              }
            },
          }
        : {}),
    });
    loading.current = false;
    if (mounted.current) setAudioFailed(!result.ok);
  }

  const notesMode = labelMode === 'notas';
  const rootLabel = notesMode ? noteSymbol(root) : '1';
  // "4aum/5dim" não cabe na bolinha: no braço, o trítono aparece como ♭5
  const targetLabel = notesMode ? noteSymbol(target) : id === 'tritono' ? '♭5' : info.short;
  const rootLit = lit === 'root' || lit === 'both';
  const targetsLit = lit === 'targets' || lit === 'both';
  const n = info.semitones;
  const heading = `${notePt(root)} → ${notePt(target)}: ${n} ${n === 1 ? 'semitom' : 'semitons'}`;

  return (
    <div className={styles.explorer}>
      {!intervalId && <IntervalPicker value={id} onChange={chooseInterval} />}

      <div className={styles.roots} role="group" aria-label="Tônica">
        {ROOTS.map((r) => (
          <button
            key={r.slug}
            type="button"
            className={styles.pickButton}
            aria-pressed={r.slug === rootSlug}
            onClick={() => chooseRoot(r.slug)}
          >
            {notePt(r.note)}
          </button>
        ))}
      </div>

      <div className={styles.controls}>
        <TuningSelect value={tuningId} onChange={chooseTuning} />
        <LabelModeToggle />
      </div>

      {labelMode === 'dedos' && (
        <p className={styles.hint}>Nos intervalos, mostramos os graus no lugar dos dedos.</p>
      )}

      <h3 className={styles.heading}>{heading}</h3>

      <div className={styles.shapes}>
        {shapes.map((shape, index) => {
          const on = index === 0;
          const markers: FretboardMarker[] = [
            {
              string: shape.rootString,
              fret: shape.rootFret,
              label: rootLabel,
              isRoot: true,
              active: on && rootLit,
            },
            ...shape.targets.map((t) => ({
              string: t.string,
              fret: t.fret,
              label: targetLabel,
              active: on && targetsLit,
            })),
          ];
          // a casa 0 aparece fora do braço (acima da pestana): o diagrama começa na casa 1
          const from = Math.max(1, shape.frets.from);
          const to = Math.min(MAX_FRET, Math.max(shape.frets.to, from + MIN_ROWS - 1));
          return (
            <figure key={shape.rootString} className={styles.shape}>
              <figcaption className={styles.shapeLabel}>{shape.label}</figcaption>
              <div className={styles.board}>
                <Fretboard
                  tuning={tuning}
                  orientation="vertical"
                  frets={{ from, to }}
                  markers={markers}
                  leftHanded={leftHanded}
                  fretMarkers
                  ariaLabel={`${intervalTitle(id)} a partir de ${notePt(root)}, ${shape.label.toLowerCase()}, afinação ${tuning.name}`}
                />
              </div>
              <ul className={styles.targets}>
                {shape.targets.map((t) => (
                  <li key={`${t.string}-${t.fret}`}>{t.text}</li>
                ))}
              </ul>
            </figure>
          );
        })}
      </div>

      {intervalId && tuningId !== 'padrao' && (
        <p className={styles.hint} data-tuning-note>
          Os desenhos seguem a afinação {tuning.name}. O texto da página usa a afinação padrão.
        </p>
      )}

      <div
        className={styles.play}
        role="group"
        aria-label="Ouvir o intervalo"
        onPointerDown={() => void preloadSamples()}
        onFocus={() => void preloadSamples()}
      >
        {PLAY_BUTTONS.map((b) => (
          <button key={b.kind} type="button" className={styles.playButton} onClick={() => void play(b.kind)}>
            {b.label}
          </button>
        ))}
        <div role="status" className={styles.status}>
          {audioFailed && INTERVAL_AUDIO_FAILED_MESSAGE}
        </div>
      </div>

      {iosNotice && (
        <div className={styles.notice}>
          <p>No iPhone, desligue o modo silencioso para ouvir.</p>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => {
              dismissIosNotice();
              setIosNotice(false);
            }}
          >
            Entendi
          </button>
        </div>
      )}
    </div>
  );
}
