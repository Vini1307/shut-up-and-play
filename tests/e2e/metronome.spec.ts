import { expect, test, type Page } from '@playwright/test';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('URL inválida é corrigida e reescrita na forma canônica', async ({ page }) => {
  await page.goto('metronomo/?bpm=9999&compasso=xyz');
  await expect(page.getByTestId('bpm')).toHaveText('250');
  await expect(page).toHaveURL(/\?bpm=250$/);
});

test('?compasso=7-8 mostra 7 botões de tempo', async ({ page }) => {
  await page.goto('metronomo/?compasso=7-8');
  await expect(page.getByRole('group', { name: 'Tempos do compasso' }).getByRole('button')).toHaveCount(7);
});

test('Tocar vira Parar', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
  const errors = collectErrors(page);
  await page.goto('metronomo/');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByRole('button', { name: 'Tocar' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('iPhone: o primeiro toque em Tocar inicia o som sem aviso de erro', async ({ page }, info) => {
  test.skip(info.project.name !== 'iPhone 15', 'só WebKit; o headless não aplica a regra de gesto do iOS (passa também sem a correção), então vale como teste de fumaça');
  await page.goto('metronomo/');
  // dá tempo ao carregamento ocioso do Tone.js, como num usuário que olha a página antes de tocar
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
  await page.waitForTimeout(2000); // o prazo do start() é 1,5 s: o aviso apareceria dentro dele
  await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('');
});

test('Espaço toca e para', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
  await page.goto('metronomo/');
  await expect(page.getByRole('button', { name: 'Tocar' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Tocar' })).toBeVisible();
});

test('tocando, ir para o afinador pelo link completa a navegação sem erros', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
  const errors = collectErrors(page);
  await page.goto('metronomo/');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Afinador', exact: true }).first().click();
  await expect(page).toHaveURL(/\/afinador\/$/);
  await expect(page.getByRole('button', { name: 'Ativar microfone' })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const route of ['afinador/', 'metronomo/']) {
  test(`"Ferramentas" fica ativo em ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(
      page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ferramentas' }),
    ).toHaveAttribute('aria-current', 'page');
  });
}
