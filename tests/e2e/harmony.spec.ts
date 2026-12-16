import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const AM_URL = 'campo-harmonico/?tom=la&modo=menor&p=i-VI-III-VII';

test.describe('campo harmônico', () => {
  test('?tom=la&modo=menor&p=i-VI-III-VII mostra Am, F, C e G nos compassos e o nome do tom', async ({ page }) => {
    await page.goto(AM_URL);
    await expect(page.getByTestId('tom')).toHaveText('Lá menor (Am)');
    const bars = page.getByRole('list', { name: 'Compassos' });
    await expect(bars.getByRole('button')).toHaveCount(4);
    for (const [i, chord] of ['Am', 'F', 'C', 'G'].entries()) {
      await expect(bars.getByRole('button').nth(i)).toContainText(chord);
      await expect(bars.getByRole('button', { name: `Compasso ${i + 1}: ${chord}` })).toBeVisible();
    }
  });

  test('+½ tom vai para Si♭ e o tom sobrevive ao recarregar', async ({ page }) => {
    await page.goto(AM_URL);
    await page.getByRole('button', { name: '+½ tom' }).click();
    await expect(page).toHaveURL(/tom=si-bemol/);
    await expect(page.getByTestId('tom')).toHaveText('Si♭ menor (B♭m)');
    await page.reload();
    await expect(page).toHaveURL(/tom=si-bemol/);
    await expect(page.getByTestId('tom')).toHaveText('Si♭ menor (B♭m)');
  });

  test('Tocar liga o loop sem erros e sair da página não gera erros', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
    const errors = collectErrors(page);
    await page.goto(AM_URL);
    const play = page.getByRole('button', { name: 'Tocar' });
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');

    await page.goto('acordes/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dicionário de acordes');
    expect(errors).toEqual([]);
  });

  test('iPhone: tocar num acorde do campo abre o popover sem navegar', async ({ page }, info) => {
    test.skip(info.project.name !== 'iPhone 15', 'só no iPhone');
    await page.goto(AM_URL);
    const field = page.locator('[data-role="degree"]').first().locator('xpath=ancestor::ol[1]');
    await expect(field.locator('[popover]').first()).toBeAttached();
    // a URL é reescrita na forma canônica depois da hidratação: espera antes de guardar
    await expect(page).toHaveURL(/bpm=/);
    const before = page.url();

    await field.getByRole('link', { name: 'Am', exact: true }).tap();
    await expect(page.getByRole('tooltip')).toBeVisible();
    expect(page.url()).toBe(before);
  });
});

test.describe('transpositor', () => {
  test('?acordes=G D Em C&semitons=2 mostra A E F♯m D e o capotraste na casa 2', async ({ page }) => {
    await page.goto('transpositor/?acordes=G%20D%20Em%20C&semitons=2');
    await expect(page.getByTestId('resultado')).toHaveText(/A\s+E\s+F♯m\s+D/);
    await expect(page.getByText('Capotraste na casa 2', { exact: true })).toBeVisible();
  });
});

test.describe('atalhos da home', () => {
  test('visita seguinte tem os atalhos para as duas ferramentas', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sup:theme', 'sg-cherry'));
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Atalhos' });
    await expect(nav.getByRole('link', { name: /Campo harmônico/ })).toHaveAttribute(
      'href',
      `${BASE}campo-harmonico/`,
    );
    await expect(nav.getByRole('link', { name: /Transpositor/ })).toHaveAttribute('href', `${BASE}transpositor/`);
  });
});

test.describe('layout das páginas de ferramenta', () => {
  for (const route of ['treino/', 'afinador/', 'metronomo/', 'campo-harmonico/', 'ciclo-das-quintas/', 'transpositor/', 'ouvido/', 'treinador-de-notas/']) {
    test(`${route}: .tool-switch cabe na largura da tela`, async ({ page }) => {
      await page.goto(route);
      const box = await page.locator('.tool-switch').boundingBox();
      const width = page.viewportSize()!.width;
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      for (const link of await page.locator('.tool-switch a').all()) {
        const b = (await link.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(width);
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  for (const route of ['treino/', 'campo-harmonico/', 'ciclo-das-quintas/', 'transpositor/']) {
    test(`${route}: a aba Ferramentas do menu fica marcada`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
        /Ferramentas/,
      );
    });
  }
});
