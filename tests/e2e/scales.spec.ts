import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const LA_PENTA = 'escalas/la/pentatonica-menor/';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** A ilha é client:load (vem renderizada do servidor): espera o Astro tirar o `ssr` ao hidratar. */
async function waitForExplorer(page: Page) {
  await expect(page.locator('astro-island[component-export="ScaleExplorer"]:not([ssr])')).toBeAttached();
}

/** O braço da ilha (o SVG do Fretboard). */
const board = (page: Page) => page.getByRole('img', { name: /braço inteiro|desenho \d/ });

test.describe('página de escala sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('antes da hidratação o braço já vem na orientação da largura (sem pular)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LA_PENTA);
    await expect(board(page)).toHaveAttribute('data-orientation', 'horizontal');
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(board(page)).toHaveAttribute('data-orientation', 'vertical');
  });

  test('blues: a seção conta de onde vem e aponta para a pentatônica menor', async ({ page }) => {
    await page.goto('escalas/la/blues/');
    const section = page.getByRole('region', { name: 'De onde vem' });
    await expect(section.getByRole('link', { name: 'Lá pentatônica menor' })).toHaveAttribute(
      'href',
      `${BASE}escalas/la/pentatonica-menor/`,
    );
    await expect(page.getByRole('heading', { name: 'Mesmas notas, outra tônica' })).toHaveCount(0);
  });

  test('Lá pentatônica menor: título, notas e graus em texto estático', async ({ page }) => {
    await page.goto(LA_PENTA);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lá pentatônica menor');
    await expect(page.getByTestId('notas')).toHaveText('A C D E G');
    await expect(page.getByTestId('graus')).toHaveText('1 ♭3 4 5 ♭7');
    // relativa e acordes também ficam legíveis sem JS
    await expect(page.getByRole('link', { name: 'Dó pentatônica maior' }).first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Acordes da escala' }).getByRole('link', { name: 'Am', exact: true })).toBeVisible();
  });
});

test.describe('página de escala', () => {
  test('mostra o h1, as notas e o braço depois da hidratação, sem erros', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(LA_PENTA);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lá pentatônica menor');
    await expect(page.getByText('Escala', { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId('notas')).toHaveText('A C D E G');
    await waitForExplorer(page);
    await expect(board(page)).toBeVisible();
    await expect(board(page)).toHaveAccessibleName(/braço inteiro/);
    expect(errors).toEqual([]);
  });

  test('"Desenho 2" grava ?desenho=2 e recarregar mantém a vista', async ({ page }) => {
    await page.goto(LA_PENTA);
    await waitForExplorer(page);
    await page.getByRole('button', { name: 'Desenho 2' }).click();
    await expect(page).toHaveURL(/\?desenho=2$/);
    await expect(board(page)).toHaveAccessibleName(/desenho 2/);

    await page.reload();
    await waitForExplorer(page);
    await expect(page).toHaveURL(/\?desenho=2$/);
    await expect(page.getByRole('button', { name: 'Desenho 2' })).toHaveAttribute('aria-pressed', 'true');
    await expect(board(page)).toHaveAccessibleName(/desenho 2/);
  });

  test('o link da relativa abre Dó pentatônica maior', async ({ page }) => {
    await page.goto(LA_PENTA);
    const rel = page.getByRole('region', { name: 'Mesmas notas, outra tônica' }).getByRole('link', {
      name: 'Dó pentatônica maior',
    });
    await expect(rel).toHaveAttribute('href', `${BASE}escalas/do/pentatonica-maior/`);
    await rel.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}escalas/do/pentatonica-maior/$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dó pentatônica maior');
  });

  test('um chip de acorde abre o popover', async ({ page }, info) => {
    const chords = page.getByRole('region', { name: 'Acordes da escala' });
    await page.goto(LA_PENTA);
    await expect(chords.locator('[popover]').first()).toBeAttached();
    const chip = chords.getByRole('link', { name: 'Am', exact: true });
    if (info.project.name === 'chromium') await chip.hover();
    else await chip.tap();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip.getByRole('img', { name: /^Diagrama de Am\b/ })).toBeVisible();
  });

  test('o item "Ferramentas" da navegação principal fica marcado', async ({ page }) => {
    for (const route of ['escalas/', LA_PENTA]) {
      await page.goto(route);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
        /Ferramentas/,
      );
    }
  });
});

