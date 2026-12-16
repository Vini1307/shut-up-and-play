/**
 * Dos 21 pontos de cada mão aos gestos do Modo Maestro. Puro, sem DOM: quem chama passa os
 * pontos que o detector devolveu, no quadro NÃO espelhado.
 *
 * Pontos: 0 pulso; 1-4 polegar; 5-8 indicador; 9-12 médio; 13-16 anelar; 17-20 mínimo
 * (em cada dedo: base, junta do meio, junta da ponta, ponta).
 */
export interface Point {
  x: number;
  y: number;
}
export interface DetectedHand {
  hand: 'Left' | 'Right';
  score: number;
  points: Point[];
}
export type Finger = 'polegar' | 'indicador' | 'medio' | 'anelar' | 'minimo';
export type Degree = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Limiares medidos nas fotos: estendido dá 1,22-1,43 e 158-180 graus; dobrado, 0,55-0,76 e 4-67. */
const RATIO_MIN = 1.05;
const ANGLE_MIN = 130;
/** Polegar aberto dá 1,10-1,38 e fechado 0,40-0,92. */
const THUMB_RATIO_MIN = 1.0;
const THUMB_ANGLE_MIN = 140;

const FINGERS: { finger: Exclude<Finger, 'polegar'>; mcp: number; pip: number; tip: number }[] = [
  { finger: 'indicador', mcp: 5, pip: 6, tip: 8 },
  { finger: 'medio', mcp: 9, pip: 10, tip: 12 },
  { finger: 'anelar', mcp: 13, pip: 14, tip: 16 },
  { finger: 'minimo', mcp: 17, pip: 18, tip: 20 },
];

/** Corrige `x` pelo aspecto (largura/altura), para medir distâncias e ângulos sem deformar. */
function fix(p: Point, aspect: number): Point {
  return { x: p.x * aspect, y: p.y };
}
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Ângulo (graus) em `b`, entre os segmentos b-a e b-c. */
function angleAt(a: Point, b: Point, c: Point): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const len = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (len === 0) return 0;
  const cos = (v1.x * v2.x + v1.y * v2.y) / len;
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

export function extendedFingers(points: Point[], aspect: number): Set<Finger> {
  const out = new Set<Finger>();
  if (points.length < 21) return out;
  const p = points.map((q) => fix(q, aspect));
  const wrist = p[0]!;
  for (const f of FINGERS) {
    const [mcp, pip, tip] = [p[f.mcp]!, p[f.pip]!, p[f.tip]!];
    const base = dist(pip, wrist);
    if (base > 0 && dist(tip, wrist) / base > RATIO_MIN && angleAt(mcp, pip, tip) > ANGLE_MIN) {
      out.add(f.finger);
    }
  }
  // o polegar abre para o lado: a distância é medida até a base do mínimo
  const base = dist(p[2]!, p[17]!);
  if (base > 0 && dist(p[4]!, p[17]!) / base > THUMB_RATIO_MIN && angleAt(p[2]!, p[3]!, p[4]!) > THUMB_ANGLE_MIN) {
    out.add('polegar');
  }
  return out;
}

/**
 * Inclinação da mão: ângulo do pulso até a base do médio com a vertical. 0 = dedos para cima;
 * positivo = dedos para a direita do quadro, negativo = para a esquerda.
 */
export function tiltDegrees(points: Point[], aspect: number): number {
  const wrist = fix(points[0]!, aspect);
  const mid = fix(points[9]!, aspect);
  return (Math.atan2(mid.x - wrist.x, wrist.y - mid.y) * 180) / Math.PI;
}

/** Grau pelos dedos: a contagem, com duas exceções: indicador+mínimo = 6 e polegar+mínimo = 7. */
export function degreeOf(f: Set<Finger>): Degree {
  const has = (...list: Finger[]) => list.every((x) => f.has(x));
  if (f.size === 2 && has('polegar', 'minimo')) return 7;
  if (has('indicador', 'minimo') && !f.has('medio') && !f.has('anelar')) return 6;
  return f.size as Degree;
}

const VOLUME_MIN = 0.15;
const Y_QUIET = 0.85;
const Y_LOUD = 0.2;

/** Volume pela altura da base do médio (ponto 9): mão baixa (y 0,85) 0,15; mão alta (y 0,2) 1. */
export function volumeOf(points: Point[]): number {
  const t = (Y_QUIET - points[9]!.y) / (Y_QUIET - Y_LOUD);
  return Math.min(1, Math.max(VOLUME_MIN, VOLUME_MIN + t * (1 - VOLUME_MIN)));
}

export interface HandsReading {
  degree: Degree;
  tilted: boolean;
  kind: 'triades' | 'tetrades' | null;
  volume: number | null;
}

const TILT_ON = 35;
const TILT_OFF = 25;

/** A mão de maior `score` com o rótulo; a outra com o mesmo rótulo é descartada. */
function best(hands: DetectedHand[], label: 'Left' | 'Right'): DetectedHand | null {
  let out: DetectedHand | null = null;
  for (const h of hands) {
    if (h.hand === label && h.points.length >= 21 && (!out || h.score > out.score)) out = h;
  }
  return out;
}

/**
 * Lê as duas mãos: a do grau (esquerda; direita se `leftHanded`) dá o grau e a inclinação; a
 * outra dá o tipo (1 a 3 dedos = tríade, 4 ou 5 = tétrade, punho = null, que mantém o último) e o
 * volume. `null` = sem a mão do grau. Sem a outra mão, `kind` e `volume` vêm nulos.
 * A inclinação liga em 35 graus e só desliga em 25 (`wasTilted` é a leitura anterior).
 */
export function readHands(
  hands: DetectedHand[],
  o: { aspect: number; leftHanded: boolean; wasTilted: boolean },
): HandsReading | null {
  const main = best(hands, o.leftHanded ? 'Right' : 'Left');
  if (!main) return null;
  const side = best(hands, o.leftHanded ? 'Left' : 'Right');
  const tilt = Math.abs(tiltDegrees(main.points, o.aspect));
  const tilted = tilt > TILT_ON || (o.wasTilted && tilt >= TILT_OFF);
  let kind: HandsReading['kind'] = null;
  if (side) {
    const n = extendedFingers(side.points, o.aspect).size;
    kind = n === 0 ? null : n <= 3 ? 'triades' : 'tetrades';
  }
  return {
    degree: degreeOf(extendedFingers(main.points, o.aspect)),
    tilted,
    kind,
    volume: side ? volumeOf(side.points) : null,
  };
}
