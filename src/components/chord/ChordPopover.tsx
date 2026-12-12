import { useStore } from '@nanostores/react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { chordPath } from '../../lib/chordRoutes';
import { $settings } from '../../stores/settings';
import {
  MVP_QUALITY_IDS,
  ROOTS,
  chordNamePt,
  chordNotes,
  chordSymbol,
  generateVoicings,
  getTuning,
  parseChordSymbol,
  toPitchClass,
  type ChordQualityId,
  type SpelledNote,
  type TuningId,
} from '../../theory';
import { Fretboard } from '../fretboard/Fretboard';
import { voicingDiagram } from './diagram';
import styles from './ChordPopover.module.css';

export interface ChordPopoverProps {
  symbol: string;
  label?: string;
  /** Afinação fixa (ex.: na página de uma afinação). Sem ela, segue `$settings.tuning`. */
  tuning?: TuningId;
}

export interface ResolvedChord {
  root: SpelledNote;
  quality: ChordQualityId;
  rootSlug: string;
  /** Símbolo na grafia do site (♯/♭ unicode): "Am", "F♯m7", "Bm7(♭5)". */
  text: string;
  /** Página do acorde; `null` para tipos sem página no MVP (ex.: E9). */
  href: string | null;
}

/**
 * Símbolo → acorde, slug da raiz e página. A raiz vai pela altura (D♭ → do-sustenido).
 * Com `tuning`, a página já abre nessa afinação (`?afinacao=`).
 */
export function resolveChord(symbol: string, tuning?: TuningId): ResolvedChord | null {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return null;
  const { root, quality } = parsed;
  const pc = toPitchClass(root);
  const rootSlug = ROOTS.find((r) => toPitchClass(r.note) === pc)!.slug;
  return {
    root,
    quality,
    rootSlug,
    text: chordSymbol(root, quality),
    href: MVP_QUALITY_IDS.includes(quality) ? chordPath(rootSlug, quality, tuning, true) : null,
  };
}

/** Tolerância para o mouse sair do chip e chegar ao popover. */
const CLOSE_DELAY_MS = 150;
const GAP = 8;

/** Computador (mouse) × toque; lido na hora do evento, sem listener. */
function canHover(): boolean {
  return typeof window.matchMedia !== 'function' || window.matchMedia('(hover: hover)').matches;
}

function supportsAnchor(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('anchor-name: --a');
}

/** Sem anchor positioning: abaixo do chip, ou acima se não couber; dentro da tela na horizontal. */
function placeByRect(chip: HTMLElement, pop: HTMLElement): void {
  const a = chip.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  let top = a.bottom + GAP;
  if (top + h > vh && a.top - GAP - h >= 0) top = a.top - GAP - h;
  const left = Math.min(Math.max(GAP, a.left + a.width / 2 - w / 2), Math.max(GAP, vw - w - GAP));
  pop.style.top = `${top}px`;
  pop.style.left = `${left}px`;
}

/**
 * Nome de acorde no texto (`<Acorde s="Am" />`) que mostra o diagrama num popover nativo.
 * Computador: hover e foco abrem, clique navega. Toque: 1º toque abre, 2º navega; tocar
 * fora fecha. Esc fecha sempre. Fechado, não calcula digitação nem escuta o documento.
 */
