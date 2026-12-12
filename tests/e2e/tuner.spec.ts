import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const WAV = path.resolve(import.meta.dirname, '../fixtures/audio/a2-110hz.wav');

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// launchOptions não pode ficar dentro de describe. Valem para o arquivo todo; só o Chrome as lê.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${WAV}`,
    ],
  },
});

test.describe('afinador com microfone falso (Chrome)', () => {
  test('ativar lê A na corda 5 e parar volta ao estado ocioso', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'microfone falso só no Chrome');
    const errors = collectErrors(page);
    await page.goto('afinador/');
    await expect(page.getByText('O som do microfone é analisado no seu aparelho e não sai dele.')).toBeVisible();

    await page.getByRole('button', { name: 'Ativar microfone' }).click();
    await expect(page.getByText('Corda 5', { exact: true })).toBeVisible({ timeout: 5000 });
    // a nota lida fica no parágrafo logo acima de "Corda 5" (as classes do CSS Module são hasheadas)
    await expect(page.getByText('Corda 5', { exact: true }).locator('xpath=preceding-sibling::p[1]')).toHaveText('ALá');

    await page.getByRole('button', { name: 'Parar' }).click();
    await expect(page.getByText('Toque uma corda', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('afinador sem microfone', () => {
  test('microfone negado mostra a mensagem e "Tentar de novo"', async ({ page, context }) => {
    await context.grantPermissions([]);
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await page.goto('afinador/');
    await page.getByRole('button', { name: 'Ativar microfone' }).click();
    await expect(page.getByRole('alert')).toContainText('O navegador bloqueou o microfone');
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  });

  test('ouvir a corda 6 não gera erros no console', async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto('afinador/');
    const btn = page.getByRole('button', { name: 'Ouvir corda 6 (Mi)' });
    if (info.project.use.hasTouch) await btn.tap();
    else await btn.click();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
});
