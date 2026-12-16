import data from '../../fixtures/maestro/landmarks.json';
import { tiltDegrees, type DetectedHand, type Finger, type Point } from '../../../src/maestro/gestures';

type Photo = { w: number; h: number; hands: { hand: string; score: number; points: number[][] }[] };
const photos = data as unknown as Record<string, Photo>;

export function photo(name: string): { aspect: number; hands: DetectedHand[] } {
  const p = photos[name]!;
  return {
    aspect: p.w / p.h,
    hands: p.hands.map((h) => ({
      hand: h.hand as 'Left' | 'Right',
      score: h.score,
      points: h.points.map(([x, y]) => ({ x: x!, y: y! })),
    })),
  };
}

const FINGER_JOINTS: Record<Exclude<Finger, 'polegar'>, [number, number, number, number]> = {
  indicador: [5, 6, 7, 8],
  medio: [9, 10, 11, 12],
  anelar: [13, 14, 15, 16],
  minimo: [17, 18, 19, 20],
};

/** Dobra os dedos em `fold` sobre uma cópia da mão: a ponta volta para perto da base do dedo. */
export function fold(points: Point[], fold: Finger[]): Point[] {
  const out = points.map((p) => ({ ...p }));
  const at = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  for (const f of fold) {
    if (f === 'polegar') {
      out[3] = at(points[2]!, points[17]!, 0.35);
      out[4] = at(points[2]!, points[17]!, 0.7);
      continue;
    }
    const [mcp, pip, dip, tip] = FINGER_JOINTS[f];
    out[dip] = at(points[mcp]!, points[pip]!, 0.6);
    out[tip] = at(points[mcp]!, points[pip]!, 0.3);
  }
  return out;
}

const ALL: Finger[] = ['polegar', 'indicador', 'medio', 'anelar', 'minimo'];

/** Mão aberta (a primeira de `left_hands`, endireitada) com só os dedos de `keep` esticados. */
export function openHandWith(keep: Finger[]): { points: Point[]; aspect: number } {
  const { hands, aspect } = photo('left_hands');
  const upright = rotate(hands[0]!.points, aspect, -tiltDegrees(hands[0]!.points, aspect));
  return { points: fold(upright, ALL.filter((f) => !keep.includes(f))), aspect };
}

/** Gira a mão `deg` graus em torno do pulso, no espaço corrigido pelo aspecto (positivo = para a direita). */
export function rotate(points: Point[], aspect: number, deg: number): Point[] {
  const w = points[0]!;
  const r = (deg * Math.PI) / 180;
  return points.map((p) => {
    const dx = (p.x - w.x) * aspect;
    const dy = p.y - w.y;
    return {
      x: w.x + (dx * Math.cos(r) - dy * Math.sin(r)) / aspect,
      y: w.y + dx * Math.sin(r) + dy * Math.cos(r),
    };
  });
}
