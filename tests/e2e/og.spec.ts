import { expect, test } from './muted';

/** O preview serve em localhost; o og:image é absoluto no domínio do site. Pega só o caminho. */
const localPath = (absolute: string) => {
  const u = new URL(absolute);
  return u.pathname + u.search;
};

async function ogImageOf(page: import('@playwright/test').Page): Promise<string> {
  const content = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(content).toMatch(/^https:\/\/[^/]+\/shut-up-and-play\/og\/.+\.png$/);
  return content!;
}

test('a página de uma música tem og:image absoluto, e o PNG responde', async ({ page, request }) => {
  await page.goto('musicas/foo-fighters--everlong/');
  const image = await ogImageOf(page);
  expect(image).toContain('/og/musicas/foo-fighters--everlong.png');
  const res = await request.get(localPath(image));
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/png');
  expect((await res.body()).length).toBeLessThan(120 * 1024);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /^https:\/\/.+\/musicas\/foo-fighters--everlong\/$/);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'pt_BR');
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /Everlong.*Shut Up & Play|Shut Up & Play.*Everlong/);
  await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', /Everlong/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
});

test('acorde, técnica e página sem cartão próprio têm o PNG certo', async ({ page, request }) => {
  for (const [path, og] of [
    ['acordes/do/maior/', '/og/acordes/do/maior.png'],
    ['tecnicas/palm-mute/', '/og/tecnicas/palm-mute.png'],
    ['afinador/', '/og/geral.png'],
  ] as const) {
    await page.goto(path);
    const image = await ogImageOf(page);
    expect(image).toContain(og);
    expect((await request.get(localPath(image))).status()).toBe(200);
  }
});

test('a home tem o favicon em SVG, e ele responde', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel=icon][type="image/svg+xml"]').getAttribute('href');
  expect(href).toBe('/shut-up-and-play/favicon.svg');
  const res = await request.get(href!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('image/svg+xml');
});
