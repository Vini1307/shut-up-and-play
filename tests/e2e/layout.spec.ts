import { expect, test } from '@playwright/test';

// O título "pôster" é enorme (--step-6). Num celular estreito (320 px, o menor que suportamos),
// ele e a coluna de conteúdo não podem passar da tela nem perder a margem da direita.
const ROUTES = [
  '',
  'acordes/',
  'acordes/do/maior/',
  'afinacoes/',
  'afinacoes/drop-c-sustenido/',
  'escalas/',
  'escalas/la/pentatonica-menor/',
  'escalas/fa-sustenido/pentatonica-maior/',
  'escalas/mi/frigio-dominante/',
  'escalas/la-bemol/frigio/',
  'escalas/mi/hirajoshi/',
  'intervalos/',
  'intervalos/quinta-justa/',
  'intervalos/tritono/',
  'tecnicas/',
  'tecnicas/palm-mute/',
  'tecnicas/batida-funk/',
  'blues/',
  'treino/',
  'diario/',
  'afinador/',
  'metronomo/',
  'campo-harmonico/',
  'ciclo-das-quintas/',
  'transpositor/',
  'gerador-de-riff/',
  'gerador-de-riff/?tom=si-bemol&escala=frigio-dominante&afinacao=drop-c-sustenido&nivel=dificil&compassos=2&bpm=180&riff=3',
  'ouvido/',
  'treinador-de-notas/',
  'creditos/',
  'offline/',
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

test.describe('home de quem volta, com progresso salvo, a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('sem rolagem horizontal', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'sup:progress:v1',
        JSON.stringify({
          criteria: {
            'n0-acordes-ritmo': ['2026-12-10', '2026-12-11'],
            'n0-riffs-solo': ['2026-12-10', '2026-12-11'],
          },
          quizzes: { 'n0-teoria': [1, 1], 'n0-ouvido': [1, 1] },
          lastVisited: {
            path: '/musicas/ac-dc--back-in-black/',
            title: 'Back In Black',
            at: '2026-12-12T10:00:00Z',
          },
        }),
      );
    });
    await page.goto('');
    await expect(page.getByRole('region', { name: 'Continuar de onde parei' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Próximo passo da trilha' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => ({
      vw: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
  });
});
