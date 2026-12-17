import { expect, test, type Page } from './muted';

// 13/12/2026 cai em Em no acorde do dia: as seis cordas soam
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-13T12:00:00'));
});

const guitar = (page: Page, id: string) => page.locator(`[data-hero] [data-guitar="${id}"]`);
const outline = (page: Page) =>
  page.locator('[data-hero] [data-guitar] [data-id="contorno"]').first().getAttribute('d');
const strings = (page: Page) =>
  page.locator('[data-hero] .corda').evaluateAll((els) => els.map((e) => e.getAttribute('d')));
/** Guarda quantas guitarras já dividiram o palco: com a máquina ocupada, olhar de fora perde a troca. */
const countGuitars = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector('[data-hero] .guitar')!;
    const w = window as unknown as { __most: number };
    w.__most = 1;
    new MutationObserver(() => (w.__most = Math.max(w.__most, el.childElementCount))).observe(el, { childList: true });
  });
const mostGuitars = (page: Page) => page.evaluate(() => (window as unknown as { __most: number }).__most);

test('a home mostra a guitarra do tema salvo, com seis cordas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sup:theme', 'seafoam'));
  await page.goto('./');
  await expect(guitar(page, 'seafoam')).toBeVisible();
  await expect(page.locator('[data-hero] .corda')).toHaveCount(6);
  await expect(page.locator('[data-hero]').getByRole('button', { name: 'Seafoam' })).toHaveAttribute('aria-pressed', 'true');
});

test('trocar o acabamento faz o morph e grava o tema', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(guitar(page, 'sg-cherry')).toBeVisible();
  const before = await outline(page);
  await countGuitars(page);

  await page.locator('[data-hero]').getByRole('button', { name: 'Black Beauty' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'black-beauty');
  // no meio do caminho as duas guitarras dividem o palco
  await expect.poll(() => mostGuitars(page)).toBe(2);
  await expect(page.locator('[data-hero] [data-guitar]')).toHaveCount(1);
  await expect(guitar(page, 'black-beauty')).toBeVisible();
  expect(await outline(page)).not.toBe(before);

  await page.reload();
  await expect(guitar(page, 'black-beauty')).toBeVisible();
  expect(errors).toEqual([]);
});

test('o seletor "Do seu jeito" também troca a guitarra', async ({ page }) => {
  await page.goto('./');
  await expect(guitar(page, 'sg-cherry')).toBeVisible();
  await page.getByRole('radio', { name: /Butterscotch/ }).click();
  await expect(page.locator('[data-hero] [data-guitar]')).toHaveCount(1);
  await expect(guitar(page, 'butterscotch')).toBeAttached();
});

test('com movimento reduzido a guitarra troca na hora', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(guitar(page, 'sg-cherry')).toBeVisible();
  await countGuitars(page);
  await page.locator('[data-hero]').getByRole('button', { name: 'Sunburst' }).click();
  await expect(guitar(page, 'sunburst')).toBeVisible();
  expect(await mostGuitars(page)).toBe(1);
  await expect(page.locator('[data-hero] .tilt')).not.toHaveAttribute('style', /tilt/);
});

test('tocar o acorde do dia vibra as cordas, que depois voltam ao lugar', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('[data-hero] .corda')).toHaveCount(6);
  const still = await strings(page);
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await expect.poll(async () => (await strings(page)).filter((d, i) => d !== still[i]).length, { timeout: 15_000 }).toBe(6);
  await expect.poll(() => strings(page), { timeout: 10_000 }).toEqual(still);
});

test('canhoto espelha a guitarra', async ({ page }) => {
  await page.goto('./');
  await expect(guitar(page, 'sg-cherry')).toBeVisible();
  const headX = async () => {
    const stage = (await page.locator('[data-hero] .stage').boundingBox())!;
    const post = (await page.locator('[data-hero] [data-id="headstock"]').boundingBox())!;
    return (post.x + post.width / 2 - stage.x) / stage.width;
  };
  expect(await headX()).toBeGreaterThan(0.6);
  await page.getByRole('switch', { name: /Canhoto/ }).click();
  await expect.poll(headX).toBeLessThan(0.4);
});
