import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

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

/** No celular é toque; no computador, clique. */
async function press(target: Locator, info: TestInfo) {
  if (info.project.use.hasTouch) await target.tap();
  else await target.click();
}

/** Os chips do <Acorde> trocam o link de fallback na hidratação: espera os popovers existirem. */
async function waitForChips(page: Page) {
  await expect(page.locator('[popover]').first()).toBeAttached();
}

test.describe('índice /afinacoes/', () => {
  test('tem 15 cartões com links dentro do base, agrupados por família na ordem certa', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('afinacoes/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Afinações');
    await expect(page.getByRole('heading', { name: 'Como usar' })).toBeVisible();

    const cards = page.locator('[data-tuning-card]');
    await expect(cards).toHaveCount(15);
    const hrefs = await cards.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of hrefs) expect(h).toMatch(new RegExp(`^${BASE}afinacoes/[a-z0-9-]+/$`));
    expect(new Set(hrefs).size).toBe(15);

    await expect(page.locator('[data-tuning-group] h2')).toHaveText([
      'Padrão',
      'Abaixadas',
      'Drop',
      'Abertas',
      '7 cordas',
    ]);
    expect(errors).toEqual([]);
  });

  test('cartão mostra nome, notas, resumo e o selo de cordas mais grossas só quando precisa', async ({ page }) => {
    await page.goto('afinacoes/');
    const dropB = page.locator('[data-tuning-card="drop-b"]');
    await expect(dropB).toContainText('Drop B');
    await expect(dropB).toContainText('B F♯ B E G♯ C♯');
    await expect(dropB.getByText('Cordas mais grossas')).toBeVisible();
    await expect(page.locator('[data-tuning-card="drop-d"]').getByText('Cordas mais grossas')).toHaveCount(0);
  });
});

test.describe('página /afinacoes/[id]/', () => {
  test('Drop D mostra nome, notas e o passo da padrão; ouvir a corda 6 não gera erros', async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto('afinacoes/drop-d/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Drop D');
    await expect(page.getByText('D A D G B E', { exact: true })).toBeVisible();
    await expect(page.getByText('Corda 6: afrouxe 1 tom, de Mi para Ré.')).toBeVisible();

    await press(page.getByRole('button', { name: 'Ouvir corda 6' }), info);
    // dá tempo de o módulo carregar e a corda tocar
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test('aviso de cordas mais grossas: aparece em Drop B, não em Drop D', async ({ page }) => {
    await page.goto('afinacoes/drop-b/');
    await expect(page.getByRole('note')).toContainText('cordas mais grossas');
    await page.goto('afinacoes/drop-d/');
    await expect(page.getByRole('note')).toHaveCount(0);
  });

  test('Drop C♯ tem a seção "Mesmo som, outro nome"', async ({ page }) => {
    await page.goto('afinacoes/drop-c-sustenido/');
    await expect(page.getByRole('heading', { name: 'Mesmo som, outro nome' })).toBeVisible();
  });

  test('alias drop-d-bemol responde 200 com canonical em drop-c-sustenido', async ({ page }) => {
    const res = await page.goto('afinacoes/drop-d-bemol/');
    expect(res?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${BASE}afinacoes/drop-c-sustenido/$`),
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
});

test.describe('afinação do site', () => {
  test('computador: "Usar esta afinação no site" vale nos acordes e marca o cartão no índice', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    // sem nada salvo, a padrão é a do site
    await page.goto('afinacoes/');
    await expect(page.locator('[data-tuning-card="padrao"]').getByText('Afinação do site')).toBeVisible();

    await page.goto('afinacoes/drop-d/');
    const use = page.getByRole('button', { name: 'Usar esta afinação no site' });
    await use.click();
    await expect(page.getByRole('button', { name: 'Esta é a afinação do site' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.goto('acordes/la/menor/');
    await expect(page.getByLabel('Afinação')).toHaveValue('drop-d');

    await page.goto('afinacoes/');
    await expect(page.locator('[data-tuning-card="drop-d"]').getByText('Afinação do site')).toBeVisible();
    await expect(page.locator('[data-site-badge]:visible')).toHaveCount(1);
  });

  test('computador: chip D5 abre o popover com link já na afinação', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    await page.goto('afinacoes/drop-d/');
    await waitForChips(page);
    await page.getByRole('region', { name: 'Acordes nesta afinação' }).getByRole('link', { name: 'D5', exact: true }).hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip.getByRole('link', { name: 'Ver acorde completo' })).toHaveAttribute(
      'href',
      /\?afinacao=drop-d$/,
    );
  });

  test('computador: a página de acorde liga para a afinação escolhida', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    await page.goto('acordes/la/menor/');
    // na padrão não há link
    await expect(page.getByLabel('Afinação')).toHaveValue('padrao');
    await expect(page.getByRole('link', { name: /^Sobre a afinação/ })).toHaveCount(0);

    await page.goto('acordes/la/menor/?afinacao=drop-d');
    const link = page.getByRole('link', { name: 'Sobre a afinação Drop D' });
    await expect(link).toHaveAttribute('href', `${BASE}afinacoes/drop-d/`);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}afinacoes/drop-d/$`));
  });
});
