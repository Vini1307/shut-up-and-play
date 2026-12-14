import type { Tuning, Voicing } from '../../theory';
import styles from './Fretboard.module.css';

export interface FretboardMarker {
  string: number; // índice da corda, grave → agudo (0 = mais grave)
  fret: number; // 0 = corda solta
  label?: string;
  isRoot?: boolean;
  /** Nota soando agora (ex.: "Ouvir a escala"); quem chama não marca nada com animação reduzida. */
  active?: boolean;
}

export interface FretboardProps {
  tuning: Tuning;
  orientation: 'vertical' | 'horizontal';
  frets: { from: number; to: number };
  markers: FretboardMarker[];
  muted?: number[];
  barre?: Voicing['barre'];
  leftHanded: boolean;
  vibrating?: number[];
  ariaLabel: string;
  /**
   * Inlays e números de casa também na vertical (braço inteiro/desenhos de escala no celular).
   * Na horizontal eles já aparecem sempre; os diagramas de acorde deixam desligado.
   */
  fretMarkers?: boolean;
}

/* Unidades do viewBox. O SVG escala com o contêiner (width: 100%). */
const STRING_GAP = 20;
const FRET_GAP = 26;
const DOT_R = 8.5;
const SIDE = 26; // margem lateral: rótulo "5ª" de um lado, simetria do outro
const HEAD = 26; // faixa do X/O acima da pestana
const FOOT = 8;
const NUT = 5;
const INLAYS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);

/** Geometria comum: posição de corda (eixo transversal) e de casa (eixo longitudinal). */
interface Layout {
  width: number;
  height: number;
  /** Centro de um ponto (corda, casa) no SVG; casa 0 = antes da pestana. */
  point(string: number, fret: number): { x: number; y: number };
  /** Linha da corda inteira. */
  stringLine(string: number): { x1: number; y1: number; x2: number; y2: number };
  /** Linha do traste que fecha a casa `fret` (fret = from - 1 é a pestana/primeiro traste). */
  fretLine(fret: number): { x1: number; y1: number; x2: number; y2: number };
  neck: { x: number; y: number; width: number; height: number };
}

function verticalLayout(n: number, from: number, to: number, lefty: boolean): Layout {
  const rows = to - from + 1;
  const left = SIDE + STRING_GAP / 2;
  const top = HEAD;
  const span = (n - 1) * STRING_GAP;
  const sx = (s: number) => left + (lefty ? n - 1 - s : s) * STRING_GAP;
  const fy = (fret: number) => top + (fret - from + 1) * FRET_GAP; // linha que fecha a casa
  return {
    width: left * 2 + span,
    height: top + rows * FRET_GAP + FOOT,
    point: (s, fret) => ({
      x: sx(s),
      y: fret === 0 ? top - HEAD / 2 : fy(fret) - FRET_GAP / 2,
    }),
    stringLine: (s) => ({ x1: sx(s), y1: top, x2: sx(s), y2: fy(to) }),
    fretLine: (fret) => ({ x1: left, y1: fy(fret), x2: left + span, y2: fy(fret) }),
    neck: { x: left - STRING_GAP / 2, y: top, width: span + STRING_GAP, height: rows * FRET_GAP },
  };
}

function horizontalLayout(n: number, from: number, to: number, lefty: boolean): Layout {
  const cols = to - from + 1;
  const open = HEAD; // coluna das cordas soltas, antes da pestana
  const top = STRING_GAP;
  const len = cols * FRET_GAP;
  const width = open * 2 + len;
  // destro: pestana à esquerda; canhoto: à direita. Grave embaixo nos dois.
  const mx = (x: number) => (lefty ? width - x : x);
  const sy = (s: number) => top + (n - 1 - s) * STRING_GAP;
  const fx = (fret: number) => open + (fret - from + 1) * FRET_GAP;
  return {
    width,
    height: top * 2 + (n - 1) * STRING_GAP + FOOT,
    point: (s, fret) => ({
      x: mx(fret === 0 ? open / 2 : fx(fret) - FRET_GAP / 2),
      y: sy(s),
    }),
    stringLine: (s) => ({ x1: mx(open), y1: sy(s), x2: mx(fx(to)), y2: sy(s) }),
    fretLine: (fret) => ({ x1: mx(fx(fret)), y1: sy(n - 1), x2: mx(fx(fret)), y2: sy(0) }),
    neck: {
      x: lefty ? width - open - len : open,
      y: top - STRING_GAP / 2,
      width: len,
      height: (n - 1) * STRING_GAP + STRING_GAP,
    },
  };
}

function Marker({ m, x, y }: { m: FretboardMarker; x: number; y: number }) {
  const open = m.fret === 0;
  const cls = [
    styles.marker,
    open ? styles.open : '',
    m.isRoot ? styles.root : '',
    m.active ? styles.active : '',
  ]
    .filter(Boolean)
    .join(' ');
  const r = open ? DOT_R - 1.5 : DOT_R;
  const side = r * 2;
  return (
    <g
      className={cls}
      data-string={m.string}
      data-fret={m.fret}
      data-active={m.active ? '' : undefined}
    >
      {m.isRoot ? (
        <rect x={x - r} y={y - r} width={side} height={side} rx={r * 0.38} />
      ) : (
        <circle cx={x} cy={y} r={r} />
      )}
      {m.label ? (
        <text
          x={x}
          y={y}
          className={styles.label}
          data-long={m.label.length > 1 ? '' : undefined}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {m.label}
        </text>
      ) : null}
    </g>
  );
}

