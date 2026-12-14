import { expect, test } from '@playwright/test';

// O título "pôster" é enorme (--step-6). Num celular estreito (320 px, o menor que suportamos),
// ele e a coluna de conteúdo não podem passar da tela nem perder a margem da direita.
const ROUTES = [
  '',
  'acordes/',
  'acordes/do/maior/',
  'afinacoes/',
  'afinacoes/drop-c-sustenido/',
  'afinador/',
  'metronomo/',
  'campo-harmonico/',
  'transpositor/',
  'creditos/',
  'trilha/',
  'trilha/0/',
  'conceitos/power-chord/',
  'musicas/',
  'musicas/lisa--gurenge/',
  'artistas/lisa/',
];

test.describe('título pôster em tela de 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of ROUTES) {
    test(`/${route}: o título cabe e mantém a margem`, async ({ page }) => {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => {
        const h = document.querySelector<HTMLElement>('.poster-title h1, .poster-title .display')!;
        const main = h.closest('main')!;
        const pad = parseFloat(getComputedStyle(main).paddingRight) || 0;
        return {
          vw: document.documentElement.clientWidth,
          pageWidth: document.documentElement.scrollWidth,
          right: h.getBoundingClientRect().right,
          overflow: h.scrollWidth - h.clientWidth,
          pad,
        };
      });
      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
      expect(m.overflow).toBeLessThanOrEqual(0);
      expect(m.right).toBeLessThanOrEqual(m.vw - m.pad);
    });
  }
});
