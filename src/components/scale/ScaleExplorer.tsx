import { useStore } from '@nanostores/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { playNotes, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { SCALE_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { resolveShapeParam, resolveTuningParam, scalePath, scaleTitle } from '../../lib/scaleRoutes';
import { isMotionReduced, updateSettings } from '../settings/actions';
import { $settings } from '../../stores/settings';
import {
  ROOTS,
  getTuning,
  neckPositions,
  noteSymbol,
  relativeScale,
  scaleChords,
  scaleNotes,
  scaleShapes,
  toPitchClass,
  type ScalePosition,
  type ScaleTypeId,
  type TuningId,
} from '../../theory';
import { ChordPopover } from '../chord/ChordPopover';
import { LabelModeToggle } from '../chord/LabelModeToggle';
import { TuningSelect } from '../chord/TuningSelect';
import { Fretboard, type FretboardMarker } from '../fretboard/Fretboard';
import { ScalePicker } from './ScalePicker';
import styles from './ScaleExplorer.module.css';

export interface ScaleExplorerProps {
  rootSlug: string;
  type: ScaleTypeId;
  /**
   * Relativa e acordes abaixo do braço. A página da escala passa `false`: ela já mostra os dois
   * em texto estático, legível sem JS.
   */
  showLinks?: boolean;
}

/** Espaço entre as notas de "Ouvir a escala". */
const GAP_MS = 300;
/** Braço inteiro: casas 0–15. */
const NECK_TO = 15;
const MAX_FRET = 24;
/** Largura mínima do contêiner (em rem) para o braço inteiro ficar na horizontal. */
const HORIZONTAL_MIN_REM = 40;

/** Troca só a query da URL (sem recarregar). `search` vazio remove a query. */
function replaceSearch(search: string): void {
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search + hash);
}

/** Grava (ou apaga, com `null`) um parâmetro da query, mantendo os outros. */
function writeParam(name: string, value: string | null): void {
  const params = new URLSearchParams(window.location.search);
  if (value === null) params.delete(name);
  else params.set(name, value);
  const qs = params.toString();
  replaceSearch(qs ? `?${qs}` : '');
}

const posKey = (p: { string: number; fret: number }) => `${p.string}-${p.fret}`;

/** Sobe e desce: `[a, b, c]` → `[a, b, c, b, a]`. */
function upAndDown<T>(up: T[]): T[] {
  return [...up, ...up.slice(0, -1).reverse()];
}

/**
 * Braço inteiro: uma oitava a partir da tônica mais grave, cada nota na posição mais perto
 * (em casas) da anterior, para a mão não pular pelo braço.
 */
function neckSequence(positions: ScalePosition[]): ScalePosition[] {
  const roots = positions.filter((p) => p.isRoot);
  if (roots.length === 0) return [];
  const root = roots.reduce((a, b) => (b.midi < a.midi ? b : a));
  const midis = [...new Set(positions.map((p) => p.midi))]
    .filter((m) => m >= root.midi && m <= root.midi + 12)
    .sort((a, b) => a - b);
  const out: ScalePosition[] = [root];
  for (const m of midis.slice(1)) {
    const prev = out[out.length - 1]!;
    const best = positions
      .filter((p) => p.midi === m)
      .reduce((a, b) => (Math.abs(b.fret - prev.fret) < Math.abs(a.fret - prev.fret) ? b : a));
    out.push(best);
  }
  return upAndDown(out);
}

/** Desenho: todas as posições em ordem de altura, subindo e descendo. */
function shapeSequence(positions: ScalePosition[]): ScalePosition[] {
  return upAndDown([...positions].sort((a, b) => a.midi - b.midi || a.string - b.string));
}

/**
 * Largura do contêiner ≥ 40rem → horizontal; abaixo, vertical. `null` até medir (servidor e
 * hidratação): aí o braço inteiro sai nas duas orientações e o CSS (container query) mostra
 * a certa já na 1ª pintura, sem pular de vertical para horizontal no desktop.
 */
