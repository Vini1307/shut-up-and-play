import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Rola até a trilha para a ilha `client:visible` montar e devolve o bloco dela. */
async function track(page: Page, name: string, ready = 'Consegui hoje') {
  const section = page.locator('section.track', { has: page.getByRole('heading', { level: 2, name, exact: true }) });
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('button', { name: ready })).toBeVisible();
  return section;
}

test.describe('trilha', () => {
  test('visão geral: 3 níveis, "Em breve" e clique no nível 0 abre as 4 trilhas', async ({ page }) => {
    await page.goto('trilha/');
    await expect(page.locator('[data-level-card]')).toHaveCount(3);
    await expect(page.getByRole('heading', { level: 2, name: 'Em breve' })).toBeVisible();
    await expect(page.locator('[data-level-soon]').first()).toBeVisible();
    await page.locator('[data-level-card="0"] a').click();
    await expect(page).toHaveURL(new RegExp(`${BASE}trilha/0/$`));
    for (const name of ['Acordes & Ritmo', 'Riffs & Solo', 'Teoria', 'Ouvido']) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    }
  });

  test('"Consegui hoje" mostra 1 de 2 e o estado sobrevive ao reload', async ({ page }) => {
    await page.goto('trilha/0/');
    const section = await track(page, 'Acordes & Ritmo');
    const btn = section.getByRole('button', { name: 'Consegui hoje' });
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await expect(section.getByText('Dias cumpridos: 1 de 2')).toBeVisible();

    await page.reload();
    const again = await track(page, 'Acordes & Ritmo');
    await expect(again.getByRole('button', { name: 'Consegui hoje' })).toHaveAttribute('aria-pressed', 'true');
    await expect(again.getByText('Dias cumpridos: 1 de 2')).toBeVisible();
  });

  test('quiz n0-teoria: 10 perguntas terminam em "Você acertou" e o estado das rodadas persiste', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'quiz longo: só no Chrome (lento no mobile emulado)');
    await page.goto('trilha/0/');
    const section = await track(page, 'Teoria', 'Começar rodada');
    await expect(section.getByText(/Rodadas seguidas com ≥ 90%: 0 de 2/)).toBeVisible();
    await section.getByRole('button', { name: 'Começar rodada' }).click();
    for (let i = 1; i <= 10; i++) {
      await expect(section.getByText(`Pergunta ${i} de 10`)).toBeVisible();
      await section.locator('ul li button').first().click();
      await section.getByRole('button', { name: 'Próxima' }).click();
    }
    await expect(section.getByText(/Você acertou \d+ de 10/)).toBeVisible();

    await page.reload();
    const again = await track(page, 'Teoria', 'Começar rodada');
    await expect(again.getByText(/Rodadas seguidas com ≥ 90%: \d de 2/)).toBeVisible();
    await expect(again.getByRole('button', { name: 'Começar rodada' })).toBeVisible();
  });

  test('conceito linkado abre com as 4 seções', async ({ page }) => {
    await page.goto('trilha/0/');
    const link = page.locator('[data-concept="partes-da-guitarra"] a');
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}conceitos/partes-da-guitarra/$`));
    for (const h of ['O que é', 'Como fazer', 'Dica', 'Erro comum']) {
      await expect(page.getByRole('heading', { name: h, exact: true })).toBeVisible();
    }
  });

  test('a música do nível 1 abre /musicas/<id>/', async ({ page }) => {
    await page.goto('trilha/1/');
    const first = page.locator('[data-song] a.song-title').first();
    const id = await first.locator('xpath=ancestor::li').getAttribute('data-song');
    expect(id).toBeTruthy();
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}musicas/${id}/$`));
  });

  test('em /trilha/1/ o item "Trilha" da navegação é a página atual', async ({ page }) => {
    await page.goto('trilha/1/');
    const current = page.locator('nav[aria-label="Principal"] a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText('Trilha');
    await expect(current).toHaveAttribute('href', `${BASE}trilha/`);
  });
});
