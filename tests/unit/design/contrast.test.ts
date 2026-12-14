import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../../src/design/contrast';
import { onNeck, THEMES } from '../../../src/design/themes';
import { THEME_IDS } from '../../../src/stores/settings';

const PAIRS = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['onPrimary', 'primary'],
] as const;

describe('contrastRatio', () => {
  it('preto sobre branco dá 21:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('é simétrica e dá 1:1 para a mesma cor', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#B3263A', '#b3263a')).toBeCloseTo(1, 5);
  });

  it('confere um valor conhecido (#777777 sobre branco ≈ 4,48)', () => {
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('THEMES', () => {
  it('tem exatamente os temas de THEME_IDS', () => {
    expect(Object.keys(THEMES).sort()).toEqual([...THEME_IDS].sort());
  });

  it('SG Cherry usa os valores exatos do PROMPT', () => {
    expect(THEMES['sg-cherry']).toMatchObject({
      label: 'SG Cherry',
      kind: 'escuro',
      bg: '#150B0C',
      surface: '#241315',
      text: '#F3E7E4',
      muted: '#BFA6A3',
      primary: '#B3263A',
      onPrimary: '#FFFFFF',
      accent: '#C8CCD2',
      neck: '#3B2418',
    });
  });

  for (const id of THEME_IDS) {
    for (const [fg, bg] of PAIRS) {
      it(`${id}: ${fg}/${bg} ≥ 4,5:1`, () => {
        const t = THEMES[id];
        expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  for (const id of THEME_IDS) {
    for (const fn of ['t', 'sd', 'd'] as const) {
      for (const bg of ['bg', 'surface'] as const) {
        it(`${id}: --fn-${fn} sobre ${bg} ≥ 4,5:1`, () => {
          const t = THEMES[id];
          expect(contrastRatio(t.fn[fn], t[bg])).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }

  for (const id of THEME_IDS) {
    it(`${id}: tinta do braço (onNeck) sobre neck ≥ 4,5:1`, () => {
      const t = THEMES[id];
      expect([t.text, t.surface]).toContain(onNeck(t));
      expect(contrastRatio(onNeck(t), t.neck)).toBeGreaterThanOrEqual(4.5);
    });
  }

  /** `color-mix(in srgb, a p%, transparent)` pintado sobre `base` (mistura em sRGB). */
  const over = (a: string, p: number, base: string) => {
    const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return `#${[0, 1, 2]
      .map((i) => Math.round(ch(a, i) * p + ch(base, i) * (1 - p)).toString(16).padStart(2, '0'))
      .join('')}`;
  };

  for (const id of THEME_IDS) {
    for (const bg of ['bg', 'surface'] as const) {
      it(`${id}: texto sobre a coluna acesa da tab (accent 30% sobre ${bg}) ≥ 4,5:1`, () => {
        const t = THEMES[id];
        expect(contrastRatio(t.text, over(t.accent, 0.3, t[bg]))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
