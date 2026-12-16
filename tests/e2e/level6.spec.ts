import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

const CONCEPTS = [
  { id: 'afinacoes-graves', songs: ['Toxicity'] },
  { id: 'chug-em-semicolcheias', songs: [], tab: true },
  { id: 'cadencia-andaluza', songs: ['Sultans Of Swing'] },
  { id: 'palhetada-alternada-rapida', songs: ['Misirlou', 'Cowboys from Hell'], tab: true },
  { id: 'pinch-harmonic', songs: ['Cowboys from Hell'], tab: true },
  { id: 'ouvir-escalas-menores', songs: [] },
];
const SONGS = [
  'system-of-a-down--toxicity',
  'dick-dale--misirlou',
  'pantera--cowboys-from-hell',
];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

for (const { id, songs } of CONCEPTS) {
  test(`conceito ${id}: nível 6, músicas e nenhum link quebrado`, async ({ page, request }) => {
    await page.goto(`conceitos/${id}/`);
    await expect(page.getByText('Conceito · nível 6')).toBeVisible();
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

test('a 320 px os conceitos e as músicas do nível 6 cabem, sem tabela cortada e sem erro', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of [...CONCEPTS.map((c) => `conceitos/${c.id}/`), ...SONGS.map((s) => `musicas/${s}/`)]) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, route).toBeLessThanOrEqual(0);
    const cut = await page.locator('.body table').evaluateAll((ts) => ts.filter((t) => t.scrollWidth > t.clientWidth).length);
    expect(cut, `${route}: tabela cortada`).toBe(0);
  }
  expect(errors).toEqual([]);
});

for (const { id } of CONCEPTS.filter((c) => c.tab)) {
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

test('a andaluza abre em Lá menor com o E maior, a 80 BPM', async ({ page }) => {
  await page.goto('campo-harmonico/?tom=la&modo=menor&p=i-VII-VI-V&bpm=80');
  await expect(page.getByTestId('tom')).toHaveText('Lá menor (Am)');
  const bars = page.getByRole('list', { name: 'Compassos' }).getByRole('button', { name: /^Compasso \d: / });
  await expect(bars).toHaveCount(4);
  for (const [i, chord] of ['Am', 'G', 'F', 'E'].entries()) {
    await expect(bars.nth(i)).toHaveAccessibleName(new RegExp(`^Compasso ${i + 1}: ${chord}(?![\\w♯♭])`));
  }
  await expect(page).toHaveURL(/p=i-VII-VI-V&bpm=80$/);
});

test('os metrônomos do nível 6 abrem no andamento e na subdivisão do link', async ({ page }) => {
  for (const [query, bpm, sub] of [
    ['bpm=100&sub=4', '100', /semicolcheia/i],
    ['bpm=120&sub=4', '120', /semicolcheia/i],
    ['bpm=90&sub=2', '90', /^colcheia/i],
  ] as const) {
    await page.goto(`metronomo/?${query}`);
    await expect(page.getByTestId('bpm')).toHaveText(bpm);
    const pressed = page.getByRole('group', { name: 'Subdivisão' }).getByRole('button', { pressed: true });
    await expect(pressed).toHaveAccessibleName(sub);
  }
});

test('o C5 abre em Drop C', async ({ page }) => {
  await page.goto('acordes/do/5/?afinacao=drop-c');
  await expect(page.getByLabel('Afinação')).toHaveValue('drop-c');
});

test('o treino de ouvido abre só com as duas segundas', async ({ page }) => {
  await page.goto('ouvido/?itens=segunda-menor,segunda-maior');
  await expect(page).toHaveURL(/itens=segunda-menor,segunda-maior$/);
});

test('os links do texto têm espaço em volta', async ({ page }) => {
  await page.goto('conceitos/chug-em-semicolcheias/');
  await expect(page.locator('.body')).toContainText('Ligue o metrônomo a 60 BPM e toque');
  await page.goto('conceitos/cadencia-andaluza/');
  await expect(page.locator('.body')).toContainText('Abra a progressão no montador e toque');
  await page.goto('conceitos/ouvir-escalas-menores/');
  await expect(page.locator('.body')).toContainText('Abra o treino de ouvido, que já vem');
});
