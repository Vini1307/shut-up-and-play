import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../../src/design/contrast';
import { THEMES } from '../../../src/design/themes';
import { THEME_IDS } from '../../../src/stores/settings';

const DIR = join(__dirname, '../../../src/components/illustrations');

// Traço (--text) e traço secundário (--muted) são as únicas cores do desenho; ≥ 3:1 (WCAG 1.4.11, gráficos).
describe('ilustrações: contraste do traço nos 6 temas', () => {
  for (const id of THEME_IDS) {
    for (const stroke of ['text', 'muted'] as const) {
      for (const bg of ['bg', 'surface'] as const) {
        it(`${id}: ${stroke}/${bg} ≥ 3:1`, () => {
          const t = THEMES[id];
          expect(contrastRatio(t[stroke], t[bg])).toBeGreaterThanOrEqual(3);
        });
      }
    }
  }
});

describe('ilustrações: só variáveis do tema', () => {
  const files = readdirSync(DIR).filter((f) => /\.(astro|css)$/.test(f));

  it('existem os 4 componentes e a folha de estilo', () => {
    for (const f of ['GuitarParts.astro', 'StringNumbers.astro', 'FingerNumbers.astro', 'PickGrip.astro', 'illustrations.css']) {
      expect(files).toContain(f);
    }
  });

  for (const f of files) {
    it(`${f} não tem cor fixa`, () => {
      const src = readFileSync(join(DIR, f), 'utf8');
      expect(src).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(src).not.toMatch(/\b(rgb|hsl)a?\(/i);
    });
  }
});
