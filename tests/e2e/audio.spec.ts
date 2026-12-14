import { expect, test, type Page } from '@playwright/test';

const FAILED = 'Não foi possível carregar o áudio. O diagrama continua funcionando.';

// o acorde do dia roda por dia (DAY_CHORDS); 13/12/2026 cai em Em, que estes testes esperam
const EM_DAY = new Date('2026-12-13T12:00:00');
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(EM_DAY);
});

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('tocar o acorde da home não gera erros', async ({ page }) => {
  const errors = collectErrors(page);
  // o Tone.js vem do chunk `esm.*.js`: pré-carregado com o navegador ocioso ou no toque
  const tone = page.waitForResponse(/\/_astro\/esm\.[^/]*\.js$/);
  const early: string[] = [];
  page.on('request', (r) => /\/samples\/violao\//.test(r.url()) && early.push(r.url()));
  await page.goto('./');
  const down = page.getByRole('button', { name: '▼ Tocar para baixo' });
  await expect(down).toBeVisible();
  // ocioso: nenhuma amostra é pedida (só o JS do Tone.js é aquecido)
  await page.waitForTimeout(3500);
  expect(early).toEqual([]);
  const sample = page.waitForResponse(/\/samples\/violao\/[A-Za-z0-9]+\.mp3$/);
  await down.click();
  expect((await tone).ok()).toBe(true);
  expect((await sample).status()).toBe(200);
  // dá tempo de o módulo carregar, o contexto começar e a batida tocar
  await page.waitForTimeout(1000);
  await expect(page.getByRole('status').filter({ hasText: FAILED })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('sem o Tone.js (chunk bloqueado), tocar mostra o aviso e o diagrama segue', async ({
  page,
}) => {
  // contexto novo = cache frio; o Tone.js vai para o chunk `esm.*.js` (ver dist/_astro)
  await page.route('**/_astro/esm.*.js', (r) => r.abort());
  await page.goto('./');
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await expect(page.getByText(FAILED)).toBeVisible();
  await expect(page.getByRole('img', { name: /^Diagrama de Em/ })).toBeVisible();
});

test('sem as amostras de violão (bloqueadas), tocar mostra o aviso e o diagrama segue', async ({
  page,
}) => {
  await page.route('**/samples/violao/*.mp3', (r) => r.abort());
  await page.goto('./');
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await expect(page.getByText(FAILED)).toBeVisible();
  await expect(page.getByRole('img', { name: /^Diagrama de Em/ })).toBeVisible();
});
