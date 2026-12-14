import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const BLUES = 'blues/';

/** Abre /blues/ e espera a ilha hidratar (o Astro tira o `ssr`): clique antes disso se perde. */
async function openHydrated(page: Page) {
  await page.goto(BLUES);
  await expect(page.locator('astro-island[component-export="BluesForm"]')).not.toHaveAttribute('ssr', /.*/);
}

const grid = (page: Page) => page.getByRole('list', { name: 'Os 12 compassos' });

test.describe('/blues/ sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('h1, a grade com E7 e B7, os cartões e as músicas', async ({ page }) => {
    await page.goto(BLUES);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blues');
    await expect(page.locator('.poster-title .eyebrow')).toHaveText('Seção');

    const cells = grid(page).getByRole('listitem');
    await expect(cells).toHaveCount(12);
    await expect(cells.nth(0)).toContainText('E7');
    await expect(cells.nth(4)).toContainText('A7');
    await expect(cells.nth(11)).toContainText('B7');

    const cards = page.locator('[data-card]');
    await expect(cards).toHaveCount(10);
    // a ordem da lista de conceitos do PROMPT
    expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))).toEqual([
      'blues-12-compassos',
      'shuffle-12-compassos',
      'acordes-7-e-9',
      'escala-blues',
      'mistura-de-pentatonicas',
      'pergunta-e-resposta',
      'bend-e-vibrato',
      'blues-lento-12-8',
      'blues-menor',
      'slide-e-afinacoes-abertas',
    ]);

    const songs = page.locator('[data-blues-song]');
    expect(await songs.count()).toBeGreaterThan(0);
    await expect(page.locator('[data-blues-song="robert-johnson--sweet-home-chicago"]')).toContainText('Sweet Home Chicago');
    await expect(
      page.locator('[data-blues-song="freddie-king--hide-away"]').getByRole('link', { name: /no site$/ }),
    ).toHaveAttribute('href', `${BASE}musicas/freddie-king--hide-away/`);
    await expect(songs.first().getByRole('link', { name: /^fonte 1: .+ \(abre em nova aba\)$/ })).toHaveAttribute(
      'target',
      '_blank',
    );

    await expect(page.locator('[data-brazilian-blues]')).toContainText('duas fontes escritas');
    await expect(page.locator('[data-brazilian-blues] a')).toHaveAttribute('href', /github\.com\/.+\/issues\/new/);
  });
});

test.describe('/blues/ com JavaScript', () => {
  test('o CSS do BluesForm chega: a grade tem colunas', async ({ page }) => {
    await openHydrated(page);
    const columns = await grid(page).evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBeGreaterThanOrEqual(2);
    // o botão vem do ScaleExplorer (composes): altura de toque
    const box = await page.getByRole('button', { name: 'Quick change' }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test('quick change escreve ?quick=1 e o compasso 2 vira A7', async ({ page }) => {
    await openHydrated(page);
    await page.getByRole('button', { name: 'Quick change' }).click();
    await expect(page).toHaveURL(/\/blues\/\?quick=1$/);
    await expect(grid(page).getByRole('listitem').nth(1)).toContainText('A7');
  });

  test('o link do montador abre o campo harmônico com o tom e a progressão; E7 no compasso 1', async ({ page }) => {
    await openHydrated(page);
    const link = page.getByRole('link', { name: 'Tocar em loop no montador' });
    await expect(link).toHaveAttribute('href', new RegExp(`^${BASE}campo-harmonico/\\?`));
    await link.click();
    await expect(page).toHaveURL(/\/campo-harmonico\/\?.*tom=mi/);
    await expect(page).toHaveURL(/[?&]p=/);
    const bars = page.getByRole('list', { name: 'Compassos' });
    await expect(bars.getByRole('button')).toHaveCount(12);
    await expect(bars.getByRole('button').first()).toContainText('E7');
  });

  test('"Ferramentas" fica marcado no menu', async ({ page }) => {
    await openHydrated(page);
    await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
      /Ferramentas/,
    );
  });
});

test('os links dos cartões respondem 200', async ({ page, request }) => {
  await page.goto(BLUES);
  const hrefs = await page.locator('[data-card] a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThanOrEqual(10);
  for (const h of hrefs) {
    expect(h).toMatch(new RegExp(`^${BASE}`));
    const res = await request.get(h);
    expect(res.status(), h).toBe(200);
  }
});

test('/conceitos/blues-menor/ responde 200 e não liga para o nível 3, ainda não publicado', async ({ page }) => {
  const res = await page.goto('conceitos/blues-menor/');
  expect(res?.status()).toBe(200);
  await expect(page.locator(`a[href^="${BASE}trilha/3"]`)).toHaveCount(0);
});

test('todos os links internos e as ilhas usam o base path', async ({ page }) => {
  await page.goto(BLUES);
  const refs = await page.evaluate(() =>
    [
      ...[...document.querySelectorAll('a[href], link[href]')].map((e) => e.getAttribute('href')),
      ...[...document.querySelectorAll('script[src]')].map((e) => e.getAttribute('src')),
      ...[...document.querySelectorAll('astro-island')].flatMap((e) => [
        e.getAttribute('component-url'),
        e.getAttribute('renderer-url'),
      ]),
    ].filter((v): v is string => !!v && !/^(https?:|mailto:|#|data:)/.test(v)),
  );
  expect(refs.length).toBeGreaterThan(0);
  for (const r of refs) expect(r, `"${r}" fora do base`).toMatch(new RegExp(`^${BASE}`));
});

test.describe('a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('sem rolagem horizontal', async ({ page }) => {
    await page.goto(BLUES);
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => ({
      vw: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
  });
});
