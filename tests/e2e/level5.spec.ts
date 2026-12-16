import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

const CONCEPTS = [
  { id: 'sus-e-add9', songs: ['Nutshell', 'unravel'] },
  { id: 'semicolcheias-funk', songs: ['Kiss'], tab: true },
  { id: 'ligar-a-pentatonica', songs: [], tab: true },
  { id: 'arpejos-de-tetrades', songs: ['Snow (Hey Oh)'], tab: true },
  { id: 'campo-em-tetrades', songs: [] },
  { id: 'ii-v-i', songs: ['Still Got the Blues'] },
  { id: 'ouvir-tetrades', songs: [] },
];
const SONGS = ['gary-moore--still-got-the-blues', 'prince--kiss', 'red-hot-chili-peppers--snow-hey-oh'];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

for (const { id, songs } of CONCEPTS) {
  test(`conceito ${id}: nível 5, músicas e nenhum link quebrado`, async ({ page, request }) => {
    await page.goto(`conceitos/${id}/`);
    await expect(page.getByText('Conceito · nível 5')).toBeVisible();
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

test('a 320 px os conceitos e as músicas do nível 5 cabem, sem tabela cortada e sem erro', async ({ page }) => {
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

test('as ferramentas do nível 5 abrem com os parâmetros do link', async ({ page }) => {
  await page.goto('campo-harmonico/?tom=re&modo=maior&p=IV7M-V7-iii7-vi7&bpm=70');
  await expect(page.getByTestId('tom')).toHaveText('Ré maior (D)');
  const bars = page.getByRole('list', { name: 'Compassos' }).getByRole('button', { name: /^Compasso \d: / });
  await expect(bars).toHaveCount(4);
  for (const [i, chord] of ['G7M', 'A7', 'F♯m7', 'Bm7'].entries()) {
    await expect(bars.nth(i)).toHaveAccessibleName(new RegExp(`^Compasso ${i + 1}: ${chord}`));
  }
  await expect(page).toHaveURL(/bpm=70$/);
  await page.goto('metronomo/?bpm=80&sub=4');
  await expect(page.getByTestId('bpm')).toHaveText('80');
  const sub = page.getByRole('group', { name: 'Subdivisão' }).getByRole('button', { pressed: true });
  await expect(sub).toHaveAccessibleName(/semicolcheia/i);
});

test('os links do texto têm espaço em volta', async ({ page }) => {
  await page.goto('conceitos/ii-v-i/');
  await expect(page.locator('.body')).toContainText('Abra o ciclo das quintas e ache');
  await page.goto('conceitos/semicolcheias-funk/');
  await expect(page.locator('.body')).toContainText('Ligue o metrônomo a 60 BPM e toque');
  await page.goto('conceitos/ouvir-tetrades/');
  await expect(page.locator('.body')).toContainText('Abra o treino de ouvido, que já vem');
});
