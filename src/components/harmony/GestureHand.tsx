import type { Degree, Finger } from '../../maestro/gestures';
import styles from './MaestroPanel.module.css';

/** Os dedos levantados no desenho de cada grau (0 = mão fechada). */
export const GESTURE_FINGERS: Record<Degree, Finger[]> = {
  0: [],
  1: ['indicador'],
  2: ['indicador', 'medio'],
  3: ['indicador', 'medio', 'anelar'],
  4: ['indicador', 'medio', 'anelar', 'minimo'],
  5: ['polegar', 'indicador', 'medio', 'anelar', 'minimo'],
  6: ['indicador', 'minimo'],
  7: ['polegar', 'minimo'],
};

/** Cada dedo: base na palma, direção (graus da vertical) e comprimento levantado. Palma em x 18 a 46. */
const FINGERS: { id: Finger; x: number; y: number; angle: number; length: number }[] = [
  { id: 'minimo', x: 21.5, y: 40, angle: -12, length: 20 },
  { id: 'anelar', x: 28.5, y: 37, angle: -4, length: 27 },
  { id: 'medio', x: 35.5, y: 37, angle: 3, length: 30 },
  { id: 'indicador', x: 42.5, y: 39, angle: 10, length: 26 },
  { id: 'polegar', x: 43, y: 56, angle: 52, length: 20 },
];
const FOLDED = 6;
const WIDTH = 6.4;

export interface GestureHandProps {
  fingers: Finger[];
  /** Mão da pessoa; o desenho é como ela se vê no vídeo espelhado. */
  side: 'esquerda' | 'direita';
  tilted?: boolean;
  /** Setas para cima e para baixo: a altura da mão é o que conta. */
  moves?: boolean;
}

/**
 * Mão estilizada, de palma para a câmera: dedo levantado é cheio e comprido, dedo dobrado é um
 * toco vazado. Decorativa: o texto ao lado sempre diz o gesto.
 */
export function GestureHand({ fingers, side, tilted = false, moves = false }: GestureHandProps) {
  return (
    <svg className={styles.hand} viewBox="0 0 72 80" aria-hidden="true" focusable="false">
      <g transform={side === 'direita' ? 'translate(72 0) scale(-1 1)' : undefined}>
        <g transform={tilted ? 'rotate(38 34 66)' : undefined}>
          <rect className={styles.palm} x="18" y="38" width="28" height="30" rx="9" />
          {FINGERS.map((f) => {
            const up = fingers.includes(f.id);
            const h = up ? f.length : FOLDED;
            return (
              <rect
                key={f.id}
                className={up ? styles.fingerUp : styles.fingerDown}
                x={f.x - WIDTH / 2}
                y={f.y - h}
                width={WIDTH}
                height={h + 2}
                rx={WIDTH / 2}
                transform={`rotate(${f.angle} ${f.x} ${f.y})`}
              />
            );
          })}
        </g>
      </g>
      {moves && <path className={styles.arrow} d="M8 66V18M3 24l5-6 5 6M3 60l5 6 5-6" />}
      {tilted && <path className={styles.arrow} d={side === 'esquerda' ? 'M14 22q8-12 20-13M27 4l7 5-6 6' : 'M58 22q-8-12-20-13M45 4l-7 5 6 6'} />}
    </svg>
  );
}
