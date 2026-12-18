import { expect, test } from './muted';

// Letra do navegador a 200% (fonte padrão de 32 px). A partir de 640 px de largura (20em, o
// mínimo do critério de refluxo do WCAG), nenhuma página rola para o lado.
const PAGES = [
  '',
  'acordes/',
  'acordes/do/maior/',
  'afinacoes/',
  'afinacoes/7-cordas-padrao/',
  'afinador/',
  'metronomo/',
  'blues/',
  'campo-harmonico/',
  'ciclo-das-quintas/',
  'transpositor/',
  'escalas/',
  'escalas/do/maior/',
  'intervalos/',
  'intervalos/oitava/',
  'tecnicas/',
  'tecnicas/bend/',
  'conceitos/',
  'conceitos/acorde-hendrix/',
  'musicas/',
  'musicas/ac-dc--back-in-black/',
  'artistas/ac-dc/',
  'trilha/',
  'trilha/1/',
  'treino/',
  'diario/',
  'gerador-de-riff/',
  'ouvido/',
  'treinador-de-notas/',
  'creditos/',
];

test.describe('letra do navegador a 200%: nada rola para o lado', () => {
  for (const path of PAGES) {
    test(`/${path}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'tamanho da letra pelo protocolo do Chromium');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
      await page.setViewportSize({ width: 640, height: 900 });
      await page.goto(`./${path}`);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
      for (const width of [640, 800, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect({ width, over }).toEqual({ width, over: 0 });
      }
    });
  }
});