function useWideContainer(ref: RefObject<HTMLElement | null>): boolean | null {
  const [wide, setWide] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const measure = () => setWide(el.getBoundingClientRect().width >= HORIZONTAL_MIN_REM * rem());
    if (typeof ResizeObserver === 'function') {
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    if (typeof window.matchMedia !== 'function') {
      setWide(false);
      return;
    }
    const mq = window.matchMedia(`(min-width: ${HORIZONTAL_MIN_REM}rem)`);
    const onChange = () => setWide(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [ref]);
  return wide;
}

/** Ferramenta da página de escala: seletor, afinação, rótulos, braço/desenhos e "Ouvir". */
export function ScaleExplorer({ rootSlug, type, showLinks = true }: ScaleExplorerProps) {
  const { labelMode, leftHanded, tuning: savedTuning } = useStore($settings);
  const root = ROOTS.find((r) => r.slug === rootSlug);
  const tonic = root?.note ?? ROOTS[0]!.note;

  // a afinação da página vive em estado local: a do link não mexe na salva em `$settings`
  const [tuningId, setTuningId] = useState<TuningId>(() => $settings.get().tuning);
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const [shape, setShape] = useState<number | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);

  const boardRef = useRef<HTMLDivElement>(null);
  const wide = useWideContainer(boardRef);
  /** Cada "Ouvir" (e cada troca de vista/afinação) troca a geração: destaques velhos param. */
  const gen = useRef(0);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  /** "Ouvir" esperando o áudio carregar: o motor devolveria a mesma promessa, com o 1º `onNote`. */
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

  const shapes = useMemo(() => scaleShapes(tuning, tonic, type), [tuning, tonic, type]);
  const neck = useMemo(() => neckPositions(tuning, tonic, type, 0, NECK_TO), [tuning, tonic, type]);
  const noteByPc = useMemo(
    () => new Map<number, string>(scaleNotes(tonic, type).map((n) => [toPitchClass(n), noteSymbol(n)])),
    [tonic, type],
  );

  // a URL manda (antes da pintura): ?afinacao= como na página de acorde; ?desenho= inválido
  // cai no braço inteiro e some da URL
  useLayoutEffect(() => {
    const saved = $settings.get().tuning;
    const t = resolveTuningParam(window.location.search, saved);
    setTuningId(t.tuning);
    if (t.canonicalSearch !== null) replaceSearch(t.canonicalSearch);
    else if (!new URLSearchParams(window.location.search).has('afinacao') && saved !== 'padrao') {
      writeParam('afinacao', saved);
    }
    const s = resolveShapeParam(window.location.search, shapes.length);
    setShape(s.shape);
    if (s.canonicalSearch !== null) replaceSearch(s.canonicalSearch);
    // só na montagem: depois, quem escreve na URL são os controles
  }, []);

  if (!root) return null;

  const current = shape !== null ? shapes[shape - 1] : undefined;
  const positions = current ? current.positions : neck;

  function stopHighlight() {
    gen.current++;
    clearTimeout(clearTimer.current);
    setActiveKey(null);
  }

  function chooseTuning(id: TuningId) {
    stopHighlight();
    setTuningId(id);
    updateSettings({ tuning: id });
    writeParam('afinacao', id === 'padrao' ? null : id);
  }

  function chooseView(n: number | null) {
    stopHighlight();
    setShape(n);
    writeParam('desenho', n === null ? null : String(n));
  }

  // ?afinacao=padrao explícito (com outra afinação salva) sobrevive à navegação
  const keepPadrao = tuningId === 'padrao' && savedTuning !== 'padrao';

  function navigate(slug: string, t: ScaleTypeId) {
    const target = scalePath(slug, t, { tuning: tuningId, keepPadrao });
    if (new URL(target, window.location.href).pathname === window.location.pathname) return;
    window.location.assign(target);
  }

  async function listen() {
    if (loading.current) return;
    stopHighlight();
    const my = gen.current;
    const seq = current ? shapeSequence(current.positions) : neckSequence(neck);
    if (seq.length === 0) return;
    const highlight = !isMotionReduced();
    loading.current = true;
    const result = await playNotes(
      seq.map((p) => p.midi),
      'sequence',
      {
        gapMs: GAP_MS,
        ...(highlight
          ? {
              onNote: (i: number) => {
                if (!mounted.current || gen.current !== my) return;
                setActiveKey(posKey(seq[i]!));
                if (i === seq.length - 1) {
                  clearTimeout(clearTimer.current);
                  clearTimer.current = setTimeout(() => {
                    if (mounted.current && gen.current === my) setActiveKey(null);
                  }, GAP_MS);
                }
              },
            }
          : {}),
      },
    );
    loading.current = false;
    if (mounted.current) setAudioFailed(!result.ok);
  }

  const markers: FretboardMarker[] = positions.map((p) => ({
    string: p.string,
    fret: p.fret,
    label:
      labelMode === 'notas'
        ? (noteByPc.get(((p.midi % 12) + 12) % 12) ?? p.degree)
        : p.degree,
    isRoot: p.isRoot,
    active: activeKey === posKey(p),
  }));

  /** Antes de medir, o braço inteiro vai nas duas orientações (o CSS escolhe). */
  const pending = !current && wide === null;
  const orientation: 'vertical' | 'horizontal' = current || !wide ? 'vertical' : 'horizontal';
  // A casa 0 aparece sempre fora do braço (acima/antes da pestana): o braço começa na casa 1.
  const frets = current
    ? { from: Math.max(1, current.frets.from - 1), to: Math.min(MAX_FRET, current.frets.to + 1) }
    : { from: 1, to: NECK_TO };
  const title = scaleTitle(tonic, type);
  const viewName = current ? `desenho ${current.index}` : 'braço inteiro';

  const relative = relativeScale(tonic, type);
  const relativeSlug = relative
    ? ROOTS.find((r) => toPitchClass(r.note) === toPitchClass(relative.tonic))!.slug
    : null;
  const chords = scaleChords(tonic, type);

  return (
    <div className={styles.explorer}>
      <ScalePicker rootSlug={rootSlug} type={type} onChange={navigate} />

      <div className={styles.controls}>
        <TuningSelect value={tuningId} onChange={chooseTuning} />
        <LabelModeToggle />
      </div>

      <div className={styles.views} role="group" aria-label="Vista">
        <button
          type="button"
          className={styles.pickButton}
          aria-pressed={shape === null}
          onClick={() => chooseView(null)}
        >
          Braço inteiro
        </button>
        {shapes.map((s) => (
          <button
            key={s.index}
            type="button"
            className={styles.pickButton}
            aria-pressed={shape === s.index}
            onClick={() => chooseView(s.index)}
          >
            {`Desenho ${s.index}`}
          </button>
        ))}
      </div>

      {labelMode === 'dedos' && (
        <p className={styles.hint}>Nas escalas, mostramos os graus no lugar dos dedos.</p>
      )}

      <div ref={boardRef} className={styles.boardBox}>
        {(pending ? (['vertical', 'horizontal'] as const) : ([orientation] as const)).map((o) => (
          <div
            key={o}
            className={styles.board}
            data-orientation={o}
            data-pending={pending ? '' : undefined}
          >
            <Fretboard
              tuning={tuning}
              orientation={o}
              frets={frets}
              markers={markers}
              leftHanded={leftHanded}
              fretMarkers
              ariaLabel={`${title}, ${viewName}, afinação ${tuning.name}`}
            />
          </div>
        ))}
      </div>

      <div
        className={styles.play}
        onPointerDown={() => void preloadSamples()}
        onFocus={() => void preloadSamples()}
      >
        <button type="button" className={styles.playButton} onClick={() => void listen()}>
          Ouvir a escala
        </button>
        <div role="status" className={styles.status}>
          {audioFailed && SCALE_AUDIO_FAILED_MESSAGE}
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

      {showLinks && (
        <div className={styles.below}>
          {relative && relativeSlug && (
            <section>
              <h3 className={styles.sectionTitle}>Mesmas notas, outra tônica</h3>
              <a className={styles.relative} href={scalePath(relativeSlug, relative.type, { tuning: tuningId, keepPadrao })}>
                {scaleTitle(relative.tonic, relative.type)}
              </a>
            </section>
          )}
          <section>
            <h3 className={styles.sectionTitle}>Acordes da escala</h3>
            <ul className={styles.chords}>
              {chords.map((c) => (
                <li key={`${c.degree}-${c.symbol}`}>
                  <ChordPopover symbol={c.symbol} tuning={tuningId} />
                  <span className={styles.degree}>
                    {c.note ? `${c.degree} (${c.note})` : c.degree}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