test.describe('escalas a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of ['escalas/', LA_PENTA]) {
    test(`/${route}: sem rolagem horizontal e o braço inteiro fica vertical`, async ({ page }) => {
      await page.goto(route);
      await waitForExplorer(page);
      await page.evaluate(() => document.fonts.ready);
      await expect(board(page)).toHaveAttribute('data-orientation', 'vertical');
      // braço vertical com casas 1–15: números e inlays para se localizar
      for (const f of ['3', '5', '7', '9', '12', '15']) {
        await expect(board(page).locator(`[data-fret-number="${f}"]`)).toBeVisible();
        await expect(board(page).locator(`[data-inlay="${f}"]`)).toBeAttached();
      }
      const m = await page.evaluate(() => ({
        vw: document.documentElement.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
      }));
      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
    });
  }

  for (const route of ['escalas/', 'escalas/mi/frigio-dominante/', 'escalas/do-sustenido/menor-harmonica/']) {
    test(`/${route}: com tudo aberto, cabe e os alvos têm 44 px`, async ({ page }) => {
      await page.goto(route);
      await waitForExplorer(page);
      const all = page.locator('main details');
      // um deles ("Mais escalas") já vem aberto nas páginas das escalas novas
      for (const d of await all.all()) {
        if (!(await d.evaluate((el: HTMLDetailsElement) => el.open))) await d.locator('summary').click();
      }
      const m = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        small: [...document.querySelectorAll('main details button, main summary, [data-scale-grid] a')]
          .map((el) => ({ text: el.textContent, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 44 || r.height < 44)
          .map(({ text }) => text),
      }));
      expect(m).toEqual({ overflow: 0, small: [] });
    });
  }
});

