import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Rola até a trilha, espera a ilha (`client:only`) montar e devolve o bloco dela. */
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
    await expect(page.locator('[data-level-soon]')).toHaveCount(5);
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
      await section.getByRole('button', { name: i < 10 ? 'Próxima' : 'Ver resultado' }).click();
    }
    await expect(section.getByText(/Você acertou \d+ de 10/)).toBeVisible();

    // a nota da rodada foi gravada (uma rodada, nota entre 0 e 1)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sup:progress:v1') ?? '{}'));
    expect(stored.quizzes['n0-teoria']).toHaveLength(1);
    expect(stored.quizzes['n0-teoria'][0]).toBeGreaterThanOrEqual(0);
    expect(stored.quizzes['n0-teoria'][0]).toBeLessThanOrEqual(1);

    await page.reload();
    const again = await track(page, 'Teoria', 'Começar rodada');
    await expect(again.getByText(/Rodadas seguidas com ≥ 90%: \d de 2/)).toBeVisible();
  });

  test('duas rodadas aprovadas salvas: o critério n0-teoria aparece como cumprido', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('sup:progress:v1')) {
        localStorage.setItem('sup:progress:v1', JSON.stringify({ criteria: {}, quizzes: { 'n0-teoria': [1, 0.9] } }));
      }
    });
    await page.goto('trilha/0/');
    const section = await track(page, 'Teoria', 'Começar rodada');
    await expect(section.getByText('Cumprido ✓')).toBeVisible();
    await expect(section.getByText(/Rodadas seguidas/)).toHaveCount(0);
  });

  test('progresso salvo não causa erro de hidratação nem outro erro em /trilha/0/', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => {
      const today = new Date().toISOString();
      localStorage.setItem(
        'sup:progress:v1',
        JSON.stringify({ criteria: { 'n0-acordes-ritmo': [today] }, quizzes: { 'n0-teoria': [1, 0.9] } }),
      );
    });
    await page.goto('trilha/0/');
    await expect(page.getByText('1 de 4 critérios cumpridos')).toBeVisible();
    const chords = await track(page, 'Acordes & Ritmo');
    await expect(chords.getByText('Dias cumpridos: 1 de 2')).toBeVisible();
    await track(page, 'Teoria', 'Começar rodada');
    await page.goto('trilha/');
    await expect(page.locator('[data-level-card="0"]').getByText('1 de 4 critérios cumpridos')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('conceito: "Abrir na ferramenta" usa a barra final antes da query', async ({ page }) => {
    await page.goto('conceitos/exercicio-cromatico/');
    const tool = page.getByRole('link', { name: 'Abrir na ferramenta' });
    await expect(tool).toHaveAttribute('href', '/shut-up-and-play/metronomo/?bpm=60');
    const res = await page.request.get((await tool.getAttribute('href')) ?? '');
    expect(res.status()).toBe(200);
  });

  test('a página da música linka o nível dela em /trilha/<n>/', async ({ page }) => {
    await page.goto('musicas/nirvana--smells-like-teen-spirit/');
    const link = page.locator(`a[href="${BASE}trilha/2/"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}trilha/2/$`));
  });

  test('conceito linkado abre com as 4 seções', async ({ page }) => {
    await page.goto('trilha/0/');
    const link = page.locator('[data-concept="partes-da-guitarra"] a').first();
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
