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