test.describe('índice /escalas/', () => {
  test('explicação, explorador aberto em Lá pentatônica menor e os 204 links', async ({ page }) => {
    await page.goto('escalas/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await waitForExplorer(page);
    await expect(board(page)).toHaveAccessibleName(/Lá pentatônica menor, braço inteiro/);
    const hrefs = await page
      .locator('[data-scale-grid] a[href]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(new Set(hrefs).size).toBe(204);
    for (const h of hrefs) expect(h).toMatch(new RegExp(`^${BASE}escalas/[a-z-]+/[a-z-]+/$`));
    await expect(page.getByRole('link', { name: 'Fá♯ menor natural' })).toHaveAttribute(
      'href',
      `${BASE}escalas/fa-sustenido/menor/`,
    );
  });

  test('a pentatônica menor abre a lista e os outros grupos vêm fechados', async ({ page }) => {
    await page.goto('escalas/');
    const grid = page.locator('[data-scale-grid]');
    await expect(grid.getByRole('heading', { level: 4 }).first()).toHaveText('Pentatônica menor');
    const link = grid.getByRole('link', { name: 'Mi frígio dominante' });
    await expect(link).toBeHidden();
    // o título de cada grupo fica fora do resumo, para ser achado por título
    await expect(grid.getByRole('heading', { level: 3 })).toHaveText([
      'Primeiras escalas',
      'Menor harmônica e frígio',
      'Modos gregos',
      'Escalas japonesas',
    ]);
    await grid.getByRole('region', { name: 'Menor harmônica e frígio' }).getByText('Ver as 3 escalas').click();
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mi frígio dominante');
  });
});

test.describe('modos, menor harmônica e japonesas', () => {
  test('Mi frígio dominante: fatos, ouvir e trocar para Lá menor harmônica com a mesma afinação', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('escalas/mi/frigio-dominante/?afinacao=drop-d&desenho=6');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mi frígio dominante');
    await expect(page.getByTestId('notas')).toHaveText('E F G♯ A B C D');
    await expect(page.getByTestId('caracteristica')).toHaveText('3 (G♯)');
    await expect(page.getByText('Comparando com a escala Mi frígio')).toBeVisible();
    await expect(page.getByTestId('comparacao')).toHaveText('o ♭3 vira 3 (G♯)');
    await waitForExplorer(page);
    await expect(board(page)).toHaveAccessibleName(/desenho 6, afinação Drop D/);

    await page.getByRole('button', { name: 'Ouvir a escala' }).click();
    await expect(board(page).locator('[data-active]')).toHaveCount(1, { timeout: 15_000 });

    await expect(page.getByText('Mais escalas (atual: Frígio dominante)')).toBeVisible();
    await page.getByRole('button', { name: 'Menor harmônica', exact: true }).click();
    await expect(page).toHaveURL(/escalas\/mi\/menor-harmonica\/\?afinacao=drop-d$/);
    await waitForExplorer(page);
    await page.getByRole('button', { name: 'Tônica A (Lá)' }).click();
    await expect(page).toHaveURL(/escalas\/la\/menor-harmonica\/\?afinacao=drop-d$/);
    await expect(page.getByTestId('notas')).toHaveText('A B C D E F G♯');
    await waitForExplorer(page);
    await expect(board(page)).toHaveAccessibleName(/Lá menor harmônica, braço inteiro, afinação Drop D/);
    expect(errors).toEqual([]);
  });

  test('link com ?desenho=6 numa escala de 5 notas cai no braço inteiro', async ({ page }) => {
    await page.goto('escalas/mi/hirajoshi/?desenho=6');
    await waitForExplorer(page);
    await expect(board(page)).toHaveAccessibleName(/Mi hirajoshi, braço inteiro/);
    await expect(page).toHaveURL(/hirajoshi\/$/);
  });
});

test.describe('modos e japonesas sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Lá♭ frígio é escrito como Sol♯ frígio e diz por quê', async ({ page }) => {
    await page.goto('escalas/la-bemol/frigio/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sol♯ frígio');
    await expect(page.getByTestId('mesmo-som')).toContainText('mesmo som de Lá♭ frígio');
    await expect(page.getByTestId('notas')).toHaveText('G♯ A B C♯ D♯ E F♯');
    await expect(
      page.getByRole('region', { name: 'Mesmas notas, outra tônica' }).getByRole('link', { name: 'Mi maior' }),
    ).toHaveAttribute('href', `${BASE}escalas/mi/maior/`);
  });

  test('Dó♯ maior é escrita como Ré♭ maior; a relativa fica em bemóis', async ({ page }) => {
    await page.goto('escalas/do-sustenido/maior/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ré♭ maior');
    await expect(page.getByTestId('mesmo-som')).toHaveText(
      'É o mesmo som de Dó♯ maior. Aqui ela é escrita a partir de Ré♭ para ter menos ♯ e ♭.',
    );
    await expect(page.getByTestId('notas')).toHaveText('D♭ E♭ F G♭ A♭ B♭ C');
    await expect(page.getByTestId('outros-nomes')).toHaveCount(0);
    await page.locator('a[data-relative]').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Si♭ menor natural');
  });

  test('onde a outra página usa outros nomes de nota, o texto avisa', async ({ page }) => {
    for (const [route, link, text] of [
      ['mi-bemol/menor', 'Fá♯ maior', 'As notas soam iguais, com outros nomes. Em Fá♯ maior, as notas são F♯ G♯ A♯ B C♯ D♯ E♯.'],
      ['do-sustenido/yo', 'Ré♭ maior', 'As notas em comum soam iguais, com outros nomes. Em Ré♭ maior, as notas são D♭ E♭ F G♭ A♭ B♭ C.'],
    ]) {
      await page.goto(`escalas/${route}/`);
      await expect(page.locator('a[data-relative]')).toHaveText(link!);
      await expect(page.getByTestId('outros-nomes')).toHaveText(text!);
    }
  });

  test('Lá♭ dórico compara com a menor na mesma tônica da página', async ({ page }) => {
    await page.goto('escalas/la-bemol/dorico/');
    await expect(page.getByText('Comparando com a escala Lá♭ menor natural')).toBeVisible();
    await expect(page.getByTestId('comparacao')).toHaveText('o ♭6 vira 6 (F)');
  });

  test('Mi hirajoshi: de onde vem e os acordes que cabem', async ({ page }) => {
    await page.goto('escalas/mi/hirajoshi/');
    await expect(page.getByTestId('caracteristica')).toHaveCount(0);
    await expect(page.getByTestId('comparacao')).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'De onde vem' }).getByRole('link', { name: 'Mi menor natural' }),
    ).toHaveAttribute('href', `${BASE}escalas/mi/menor/`);
    const chords = page.getByRole('region', { name: 'Acordes da escala' }).getByRole('link');
    await expect(chords).toHaveText(['Em', 'C', 'E5', 'B5', 'C5']);
  });
});

