import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const QUINTA = 'intervalos/quinta-justa/';
const FAILED = 'Não foi possível carregar o áudio';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Os diagramas da ilha (o SVG do Fretboard). */
const boards = (page: Page) => page.getByRole('img', { name: /a partir de .*, tônica na corda \d/ });

/** A ilha é client:only: espera ela montar (os botões de "Ouvir" aparecem). */
async function waitForExplorer(page: Page) {
  await expect(page.getByRole('button', { name: 'Subindo' })).toBeVisible();
}

test.describe('página de intervalo sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('quinta justa: título, semitons, exemplo em Lá e inversão em texto estático', async ({ page }) => {
    await page.goto(QUINTA);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quinta justa (5J)');
    await expect(page.getByTestId('semitons')).toHaveText('7 semitons');
    await expect(page.getByTestId('exemplo')).toHaveText('Em Lá: Lá (A) → Mi (E)');
    await expect(page.getByTestId('inversao')).toHaveText('Invertido, vira 4J');
    // as referências também ficam legíveis, com a fonte externa
    const refs = page.getByRole('region', { name: 'Músicas de referência' });
    const source = refs.getByRole('link', { name: 'Fonte: Star Wars (abre em nova aba)' });
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', 'noopener');
    // sem JS, o espaço da ilha não fica reservado (nada de buraco)
    expect(await page.locator('section.tool').evaluate((s) => getComputedStyle(s).minHeight)).toBe('auto');
  });

  test('trítono é a própria inversão; a oitava não tem inversão', async ({ page }) => {
    await page.goto('intervalos/tritono/');
    await expect(page.getByTestId('inversao')).toHaveText('Invertido, vira 4aum/5dim');
    await page.goto('intervalos/oitava/');
    await expect(page.getByTestId('semitons')).toHaveText('12 semitons');
    await expect(page.getByTestId('inversao')).toHaveCount(0);
  });

  test('o índice traz a tabela com os 12 intervalos', async ({ page }) => {
    await page.goto('intervalos/');
    await expect(page.locator('[data-interval-table] tbody tr')).toHaveCount(12);
  });
});

