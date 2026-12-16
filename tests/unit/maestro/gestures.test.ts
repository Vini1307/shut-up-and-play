import { describe, expect, it } from 'vitest';
import {
  degreeOf,
  extendedFingers,
  readHands,
  tiltDegrees,
  volumeOf,
  type DetectedHand,
  type Finger,
} from '../../../src/maestro/gestures';
import { openHandWith, photo, rotate } from './helpers';

const count = (name: string, i = 0) => {
  const { hands, aspect } = photo(name);
  return extendedFingers(hands[i]!.points, aspect);
};

describe('dedos nas fotos gravadas', () => {
  it('punho = 0 dedos', () => {
    expect(degreeOf(count('fist'))).toBe(0);
  });
  it('apontando para cima = 1, também girado', () => {
    expect([...count('pointing_up')]).toEqual(['indicador']);
    expect(degreeOf(count('pointing_up'))).toBe(1);
    expect(degreeOf(count('pointing_up_rotated'))).toBe(1);
  });
  it('vitória = 2', () => {
    expect(degreeOf(count('victory'))).toBe(2);
  });
  it('mãos abertas = 5', () => {
    for (const name of ['left_hands', 'right_hands']) {
      expect(degreeOf(count(name, 0))).toBe(5);
      expect(degreeOf(count(name, 1))).toBe(5);
    }
  });
  it('joia (só o polegar) = 1', () => {
    expect([...count('thumb_up')]).toEqual(['polegar']);
    expect(degreeOf(count('thumb_up'))).toBe(1);
  });
});

describe('poses montadas dobrando dedos da mão aberta', () => {
  const degreeWith = (keep: Finger[]) => {
    const { points, aspect } = openHandWith(keep);
    return degreeOf(extendedFingers(points, aspect));
  };
  it('mão aberta inteira = 5', () => {
    expect(degreeWith(['polegar', 'indicador', 'medio', 'anelar', 'minimo'])).toBe(5);
  });
  it('3 e 4 dedos', () => {
    expect(degreeWith(['indicador', 'medio', 'anelar'])).toBe(3);
    expect(degreeWith(['indicador', 'medio', 'anelar', 'minimo'])).toBe(4);
  });
  it('indicador e mínimo (rock) = 6, com ou sem polegar', () => {
    expect(degreeWith(['indicador', 'minimo'])).toBe(6);
    expect(degreeWith(['polegar', 'indicador', 'minimo'])).toBe(6);
  });
  it('polegar e mínimo = 7', () => {
    expect(degreeWith(['polegar', 'minimo'])).toBe(7);
  });
  it('degreeOf direto', () => {
    expect(degreeOf(new Set<Finger>())).toBe(0);
    expect(degreeOf(new Set<Finger>(['medio', 'anelar', 'minimo']))).toBe(3);
    expect(degreeOf(new Set<Finger>(['polegar', 'indicador']))).toBe(2);
  });
});

describe('inclinação', () => {
  it('mão reta fica perto de 0 e a girada tem sinal', () => {
    const { points, aspect } = openHandWith(['indicador', 'medio', 'anelar', 'minimo']);
    expect(Math.abs(tiltDegrees(points, aspect))).toBeLessThan(25);
    const base = tiltDegrees(points, aspect);
    expect(tiltDegrees(rotate(points, aspect, 40), aspect)).toBeCloseTo(base + 40, 0);
    expect(tiltDegrees(rotate(points, aspect, -40), aspect)).toBeCloseTo(base - 40, 0);
  });
  it('o aspecto não deforma o ângulo medido', () => {
    const { points, aspect } = openHandWith(['indicador', 'medio']);
    const turned = rotate(points, aspect, 50);
    expect(tiltDegrees(turned, aspect)).toBeCloseTo(tiltDegrees(points, aspect) + 50, 0);
  });
  it('a foto girada de apontar tem inclinação clara', () => {
    const { hands, aspect } = photo('pointing_up_rotated');
    const up = photo('pointing_up');
    expect(Math.abs(tiltDegrees(hands[0]!.points, aspect))).toBeGreaterThan(
      Math.abs(tiltDegrees(up.hands[0]!.points, up.aspect)),
    );
  });
});

