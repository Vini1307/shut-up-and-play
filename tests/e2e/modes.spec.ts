import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

const CONCEPTS = [
  { id: 'menor-harmonica', level: 6, songs: ['Sultans Of Swing'] },
  { id: 'frigio-e-frigio-dominante', level: 6, songs: ['Laid to Rest', 'Symphony of Destruction'] },
  { id: 'modos-gregos', level: 7, songs: ['Down In A Hole', "Let's Go Crazy"] },
  { id: 'escalas-japonesas', level: 7, songs: [] },
];
const SONGS = [
  'lamb-of-god--laid-to-rest',
  'megadeth--symphony-of-destruction',
  'alice-in-chains--down-in-a-hole',
  'prince--lets-go-crazy',
];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const { id, level, songs } of CONCEPTS) {
  test(`conceito ${id}: o nível dele, músicas e nenhum link quebrado`, async ({ page, request }) => {
    const res = await page.goto(`conceitos/${id}/`);
    expect(res?.status()).toBe(200);
    await expect(page.getByText(`Conceito · nível ${level}`)).toBeVisible();
    // as escalas japonesas são conceito extra: nenhuma trilha as cita
    await expect(page.locator(`a[href="${BASE}trilha/${level}/"]`)).toHaveCount(id === 'escalas-japonesas' ? 0 : 1);
    await expect(page.locator('.songs .song-title')).toHaveText(songs);
    const hrefs = await page
      .locator('a[href]:not([href^="http"]):not([href^="#"])')
      .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!.split('#')[0]!))]);
    for (const h of hrefs) {
      expect(h).toMatch(new RegExp(`^${BASE}`));
      expect((await request.get(h)).status(), h).toBe(200);
    }
  });
}

test('modos-gregos: o link de cada modo tem pelo menos 44×44 px', async ({ page }) => {
  await page.goto('conceitos/modos-gregos/');
  const links = page.locator('.body li a[href*="/escalas/"]');
  await expect(links).toHaveCount(5);
  for (const a of await links.all()) {
    const box = (await a.boundingBox())!;
    expect(box.width, (await a.textContent())!).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('a 320 px os conceitos e as músicas cabem, sem tabela cortada e sem erro no console', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of [...CONCEPTS.map((c) => `conceitos/${c.id}/`), ...SONGS.map((s) => `musicas/${s}/`)]) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    expect(await overflow(page), route).toBeLessThanOrEqual(0);
    const cut = await page.locator('.body table').evaluateAll((ts) => ts.filter((t) => t.scrollWidth > t.clientWidth).length);
    expect(cut, `${route}: tabela cortada`).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('Laid to Rest: Drop D, fora da playlist, fontes e o conceito', async ({ page }) => {
  await page.goto('musicas/lamb-of-god--laid-to-rest/');
  await expect(page.getByRole('link', { name: 'Drop D', exact: true })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Fora da playlist');
  await expect(page.getByRole('link', { name: 'Frígio e frígio dominante' }).first()).toHaveAttribute(
    'href',
    `${BASE}conceitos/frigio-e-frigio-dominante/`,
  );
  for (const host of ['ultimate-guitar.com', 'chords-and-tabs.net', 'line6.com']) {
    await expect(page.locator(`main a[href*="${host}"]`).first()).toBeVisible();
  }
});

test('Down In A Hole: diz a versão e o tom que soa', async ({ page }) => {
  await page.goto('musicas/alice-in-chains--down-in-a-hole/');
  await expect(page.getByText('unplugged (acústica)')).toBeVisible();
  await expect(page.locator('[data-sounding-key]')).toHaveText('soa Lá♭ menor (A♭m)');
});

test('modos gregos: os links do texto têm espaço em volta e o montador abre com um Dm', async ({ page }) => {
  await page.goto('conceitos/modos-gregos/');
  await expect(page.locator('.body')).toContainText('Som maior: lídio (♯4) e mixolídio (♭7).');
  await expect(page.locator('.body')).toContainText('Abra o montador com um Dm parado e aperte');
  await page.getByRole('link', { name: 'montador com um Dm parado' }).click();
  await expect(page.getByTestId('tom')).toHaveText('Ré menor (Dm)');
  await expect(page.getByRole('list', { name: 'Compassos' }).getByRole('button', { name: /^Compasso 1: Dm/ })).toBeVisible();
});

test('a página da escala leva ao conceito que a explica', async ({ page }) => {
  for (const [type, id] of [
    ['menor-harmonica', 'menor-harmonica'],
    ['frigio', 'frigio-e-frigio-dominante'],
    ['dorico', 'modos-gregos'],
    ['hirajoshi', 'escalas-japonesas'],
  ]) {
    await page.goto(`escalas/la/${type}/`);
    await expect(page.locator(`main a[href="${BASE}conceitos/${id}/"]`).first()).toBeVisible();
  }
});

for (const [id, selector, count] of [
  ['escalas-japonesas', 'td > a', 5],
  ['modos-gregos', 'li > a', 6],
] as const) {
  test(`${id}: os links do texto (${selector}) têm 44 px de altura`, async ({ page }) => {
    await page.goto(`conceitos/${id}/`);
    const links = page.locator(`.body ${selector}`);
    await expect(links).toHaveCount(count);
    for (const h of await links.evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) {
      expect(h).toBeGreaterThanOrEqual(44);
    }
  });
}

for (const id of ['menor-harmonica', 'frigio-e-frigio-dominante', 'escalas-japonesas']) {
  test(`${id}: "Ouvir" na tab acende a coluna e não dá erro`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`conceitos/${id}/`);
    const listen = page.getByRole('button', { name: /^Ouvir: / });
    await listen.scrollIntoViewIfNeeded();
    await expect(page.locator('astro-island[component-export="Tab"]:not([ssr])')).toBeAttached();
    await listen.click();
    await expect(page.locator('.body [data-col][data-active]')).toHaveCount(1, { timeout: 15_000 });
    expect(errors).toEqual([]);
  });
}
