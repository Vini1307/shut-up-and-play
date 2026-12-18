import { expect, test } from './muted';

// Letra do navegador a 200% (fonte padrão de 32 px). Em celular (320 e 390 px de largura) e daí
// até 1440 px, nenhuma página rola para o lado. Dados largos (tabela de acordes, de intervalos,
// braço, tablatura) rolam só dentro do próprio contêiner, nunca o documento.
const PAGES = [
  '',
  'acordes/',
  'acordes/do/maior/',
  'acordes/fa-sustenido/m7b5/',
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
  'conceitos/acorde-maior-e-menor/', // /conceitos/ não existe: lá só havia o 404 do servidor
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

const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 900 },
  { width: 800, height: 900 },
  { width: 1024, height: 900 },
  { width: 1440, height: 900 },
];

test.describe('letra do navegador a 200%: nada rola para o lado', () => {
  for (const path of PAGES) {
    test(`/${path}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'tamanho da letra pelo protocolo do Chromium');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`./${path}`);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
      for (const { width, height } of SIZES) {
        await page.setViewportSize({ width, height });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect({ width, over }).toEqual({ width, over: 0 });
      }
    });
  }
});