describe('volume', () => {
  it('altura do ponto 9: y 0,85 = 0,15 e y 0,2 = 1, limitado', () => {
    const at = (y: number) => {
      const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
      pts[9] = { x: 0.5, y };
      return volumeOf(pts);
    };
    expect(at(0.85)).toBeCloseTo(0.15, 5);
    expect(at(0.2)).toBeCloseTo(1, 5);
    expect(at(0.525)).toBeCloseTo(0.575, 5);
    expect(at(0.99)).toBe(0.15);
    expect(at(0)).toBe(1);
  });
});

describe('readHands', () => {
  const hand = (label: 'Left' | 'Right', keep: Finger[], score = 0.9, deg = 0): DetectedHand => {
    const { points, aspect } = openHandWith(keep);
    return { hand: label, score, points: deg ? rotate(points, aspect, deg) : points };
  };
  const aspect = openHandWith([]).aspect;
  const o = { aspect, leftHanded: false, wasTilted: false };
  const FIVE: Finger[] = ['polegar', 'indicador', 'medio', 'anelar', 'minimo'];

  it('duas fotos: esquerda 2, direita 5 vira ii em tétrade', () => {
    const { hands, aspect: a } = photo('duas');
    const r = readHands(hands, { aspect: a, leftHanded: false, wasTilted: false })!;
    expect(r.degree).toBe(2);
    expect(r.kind).toBe('tetrades');
    expect(r.volume).not.toBeNull();
  });
  it('sem a mão do grau = null', () => {
    expect(readHands([], o)).toBeNull();
    expect(readHands([hand('Right', FIVE)], o)).toBeNull();
  });
  it('direita: 1 a 3 dedos = tríade, 4 e 5 = tétrade, punho = null', () => {
    const kind = (keep: Finger[]) => readHands([hand('Left', ['indicador']), hand('Right', keep)], o)!.kind;
    expect(kind(['indicador'])).toBe('triades');
    expect(kind(['indicador', 'medio', 'anelar'])).toBe('triades');
    expect(kind(['indicador', 'medio', 'anelar', 'minimo'])).toBe('tetrades');
    expect(kind(FIVE)).toBe('tetrades');
    expect(kind([])).toBeNull();
  });
  it('sem a direita: kind e volume nulos', () => {
    const r = readHands([hand('Left', ['indicador', 'medio'])], o)!;
    expect(r).toMatchObject({ degree: 2, kind: null, volume: null, tilted: false });
  });
  it('canhoto troca os papéis', () => {
    const hands = [hand('Left', FIVE), hand('Right', ['indicador', 'medio'])];
    expect(readHands(hands, { ...o, leftHanded: true })!).toMatchObject({ degree: 2, kind: 'tetrades' });
    expect(readHands(hands, o)!).toMatchObject({ degree: 5, kind: 'triades' });
  });
  it('duas mãos com o mesmo rótulo: vale a de maior score, e a outra não vira a direita', () => {
    const hands = [hand('Left', ['indicador'], 0.8), hand('Left', FIVE, 0.95)];
    const r = readHands(hands, o)!;
    expect(r.degree).toBe(5);
    expect(r.kind).toBeNull();
    expect(r.volume).toBeNull();
  });
  it('histerese: liga em 35 graus, desliga em 25', () => {
    const tilt = (deg: number, wasTilted: boolean) =>
      readHands([hand('Left', ['indicador'], 0.9, deg)], { ...o, wasTilted })!.tilted;
    const base = tiltDegrees(openHandWith(['indicador']).points, aspect);
    const at = (target: number) => target - base; // graus a girar para medir `target`
    expect(tilt(at(34), false)).toBe(false);
    expect(tilt(at(36), false)).toBe(true);
    expect(tilt(at(30), true)).toBe(true);
    expect(tilt(at(30), false)).toBe(false);
    expect(tilt(at(24), true)).toBe(false);
    expect(tilt(at(-36), false)).toBe(true);
    expect(tilt(at(-30), true)).toBe(true);
  });
});
