import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { bpmScale, dateTicks, dayNumberOf, formatDay, nearestIndex, splitAtGaps, type Point } from '../../lib/diaryView';
import styles from './BpmChart.module.css';

export interface BpmChartProps {
  /** Pelo menos 2, do mais antigo ao mais novo. */
  points: Point[];
  /** BPM que o critério pede deste exercício. */
  target?: number | undefined;
  today: string;
  /** Id do resumo em texto. */
  describedBy: string;
}

/** Com menos espaço que isso por ponto, as bolinhas se encostam: fica só a linha. */
const DOT_SPACE = 12;
/** Menos que isso por ponto, a linha afina. */
const LINE_SPACE = 1.5;
const PAGE = 10;

/** Largura disponível e tamanho da fonte, em px: o desenho segue os dois. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 320, rem: 16 });
  useLayoutEffect(() => {
    const measure = () => {
      const width = ref.current?.clientWidth || 320;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize((s) => (s.width === width && s.rem === rem ? s : { width, rem }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * BPM de um exercício no tempo. O eixo é proporcional às datas, e a linha para nos buracos. O dia
 * escolhido (ponteiro, toque ou setas; sem escolha, o último) aparece escrito acima do desenho.
 */
export function BpmChart({ points, target, today, describedBy }: BpmChartProps) {
  const [ref, { width, rem }] = useSize();
  const [picked, setPicked] = useState<number | null>(null);
  const height = rem * (width < 40 * rem ? 15 : 18);
  const left = 2.25 * rem;
  const right = width - (target === undefined ? 0.5 * rem : 2.75 * rem);
  const top = 2.75 * rem;
  /** O ano de outra data vai numa segunda linha: ao lado, não caberia no celular. */
  const hasYear = points[0]!.date.slice(0, 4) !== today.slice(0, 4);
  const bottom = height - (hasYear ? 2.75 : 1.75) * rem;
  /** O primeiro ponto não encosta nos números do eixo. */
  const start = left + 0.5 * rem;

  const days = points.map((p) => dayNumberOf(p.date));
  const first = days[0]!;
  const last = days.at(-1)!;
  const ticks = bpmScale([...points.map((p) => p.bpm), ...(target === undefined ? [] : [target])]);
  const low = ticks[0]!;
  const high = ticks.at(-1)!;
  const round = (n: number) => Math.round(n * 100) / 100;
  const x = (day: number) => round(start + ((day - first) / (last - first)) * (right - start));
  const y = (bpm: number) => round(bottom - ((bpm - low) / (high - low)) * (bottom - top));

  const runs = splitAtGaps(points);
  const showDots = (right - left) / points.length >= DOT_SPACE;
  // um ponto sozinho entre dois buracos não tem linha: sem a bolinha, sumiria
  const dots = showDots ? points : runs.filter((r) => r.length === 1).map((r) => r[0]!);
  const dense = (right - left) / points.length < LINE_SPACE;
  const dates = dateTicks(first, last, Math.min(7, Math.floor((right - left) / (6 * rem))));

  const index = Math.min(picked ?? points.length - 1, points.length - 1);
  const current = points[index]!;
  const currentX = x(days[index]!);

  function pick(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const day = first + ((e.clientX - box.left - start) / (right - start)) * (last - first);
    setPicked(nearestIndex(days, day));
  }

  function onKeyDown(e: KeyboardEvent) {
    const to = {
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      PageDown: index - PAGE,
      PageUp: index + PAGE,
      Home: 0,
      End: points.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(points.length - 1, to)));
  }

  return (
    <div
      ref={ref}
      className={styles.chart}
      role="slider"
      tabIndex={0}
      aria-label="Dia no gráfico"
      aria-describedby={describedBy}
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={index + 1}
      aria-valuetext={`${formatDay(current.date, today)}: ${current.bpm} BPM`}
      onKeyDown={onKeyDown}
      onPointerDown={pick}
      onPointerMove={pick}
      onPointerLeave={(e) => {
        // no toque, o dia escolhido fica: o dedo já saiu
        if (e.pointerType === 'mouse') setPicked(null);
      }}
    >
      <p
        className={styles.readout}
        aria-hidden="true"
        style={{ left: currentX, transform: `translateX(-${((currentX / width) * 100).toFixed(2)}%)` }}
      >
        <strong>{current.bpm} BPM</strong> {formatDay(current.date, today)}
      </p>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {ticks.map((t) => (
          <g key={t}>
            <line className={styles.grid} x1={left} x2={right} y1={y(t)} y2={y(t)} />
            <text className={styles.tick} x={left - 0.5 * rem} y={y(t)} dy="0.35em" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {dates.map((d, i) => (
          <text
            key={d}
            className={styles.tick}
            x={x(dayNumberOf(d))}
            y={bottom + 1.4 * rem}
            // a última só se centra se a margem da meta der o espaço
            textAnchor={i === 0 ? 'start' : i === dates.length - 1 && target === undefined ? 'end' : 'middle'}
          >
            {formatDay(d, d)}
            {d.slice(0, 4) !== today.slice(0, 4) && (
              <tspan x={x(dayNumberOf(d))} dy="1.2em">
                {d.slice(0, 4)}
              </tspan>
            )}
          </text>
        ))}
        {target !== undefined && (
          <g data-goal={target}>
            <line className={styles.goal} x1={left} x2={right} y1={y(target)} y2={y(target)} />
            <text className={styles.goalLabel} x={right + 0.5 * rem} y={y(target)} dy="-0.15em">
              Meta
            </text>
            <text className={styles.goalLabel} x={right + 0.5 * rem} y={y(target)} dy="1em">
              {target}
            </text>
          </g>
        )}
        {picked !== null && (
          <line className={styles.cursor} x1={currentX} x2={currentX} y1={top - 0.4 * rem} y2={bottom} />
        )}
        {runs
          .filter((r) => r.length > 1)
          .map((r) => (
            <polyline
              key={r[0]!.date}
              data-line=""
              data-dense={dense}
              className={styles.line}
              points={r.map((p) => `${x(dayNumberOf(p.date))},${y(p.bpm)}`).join(' ')}
            />
          ))}
        {dots.map((p) => (
          <circle key={p.date} data-point="" className={styles.dot} cx={x(dayNumberOf(p.date))} cy={y(p.bpm)} r={4} />
        ))}
        <circle className={styles.ring} cx={currentX} cy={y(current.bpm)} r={8} />
        <circle className={styles.current} cx={currentX} cy={y(current.bpm)} r={5} />
      </svg>
    </div>
  );
}