test.describe('página de intervalo', () => {
  test('os dois diagramas aparecem depois de montar, sem erros', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(QUINTA);
    await waitForExplorer(page);
    await expect(boards(page)).toHaveCount(2);
    await expect(boards(page).first()).toHaveAccessibleName(/^Quinta justa \(5J\) a partir de Lá, tônica na corda 6/);
    await expect(boards(page).nth(1)).toHaveAccessibleName(/tônica na corda 5/);
    expect(errors).toEqual([]);
  });

  test('o CSS do braço vem no build: o braço não sai preto', async ({ page }) => {
    await page.goto(QUINTA);
    await waitForExplorer(page);
    const fill = await boards(page)
      .first()
      .locator('rect')
      .first()
      .evaluate((r) => getComputedStyle(r).fill);
    expect(fill).not.toBe('rgb(0, 0, 0)');
  });

  test('depois de montar, o espaço reservado da ilha sai', async ({ page }) => {
    await page.goto(QUINTA);
    await waitForExplorer(page);
    await expect(page.locator('astro-island[component-export="IntervalExplorer"]')).not.toHaveAttribute('ssr', /.*/);
    expect(await page.locator('section.tool').evaluate((s) => getComputedStyle(s).minHeight)).toBe('auto');
  });

  test('clicar em "Subindo" não gera erro no console', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(QUINTA);
    await waitForExplorer(page);
    const sample = page.waitForResponse(/\/samples\/violao\/[A-Za-z0-9]+\.mp3$/);
    await page.getByRole('button', { name: 'Subindo' }).click();
    expect((await sample).status()).toBe(200);
    // dá tempo de as duas notas tocarem
    await page.waitForTimeout(1500);
    await expect(page.getByRole('status').filter({ hasText: FAILED })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('trocar a tônica para Mi grava ?tonica=mi e recarregar mantém a escolha', async ({ page }) => {
    await page.goto(QUINTA);
    await waitForExplorer(page);
    const tonic = page.getByRole('group', { name: 'Tônica' });
    await tonic.getByRole('button', { name: 'Mi', exact: true }).click();
    await expect(page).toHaveURL(/\?tonica=mi$/);
    await expect(page.getByRole('heading', { name: 'Mi → Si: 7 semitons' })).toBeVisible();

    await page.reload();
    await waitForExplorer(page);
    await expect(page).toHaveURL(/\?tonica=mi$/);
    await expect(tonic.getByRole('button', { name: 'Mi', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'Mi → Si: 7 semitons' })).toBeVisible();
  });

  test('na página do intervalo, ?intervalo= sai da URL', async ({ page }) => {
    await page.goto(`${QUINTA}?intervalo=terca-menor`);
    await waitForExplorer(page);
    await expect(page).toHaveURL(new RegExp(`${BASE}${QUINTA}$`));
    await expect(page.getByRole('heading', { name: 'Lá → Mi: 7 semitons' })).toBeVisible();
  });

  test('anterior e próximo levam aos intervalos vizinhos', async ({ page }) => {
    await page.goto(QUINTA);
    const pager = page.getByRole('navigation', { name: 'Outros intervalos' });
    await expect(pager.getByRole('link', { name: /Trítono/ })).toHaveAttribute('href', `${BASE}intervalos/tritono/`);
    await pager.getByRole('link', { name: /Sexta menor/ }).click();
    await expect(page).toHaveURL(new RegExp(`${BASE}intervalos/sexta-menor/$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sexta menor (6m)');
  });

  test('o item "Ferramentas" da navegação principal fica marcado', async ({ page }) => {
    for (const route of ['intervalos/', QUINTA]) {
      await page.goto(route);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
        /Ferramentas/,
      );
    }
  });

  test('todos os links internos usam o base path', async ({ page }) => {
    for (const route of ['intervalos/', QUINTA, 'intervalos/quarta-justa/']) {
      await page.goto(route);
      await waitForExplorer(page);
      const hrefs = await page
        .locator('a[href]')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
      const internal = hrefs.filter((h) => !/^https?:\/\//.test(h) && !h.startsWith('#'));
      expect(internal.length).toBeGreaterThan(0);
      for (const h of internal) expect(h, `"${h}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
    }
    // quarta justa: a referência com página no site aponta para /musicas/<id>/
    await page.goto('intervalos/quarta-justa/');
    await expect(
      page.getByRole('region', { name: 'Músicas de referência' }).getByRole('link', { name: 'Ver Smells Like Teen Spirit no site' }),
    ).toHaveAttribute('href', `${BASE}musicas/nirvana--smells-like-teen-spirit/`);
  });
});

test.describe('índice /intervalos/', () => {
  test('12 linhas na tabela, todas com link que responde 200', async ({ page, request }) => {
    await page.goto('intervalos/');
    const rows = page.locator('[data-interval-table] tbody tr');
    await expect(rows).toHaveCount(12);
    const hrefs = await page
      .locator('[data-interval-table] tbody a[href]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(new Set(hrefs).size).toBe(12);
    for (const h of hrefs) {
      expect(h).toMatch(new RegExp(`^${BASE}intervalos/[a-z-]+/$`));
      expect((await request.get(h)).status(), h).toBe(200);
    }
    await expect(page.getByRole('link', { name: 'Quinta justa' })).toHaveAttribute('href', `${BASE}${QUINTA}`);
  });

  test('o seletor do índice grava ?intervalo= e mostra os dois diagramas', async ({ page }) => {
    await page.goto('intervalos/');
    await waitForExplorer(page);
    await expect(boards(page)).toHaveCount(2);
    await page.getByRole('group', { name: 'Intervalo' }).getByRole('button', { name: /^3M\b/ }).click();
    await expect(page).toHaveURL(/\?intervalo=terca-maior$/);
    await expect(page.getByRole('heading', { name: 'Lá → Dó♯: 4 semitons' })).toBeVisible();
  });
});

test.describe('intervalos a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of ['intervalos/', QUINTA, 'intervalos/tritono/']) {
    test(`/${route}: sem rolagem horizontal`, async ({ page }) => {
      await page.goto(route);
      await waitForExplorer(page);
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => ({
        vw: document.documentElement.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
      }));
      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
    });
  }
});