/**
 * O HTML vem do servidor com as preferências padrão. A hidratação tem de partir delas e só então
 * trocar para as salvas: senão o React acusa erro (#418) ou deixa o desenho antigo, sem avisar.
 */
test.describe('preferências salvas antes de abrir a página de escala', () => {
  const openWith = async (page: Page, settings: Record<string, unknown>, path = LA_PENTA) => {
    await page.addInitScript((s) => localStorage.setItem('sup:settings:v1', s), JSON.stringify(settings));
    const errors = collectErrors(page);
    await page.goto(path);
    await waitForExplorer(page);
    return errors;
  };

  for (const path of ['escalas/', LA_PENTA]) {
    test(`afinação de 7 cordas em /${path}: sem erro e com o braço certo`, async ({ page }) => {
      const errors = await openWith(page, { tuning: '7-cordas-padrao' }, path);
      await expect(board(page)).toHaveAccessibleName(/7 cordas/);
      await expect(page.getByLabel('Afinação', { exact: true })).toHaveValue('7-cordas-padrao');
      await expect(page).toHaveURL(/\?afinacao=7-cordas-padrao$/);
      expect(errors).toEqual([]);
    });
  }

  test('rótulos em notas: sem erro e com as notas nas bolinhas', async ({ page }) => {
    const errors = await openWith(page, { labelMode: 'notas' });
    await expect(page.getByRole('button', { name: 'Notas', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Dedos', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(board(page)).toContainText('G');
    expect(errors).toEqual([]);
  });

  test('canhoto: o braço já abre espelhado, igual ao de depois de trocar de vista', async ({ page }) => {
    const errors = await openWith(page, { leftHanded: true });
    await expect(board(page)).toHaveCount(1);
    /** Onde cada nota está desenhada: no canhoto, o lado muda. */
    const drawn = () =>
      board(page)
        .locator('g[data-string] text')
        .evaluateAll((els) => els.map((t) => `${t.getAttribute('x')},${t.getAttribute('y')} ${t.textContent}`));
    const opened = await drawn();
    expect(opened.length).toBeGreaterThan(20);
    await page.getByRole('button', { name: 'Desenho 2' }).click();
    await expect(board(page)).toHaveAccessibleName(/desenho 2/);
    await page.getByRole('button', { name: 'Braço inteiro' }).click();
    await expect(board(page)).toHaveAccessibleName(/braço inteiro/);
    expect(opened).toEqual(await drawn());
    expect(errors).toEqual([]);
  });
});
