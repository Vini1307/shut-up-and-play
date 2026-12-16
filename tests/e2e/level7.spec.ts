import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

const CONCEPTS = [
  { id: 'acordes-emprestados', songs: ['Creep'] },
  { id: 'modulacao', songs: ['My Girl'] },
  { id: 'compassos-7-4-e-7-8', songs: ['Them Bones'], tab: true },
  { id: 'improviso-modal', songs: ['Down In A Hole'], tab: true },
  { id: 'mirar-notas-do-acorde', songs: [], tab: true },
  { id: 'dominantes-secundarias', songs: ["Don't Look Back in Anger"] },
  { id: 'ouvir-modos-e-modulacao', songs: [] },
];
const OLD = ['modos-gregos', 'marusa', 'extensoes'];
const SONGS = [
  'radiohead--creep',
  'the-temptations--my-girl',
  'alice-in-chains--them-bones',
  'oasis--dont-look-back-in-anger',
  'alice-in-chains--down-in-a-hole',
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
  test(`conceito ${id}: nível 7, músicas e nenhum link quebrado`, async ({ page, request }) => {
    await page.goto(`conceitos/${id}/`);
    await expect(page.getByText('Conceito · nível 7')).toBeVisible();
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

test('a 320 px os conceitos e as músicas do nível 7 cabem, sem tabela cortada e sem erro', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of [...[...CONCEPTS.map((c) => c.id), ...OLD].map((id) => `conceitos/${id}/`), ...SONGS.map((s) => `musicas/${s}/`)]) {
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

for (const { name, query, key, bars, bpm } of [
  { name: 'o vamp dórico', query: 'tom=re&modo=menor&p=i-IV&bpm=90', key: 'Ré menor (Dm)', bars: ['Dm', 'G'], bpm: '90' },
  { name: 'o vamp mixolídio', query: 'tom=sol&modo=maior&p=I-bVII&bpm=90', key: 'Sol maior (G)', bars: ['G', 'F'], bpm: '90' },
  {
    name: 'a marusa em Dó',
    query: 'tom=do&modo=maior&p=IV7M-III7-vi7_v7-I7&bpm=80',
    key: 'Dó maior (C)',
    bars: ['F7M', 'E7', 'Am7', 'Gm7', 'C7'],
    bpm: '80',
  },
]) {
  test(`${name} abre no montador com os acordes e o BPM do link`, async ({ page }) => {
    await page.goto(`campo-harmonico/?${query}`);
    await expect(page.getByTestId('tom')).toHaveText(key);
    const list = page.getByRole('list', { name: 'Compassos' }).getByRole('button', { name: /^Compasso \d[:,]/ });
    await expect(list).toHaveCount(bars.length);
    for (const [i, chord] of bars.entries()) {
      await expect(list.nth(i)).toHaveAccessibleName(new RegExp(`^Compasso \\d.*: ${chord}(?![\\w♯♭])`));
    }
    await expect(page).toHaveURL(new RegExp(`bpm=${bpm}$`));
  });
}

test('o metrônomo abre em 7/4 com acento só no 1, e em 7/8 com 2 + 2 + 3', async ({ page }) => {
  for (const [query, bpm, accents] of [
    ['bpm=80&compasso=7-4', '80', 'annnnnn'],
    ['bpm=120&compasso=7-8', '120', 'ananann'],
  ] as const) {
    await page.goto(`metronomo/?${query}`);
    await expect(page.getByTestId('bpm')).toHaveText(bpm);
    const beats = page.getByRole('group', { name: 'Tempos do compasso' }).getByRole('button');
    await expect(beats).toHaveCount(7);
    expect(await beats.evaluateAll((bs) => bs.map((b) => b.getAttribute('data-accent')).join(''))).toBe(accents);
  }
});

test('o treino de ouvido abre com as terças e as sétimas', async ({ page }) => {
  await page.goto('ouvido/?itens=terca-menor,terca-maior,setima-menor,setima-maior');
  await expect(page).toHaveURL(/itens=terca-menor,terca-maior,setima-menor,setima-maior$/);
});

test('os links do texto têm espaço em volta', async ({ page }) => {
  for (const [id, text] of [
    ['acordes-emprestados', 'O montador com essa sequência toca junto'],
    ['compassos-7-4-e-7-8', 'Ligue o metrônomo em 7/4 a 80 BPM. O clique'],
    ['improviso-modal', 'Abra o vamp dórico a 90 BPM. Use'],
    ['mirar-notas-do-acorde', 'Abra a base no montador e improvise'],
    ['modulacao', 'Ouça no montador: em Dó, em Ré♭ e em Ré.'],
    ['ouvir-modos-e-modulacao', 'O treino de ouvido já vem'],
  ] as const) {
    await page.goto(`conceitos/${id}/`);
    await expect(page.locator('.body')).toContainText(text);
  }
});

test('acorde com baixo aparece com ♯ na página da música', async ({ page }) => {
  await page.goto('musicas/oasis--dont-look-back-in-anger/');
  await expect(page.getByRole('region', { name: 'Acordes do trecho' }).getByRole('listitem')).toHaveText(['G', 'E7/G♯', 'Am']);
});
