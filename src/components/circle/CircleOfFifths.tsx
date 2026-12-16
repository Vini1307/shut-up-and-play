import { useRef, type KeyboardEvent } from 'react';
import {
  alternateTonic,
  chordNamePt,
  chordSymbol,
  circlePosition,
  circleSectors,
  keySignature,
  parseNote,
  type CircleSector,
  type KeyRef,
} from '../../theory';
import styles from './circle.module.css';

export interface CircleOfFifthsProps {
  selected: KeyRef;
  /** Giro do ciclo, em graus (ver `nextAngle`). */
  angle: number;
  animate: boolean;
  onSelect: (key: KeyRef) => void;
}

/** "3 sustenidos", "1 bemol" ou "nenhum sustenido nem bemol". */
export function accidentalCountPt(key: KeyRef): string {
  const notes = keySignature(key);
  if (notes.length === 0) return 'nenhum sustenido nem bemol';
  const [one, many] = notes[0]!.alt > 0 ? ['sustenido', 'sustenidos'] : ['bemol', 'bemóis'];
  return `${notes.length} ${notes.length === 1 ? one : many}`;
}

function centerLabel(key: KeyRef): string {
  const notes = keySignature(key);
  return notes.length === 0 ? '0' : `${notes.length}${notes[0]!.alt > 0 ? '♯' : '♭'}`;
}

function sectorName({ key, labels, degree }: CircleSector): string {
  const name = (k: KeyRef) => chordNamePt(k.tonic, k.mode);
  const parts = [name(key), accidentalCountPt(key)];
  if (labels.length > 1) {
    const other: KeyRef = { tonic: alternateTonic(key.tonic, key.mode)!, mode: key.mode };
    parts.push(`ou ${name(other)}`, accidentalCountPt(other));
  } else if (labels[0] !== chordSymbol(key.tonic, key.mode)) {
    // acorde sem tom próprio (Sol♯ maior teria 8 sustenidos): o nome diz também aonde o clique leva
    const chordRoot = parseNote(labels[0]!.replace(/m$/, ''))!;
    parts[0] = `${chordNamePt(chordRoot, key.mode)} (${name(key)})`;
  }
  if (degree) parts.push(`grau ${degree}`);
  return parts.join(', ');
}

/*
 * Medidas em unidades do viewBox. Com 256 de lado, uma unidade é 1 px no ciclo de 256 px
 * (celular de 320 px): o anel de fora tem 45 px de fundo e os nomes, 12 px ou mais.
 */
const HALF = 128;
// `label`: raio do centro do rótulo; `line`: distância desse centro a cada uma das duas linhas
const OUTER = { inner: 82, outer: 127, label: 105, line: 8.5 };
const INNER = { inner: 40, outer: 80, label: 61, line: 7 };
const GAP = 2;
const FOCUS_INSET = 2.5;

/** Setor de 30° no topo do ciclo, com as laterais afastadas `gap / 2` do vizinho. */
function sectorPath(inner: number, outer: number, gap: number): string {
  const point = (r: number, side: 1 | -1) => {
    const a = Math.PI / 12 - Math.asin(gap / 2 / r);
    return `${(side * r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
  };
  return (
    `M${point(outer, -1)}A${outer} ${outer} 0 0 1 ${point(outer, 1)}` +
    `L${point(inner, 1)}A${inner} ${inner} 0 0 0 ${point(inner, -1)}Z`
  );
}

const ringShapes = (ring: typeof OUTER) => ({
  label: ring.label,
  line: ring.line,
  path: sectorPath(ring.inner, ring.outer, GAP),
  focus: sectorPath(ring.inner + FOCUS_INSET, ring.outer - FOCUS_INSET, GAP + FOCUS_INSET * 2),
});
const SHAPES = { maior: ringShapes(OUTER), menor: ringShapes(INNER) };

/** Metade da altura das maiúsculas: centra o texto em `y` sem `dominant-baseline`, que varia entre navegadores. */
const CENTER_DY = '0.37em';

/** ♯ e ♭ descem abaixo da linha na fonte de reserva: sobem um pouco para não tocar na linha de baixo. */
function raiseAccidental(text: string) {
  const [, before, accidental, after] = /^(.)([♯♭])(.*)$/.exec(text) ?? [];
  if (!accidental) return text;
  return (
    <>
      {before}
      <tspan dy="-0.14em">{accidental}</tspan>
      {after && <tspan dy="0.14em">{after}</tspan>}
    </>
  );
}

export function CircleOfFifths({ selected, angle, animate, onSelect }: CircleOfFifthsProps) {
  const svg = useRef<SVGSVGElement>(null);
  const sectors = circleSectors(selected);
  const selectedPosition = circlePosition(selected);

  // `animate` vai em cada grupo, e não no <svg>: o navegador pode recalcular o estilo no meio da
  // atualização (troca de tabindex no setor focado), e um rótulo pularia sem a transição
  const turn = (degrees: number) => ({
    className: styles.turn,
    'data-animate': animate,
    style: { transform: `rotate(${degrees}deg)` },
  });

  function onKeyDown(event: KeyboardEvent, sector: CircleSector) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let { position, mode } = sector;
    if (event.key === 'ArrowRight') position = (position + 1) % 12;
    else if (event.key === 'ArrowLeft') position = (position + 11) % 12;
    else if (event.key === 'ArrowUp') mode = 'maior';
    else if (event.key === 'ArrowDown') mode = 'menor';
    else if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    const index = sectors.findIndex((s) => s.position === position && s.mode === mode);
    onSelect(sectors[index]!.key);
    svg.current?.querySelectorAll<SVGGElement>('[role="radio"]')[index]?.focus();
  }

  return (
    <svg
      ref={svg}
      className={styles.circle}
      viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}
      role="radiogroup"
      aria-label="Ciclo das quintas"
    >
      <g {...turn(angle)} data-testid="giro">
        {sectors.map((s) => {
          const shape = SHAPES[s.mode];
          const isSelected = s.mode === selected.mode && s.position === selectedPosition;
          const lines = s.degree ? [...s.labels, s.degree] : s.labels;
          return (
            <g
              key={`${s.mode}-${s.position}`}
              className={styles.sector}
              transform={`rotate(${s.position * 30})`}
              role="radio"
              aria-checked={isSelected}
              aria-label={sectorName(s)}
              tabIndex={isSelected ? 0 : -1}
              data-ring={s.mode}
              data-chord={s.degree !== null}
              onClick={() => onSelect(s.key)}
              onKeyDown={(e) => onKeyDown(e, s)}
            >
              <path className={styles.shape} d={shape.path} />
              <path className={styles.focus} d={shape.focus} />
              <g transform={`translate(0 ${-shape.label})`}>
                {/* desfaz o giro do setor e o do ciclo: o rótulo fica sempre em pé */}
                <g {...turn(-(s.position * 30 + angle))}>
                  {lines.map((text, i) => (
                    <text
                      key={text}
                      className={i < s.labels.length ? styles.name : styles.degree}
                      dy={CENTER_DY}
                      y={lines.length === 1 ? 0 : i === 0 ? -shape.line : shape.line}
                    >
                      {raiseAccidental(text)}
                    </text>
                  ))}
                </g>
              </g>
            </g>
          );
        })}
      </g>
      <text className={styles.center} dy={CENTER_DY} aria-hidden="true">
        {raiseAccidental(centerLabel(selected))}
      </text>
    </svg>
  );
}