/**
 * Braço/diagrama único do site. Só apresenta: tudo vem por props (sem stores), para ser
 * reaproveitado no cartão de acorde, no popover e nas escalas.
 * Vertical = diagrama de acorde (cabeça em cima). Horizontal = braço inteiro.
 */
export function Fretboard({
  tuning,
  orientation,
  frets,
  markers,
  muted = [],
  barre,
  leftHanded,
  vibrating = [],
  ariaLabel,
  fretMarkers = false,
}: FretboardProps) {
  const n = tuning.strings.length;
  const { from, to } = frets;
  const vertical = orientation === 'vertical';
  const L = (vertical ? verticalLayout : horizontalLayout)(n, from, to, leftHanded);
  const showNut = from <= 1;
  const strings = Array.from({ length: n }, (_, s) => s);
  const fretNums = Array.from({ length: to - from + 1 }, (_, k) => from + k);
  const markFrets = !vertical || fretMarkers;
  // número da casa ao lado do braço (vertical): do lado do "5ª", espelhado no canhoto
  const sideX = leftHanded ? L.width - SIDE / 2 - 2 : SIDE / 2 + 2;

  let barreEl = null;
  if (barre) {
    const a = L.point(barre.fromString, barre.fret);
    const b = L.point(barre.toString, barre.fret);
    const thick = DOT_R * 1.5;
    barreEl = vertical ? (
      <rect
        className={styles.barre}
        x={Math.min(a.x, b.x) - thick / 2}
        y={a.y - thick / 2}
        width={Math.abs(b.x - a.x) + thick}
        height={thick}
        rx={thick / 2}
      />
    ) : (
      <rect
        className={styles.barre}
        x={a.x - thick / 2}
        y={Math.min(a.y, b.y) - thick / 2}
        width={thick}
        height={Math.abs(b.y - a.y) + thick}
        rx={thick / 2}
      />
    );
  }

  return (
    <svg
      className={styles.board}
      data-orientation={orientation}
      viewBox={`0 0 ${L.width} ${L.height}`}
      role="img"
      aria-label={ariaLabel}
      focusable="false"
    >
      <rect className={styles.neck} {...L.neck} rx={2} />

      {/* inlays (braço inteiro e, com `fretMarkers`, na vertical), para se localizar */}
      {markFrets &&
        fretNums
          .filter((f) => INLAYS.has(f))
          .map((f) => {
            const c = L.point(0, f);
            const double = f % 12 === 0;
            if (vertical) {
              const mid = L.neck.x + L.neck.width / 2;
              return double ? (
                <g key={`i${f}`} data-inlay={f}>
                  <circle className={styles.inlay} cx={mid - STRING_GAP} cy={c.y} r={3} />
                  <circle className={styles.inlay} cx={mid + STRING_GAP} cy={c.y} r={3} />
                </g>
              ) : (
                <circle key={`i${f}`} data-inlay={f} className={styles.inlay} cx={mid} cy={c.y} r={3} />
              );
            }
            const mid = L.neck.y + L.neck.height / 2;
            return double ? (
              <g key={`i${f}`} data-inlay={f}>
                <circle className={styles.inlay} cx={c.x} cy={mid - STRING_GAP} r={3} />
                <circle className={styles.inlay} cx={c.x} cy={mid + STRING_GAP} r={3} />
              </g>
            ) : (
              <circle key={`i${f}`} data-inlay={f} className={styles.inlay} cx={c.x} cy={mid} r={3} />
            );
          })}

      {fretNums.map((f) => (
        <line key={`f${f}`} className={styles.fret} {...L.fretLine(f)} />
      ))}
      {/* pestana (casa 1 à vista) ou só o primeiro traste */}
      <line
        className={showNut ? styles.nut : styles.fret}
        strokeWidth={showNut ? NUT : undefined}
        {...L.fretLine(from - 1)}
      />

      {strings.map((s) => (
        <line
          key={`s${s}`}
          data-role="string"
          className={vibrating.includes(s) ? `${styles.string} ${styles.vibrating}` : styles.string}
          // corda grave mais grossa
          strokeWidth={0.9 + ((n - 1 - s) / Math.max(1, n - 1)) * 1.3}
          {...L.stringLine(s)}
        />
      ))}

      {/* número da casa quando o diagrama não começa na pestana (ex.: "5ª") */}
      {!showNut && vertical && !fretMarkers && (
        <text
          className={styles.fretNumber}
          x={sideX}
          y={L.point(0, from).y}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {from}ª
        </text>
      )}
      {markFrets &&
        fretNums
          .filter((f) => INLAYS.has(f) || f === from)
          .map((f) =>
            vertical ? (
              <text
                key={`n${f}`}
                data-fret-number={f}
                className={styles.fretNumber}
                x={sideX}
                y={L.point(0, f).y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {f === from && !showNut ? `${f}ª` : f}
              </text>
            ) : (
              <text
                key={`n${f}`}
                data-fret-number={f}
                className={styles.fretNumber}
                x={L.point(0, f).x}
                y={L.height - FOOT / 2}
                textAnchor="middle"
              >
                {f}
              </text>
            ),
          )}

      {muted.map((s) => {
        const { x, y } = L.point(s, 0);
        const d = DOT_R * 0.6;
        return (
          <g key={`x${s}`} className={styles.muted} data-muted={s}>
            <line x1={x - d} y1={y - d} x2={x + d} y2={y + d} />
            <line x1={x - d} y1={y + d} x2={x + d} y2={y - d} />
          </g>
        );
      })}

      {barreEl}

      {markers.map((m) => {
        const { x, y } = L.point(m.string, m.fret);
        return <Marker key={`m${m.string}-${m.fret}`} m={m} x={x} y={y} />;
      })}
    </svg>
  );
}