export function ChordPopover({ symbol, label, tuning }: ChordPopoverProps) {
  const chord = useMemo(() => resolveChord(symbol, tuning), [symbol, tuning]);
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const chipRef = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchDown = useRef(false); // foco vindo de um toque: quem abre é o clique
  const refocusing = useRef(false); // Esc devolve o foco sem reabrir

  const cancelClose = () => clearTimeout(closeTimer.current);
  const show = () => {
    cancelClose();
    setOpen(true);
  };
  const hide = () => {
    cancelClose();
    setOpen(false);
  };
  const hideLater = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  useEffect(() => cancelClose, []);

  // aberto: top layer, posição e listeners do documento (só enquanto aberto)
  useLayoutEffect(() => {
    const pop = popRef.current;
    const chip = chipRef.current;
    if (!open || !pop || !chip) return;
    if (typeof pop.showPopover === 'function' && !pop.matches(':popover-open')) pop.showPopover();

    const anchored = supportsAnchor();
    const place = () => placeByRect(chip, pop);
    if (!anchored) place();

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      hide();
      refocusing.current = true;
      chip.focus();
      refocusing.current = false;
    };
    const onDown = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    if (!anchored) {
      window.addEventListener('scroll', place, { passive: true, capture: true });
      window.addEventListener('resize', place);
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', place, { capture: true });
      window.removeEventListener('resize', place);
      if (typeof pop.hidePopover === 'function' && pop.matches(':popover-open')) pop.hidePopover();
    };
  }, [open]);

  if (!chord) return <>{label ?? symbol}</>;

  const popId = `acorde-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const anchorStyle = { anchorName: `--${popId}` } as CSSProperties;
  const popStyle = { positionAnchor: `--${popId}` } as CSSProperties;

  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && canHover()) show();
  };
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && canHover()) hideLater();
  };
  const onFocus = () => {
    if (refocusing.current) return;
    if (touchDown.current && !canHover()) return;
    show();
  };
  const onBlur = (e: FocusEvent) => {
    if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) hide();
  };
  const onClick = (e: MouseEvent) => {
    touchDown.current = false;
    if (canHover()) return; // computador: o link navega
    if (!open) {
      e.preventDefault(); // 1º toque só abre
      show();
    } else if (!chord.href) {
      hide(); // sem página: o botão alterna
    }
  };
  const chipProps = {
    ref: chipRef,
    className: styles.chip,
    style: anchorStyle,
    'aria-describedby': popId,
    onPointerEnter,
    onPointerLeave,
    onPointerDown: (e: PointerEvent) => {
      touchDown.current = e.pointerType === 'touch';
    },
    onPointerCancel: () => {
      touchDown.current = false;
    },
    onFocus,
    onClick,
  };
  const text = label ?? chord.text;

  return (
    <span ref={wrapRef} className={styles.wrap} onBlur={onBlur}>
      {chord.href ? (
        <a href={chord.href} {...chipProps}>
          {text}
        </a>
      ) : (
        <button type="button" {...chipProps}>
          {text}
        </button>
      )}
      <span
        ref={popRef}
        id={popId}
        popover="manual"
        role="tooltip"
        className={styles.popover}
        style={popStyle}
        data-open={open ? '' : undefined}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      >
        {open && <PopoverBody chord={chord} tuningId={tuning} />}
      </span>
    </span>
  );
}

/** Conteúdo do popover: só montado quando aberto (a digitação é calculada aqui). */
function PopoverBody({ chord, tuningId }: { chord: ResolvedChord; tuningId: TuningId | undefined }) {
  const { tuning: saved, leftHanded, labelMode } = useStore($settings);
  const tuning = getTuning(tuningId ?? saved) ?? getTuning('padrao')!;
  const { root, quality, text } = chord;
  const voicing = useMemo(() => generateVoicings(root, quality, tuning, { limit: 1 })[0], [root, quality, tuning]);
  const notes = useMemo(() => chordNotes(root, quality), [root, quality]);

  return (
    <>
      <span className={styles.head}>
        <span className={`chord-name ${styles.symbol}`}>{text}</span>
        <span className={styles.name}>{chordNamePt(root, quality)}</span>
      </span>
      {voicing ? (
        <span className={styles.diagram} data-diagram="">
          <Fretboard
            tuning={tuning}
            orientation="vertical"
            {...voicingDiagram(text, voicing, tuning, labelMode, notes)}
            leftHanded={leftHanded}
          />
        </span>
      ) : (
        <span className={styles.empty}>
          Não achamos uma digitação confortável de {text} nesta afinação.
        </span>
      )}
      {chord.href && (
        <a className={styles.more} href={chordPath(chord.rootSlug, quality, tuning.id, tuningId !== undefined)}>
          Ver acorde completo
        </a>
      )}
    </>
  );
}
