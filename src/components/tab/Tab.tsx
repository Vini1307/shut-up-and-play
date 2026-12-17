import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { playSteps, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { TAB_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { $tabPlaying } from '../../stores/tabPlayback';
import {
  annotationRows,
  columnOffsets,
  describeTab,
  layoutTab,
  parseTab,
  tabSteps,
  type TabLayout,
} from '../../tab';
import { getTuning, type TuningId } from '../../theory';
import { isMotionReduced } from '../settings/actions';
import styles from './Tab.module.css';

export interface TabProps {
  /** Tab no subconjunto do alphaTex (ver `src/tab/parse.ts`). */
  src: string;
  tuning?: TuningId;
  bpm?: number;
  /** Colunas por tempo: 2 = colcheias. */
  subdivision?: number;
  caption: string;
  /** Texto abaixo do botão "Ouvir". Escalas trocam: elas não têm música de exemplo da técnica. */
  note?: string;
  /**
   * Com "Repetir" ao lado de "Ouvir": repete sem buraco até parar. O botão que está
   * tocando vira "Parar"; trocar a tab ou o andamento e sair da página também param o som.
   */
  loop?: boolean;
  /** A pausa abafa as cordas. Sem isto, a nota anterior segue soando por cima dela. */
  muteRests?: boolean;
  /** `false` se a página já mostra o aviso do modo silencioso do iPhone em outro lugar. */
  iosHint?: boolean;
}

/** Texto padrão abaixo do botão "Ouvir". */
export const TAB_SOUND_NOTE =
  'O som mostra as notas e o ritmo. O jeito da técnica você ouve na música de exemplo.';

/** Quanto a tab espera, depois que a pessoa a rola, para voltar a acompanhar a coluna acesa. */
const USER_SCROLL_MS = 2000;

/** Uma coluna da grade: o texto de cada linha (anotações em cima, depois as cordas). */
interface GridColumn {
  cells: string[];
  width: number;
}

/**
 * As colunas da grade com os mesmos caracteres de `tabToText`: as linhas de anotação são
 * recortadas nas larguras das colunas; o que passa da última coluna fica nela e transborda.
 */
function gridColumns(layout: TabLayout): GridColumn[] {
  const { rows, widths } = layout;
  const offsets = columnOffsets(widths);
  const annotations = annotationRows(layout).map((r) => [...r.text]);
  return widths.map((width, c) => {
    const last = c === widths.length - 1;
    const from = offsets[c]!;
    const ann = annotations.map((chars) =>
      (last ? chars.slice(from) : chars.slice(from, from + width)).join('').padEnd(width, ' '),
    );
    const strings = rows.map((row) => row[c]!.padEnd(width, '-'));
    return { cells: [...ann, ...strings], width };
  });
}

/**
 * Tab de exercício: a grade monoespaçada (legível sem JS), a legenda, a versão em texto e
 * "Ouvir", que toca os passos e acende a coluna atual.
 */
export function Tab({ src, tuning: tuningId = 'padrao', bpm = 80, subdivision = 2, caption, note = TAB_SOUND_NOTE, loop = false, muteRests = false, iosHint = true }: TabProps) {
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const id = useId();

  const parsed = useMemo(() => {
    try {
      const cols = parseTab(src, tuning.strings.length);
      const layout = layoutTab(cols, tuning);
      return {
        layout,
        grid: gridColumns(layout),
        annotationCount: annotationRows(layout).length,
        steps: tabSteps(cols, tuning),
        lines: describeTab(cols, tuning),
      };
    } catch (e) {
      // a integridade do conteúdo garante tabs válidas; em DEV, um erro aparece logo
      if (import.meta.env.DEV) throw e;
      return null;
    }
  }, [src, tuning]);

  const [active, setActive] = useState<number | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);
  /** Só com `loop`: o botão que está tocando. */
  const [playing, setPlaying] = useState<'once' | 'loop' | null>(null);

  /** Cada execução (ou outra tab começando) troca a geração: destaques velhos param. */
  const gen = useRef(0);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Fim garantido do destaque: o Tone descarta o último callback de tela se ele atrasar. */
  const endTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  /** Execução esperando o áudio carregar: o motor devolveria a mesma promessa. */
  const loading = useRef(false);
  /** Só com `loop`: o som pedido por último. Abortar cala na hora. */
  const sound = useRef<AbortController | null>(null);

  const scroller = useRef<HTMLDivElement>(null);
  /** Última posição já vista, da tab ou da pessoa: se mudou desde então, a pessoa rolou. */
  const seenLeft = useRef(0);
  /** Até quando a pessoa manda na rolagem (`Infinity` com o dedo na tab). */
  const userUntil = useRef(0);
  const userScrolled = () => (userUntil.current = Date.now() + USER_SCROLL_MS);
  /** A folga de 1 px é do navegador, que arredonda `scrollLeft`. */
  function noticeScroll(box: HTMLElement) {
    if (Math.abs(box.scrollLeft - seenLeft.current) <= 1) return;
    seenLeft.current = box.scrollLeft;
    if (userUntil.current !== Infinity) userScrolled();
  }

  // tab mais larga que a tela: a coluna acesa continua à vista. Um salto, sem animação, e só da
  // região da tab (`scrollIntoView` poderia rolar a página)
  useLayoutEffect(() => {
    const box = scroller.current;
    const col = active === null ? null : box?.querySelector(`[data-col="${active}"]`);
    if (!box || !col) return;
    // o evento `scroll` só chega no quadro seguinte: sem isto, a tab puxaria de volta quem acabou de rolar
    noticeScroll(box);
    if (Date.now() < userUntil.current) return;
    const b = box.getBoundingClientRect();
    const c = col.getBoundingClientRect();
    if (c.left >= b.left && c.right <= b.right) return;
    box.scrollLeft += c.left - b.left - b.width / 4;
    seenLeft.current = box.scrollLeft;
  }, [active]);

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(iosHint && shouldShowIosNotice()), [iosHint]);
  useIdleAudioPreload();

  function stopHighlight() {
    gen.current++;
    clearTimeout(clearTimer.current);
    clearTimeout(endTimer.current);
    setActive(null);
  }

  function silence() {
    sound.current?.abort();
    sound.current = null;
    setPlaying(null);
  }

  function release() {
    if ($tabPlaying.get() === id) $tabPlaying.set(null);
  }

  function halt() {
    stopHighlight();
    silence();
    release();
  }

  useEffect(() => {
    if (!loop) return;
    window.addEventListener('pagehide', halt);
    return () => {
      window.removeEventListener('pagehide', halt);
      halt();
    };
  }, [loop, src, tuningId, bpm, subdivision]);

  useEffect(() => {
    mounted.current = true;
    // outra tab começou a tocar: esta apaga o destaque
    const unlisten = $tabPlaying.listen((playing) => {
      if (playing !== id) stopHighlight();
      if (playing !== null && playing !== id) silence();
    });
    return () => {
      mounted.current = false;
      unlisten();
      clearTimeout(clearTimer.current);
      clearTimeout(endTimer.current);
      release();
    };
  }, [id]);

  const stepMs = 60000 / bpm / subdivision;
  const ending = ` · ${bpm} BPM`;
  const figcaption =
    tuningId === 'padrao' ? `${caption}${ending}` : `${caption} · Afinação ${tuning.name}${ending}`;

  if (!parsed) {
    return (
      <figure className={styles.tab}>
        <pre className={styles.fallback} role="region" tabIndex={0} aria-label={`Tab: ${caption}`}>
          {src}
        </pre>
        <figcaption className={styles.caption}>{figcaption}</figcaption>
      </figure>
    );
  }

  const { layout, grid, annotationCount, steps, lines } = parsed;
  const lastColumn = steps[steps.length - 1]?.column;
  const endsInBar = layout.rows[0]?.[layout.widths.length - 1] === '|';
  const labelWidth = (layout.labels[0]?.length ?? 0) + 2;

  async function play(mode: 'once' | 'loop') {
    if (loop) halt();
    else if (loading.current) return;
    else stopHighlight();
    userUntil.current = 0;
    seenLeft.current = scroller.current?.scrollLeft ?? 0;
    const my = gen.current;
    const highlight = !isMotionReduced();
    const controller = loop ? new AbortController() : null;
    sound.current = controller;
    if (controller) setPlaying(mode);
    if (highlight || controller) $tabPlaying.set(id);
    const finish = () => {
      if (!mounted.current || gen.current !== my) return;
      setActive(null);
      setPlaying(null);
      release();
    };
    loading.current = true;
    const result = await playSteps(steps, {
      stepMs,
      ...(controller ? { signal: controller.signal, loop: mode === 'loop' } : {}),
      ...(muteRests ? { muteRests } : {}),
      ...(highlight
        ? {
            onStep: (column: number) => {
              if (!mounted.current || gen.current !== my) return;
              setActive(column);
              if (column === lastColumn && mode === 'once') {
                clearTimeout(clearTimer.current);
                clearTimer.current = setTimeout(finish, stepMs);
              }
            },
          }
        : {}),
    });
    loading.current = false;
    if (gen.current === my) {
      if (!result.ok) {
        setPlaying(null);
        release();
      } else if (mode === 'once' && (highlight || controller)) {
        // mesmo sem o último onStep (atrasado, ou a promessa era de outra tab), o destaque acaba
        endTimer.current = setTimeout(finish, (steps.length + 1) * stepMs);
      }
    }
    // o pedido que já foi calado não fala pelo que está tocando
    if (mounted.current && !controller?.signal.aborted) setAudioFailed(!result.ok);
  }

  const playButton = (mode: 'once' | 'loop', label: string, className: string | undefined) => {
    const text = playing === mode ? 'Parar' : label;
    return (
      <button
        type="button"
        className={className}
        aria-label={`${text}: ${caption}`}
        onClick={() => (playing === mode ? halt() : void play(mode))}
      >
        {text}
      </button>
    );
  };

  return (
    <figure className={styles.tab}>
      <div
        ref={scroller}
        className={styles.scroll}
        role="region"
        tabIndex={0}
        aria-label={`Tab: ${caption}`}
        onTouchStart={() => (userUntil.current = Infinity)}
        onTouchEnd={userScrolled}
        onTouchCancel={userScrolled}
        onScroll={(e) => noticeScroll(e.currentTarget)}
      >
        <div className={styles.grid} aria-hidden="true">
          <div className={styles.column} style={{ width: `${labelWidth}ch` }}>
            {Array.from({ length: annotationCount }, (_, i) => (
              <span key={`a${i}`} className={styles.cell}>
                {' '.repeat(labelWidth)}
              </span>
            ))}
            {layout.labels.map((label, i) => (
              <span key={`s${i}`} className={styles.cell}>{`${label}|-`}</span>
            ))}
          </div>
          {grid.map((col, c) => (
            <div
              key={c}
              className={styles.column}
              data-col={c}
              data-active={active === c ? 'true' : undefined}
              style={{ width: `${col.width}ch` }}
            >
              {col.cells.map((text, i) => (
                <span key={i} className={i < annotationCount ? styles.annotation : styles.cell}>
                  {text}
                </span>
              ))}
            </div>
          ))}
          {!endsInBar && (
            <div className={styles.column} style={{ width: '1ch' }}>
              {Array.from({ length: annotationCount }, (_, i) => (
                <span key={`a${i}`} className={styles.cell}>
                  {' '}
                </span>
              ))}
              {layout.labels.map((_, i) => (
                <span key={`s${i}`} className={styles.cell}>
                  |
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <figcaption className={styles.caption}>{figcaption}</figcaption>

      <details className={styles.text}>
        <summary>Ler a tab em texto</summary>
        <ol>
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      </details>

      <div
        className={styles.play}
        onPointerDown={() => void preloadSamples()}
        onFocus={() => void preloadSamples()}
      >
        {playButton('once', 'Ouvir', styles.playButton)}
        {loop && playButton('loop', 'Repetir', styles.loopButton)}
        <div role="status" className={styles.status}>
          {audioFailed && TAB_AUDIO_FAILED_MESSAGE}
        </div>
      </div>
      <p className={styles.note}>{note}</p>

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
    </figure>
  );
}
