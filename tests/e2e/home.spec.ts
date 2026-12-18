import { expect, test, type Page } from './muted';

// o acorde do dia roda por dia (DAY_CHORDS); 13/12/2026 cai em Em, que estes testes esperam
const EM_DAY = new Date('2026-12-13T12:00:00');
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(EM_DAY);
});

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Visita seguinte: já existe uma chave `sup:*`, então a home mostra o acorde do dia. */
async function returningVisitor(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('sup:theme') === null) localStorage.setItem('sup:theme', 'sg-cherry');
  });
}

/** Posição horizontal do marcador da corda grave, de 0 (esquerda) a 1 (direita) do diagrama. */
async function lowStringX(page: Page): Promise<number> {
  const board = page.getByRole('img', { name: /^Diagrama de Em/ });
  const marker = board.locator('[data-string="0"]');
  const b = await board.boundingBox();
  const m = await marker.boundingBox();
  if (!b || !m) throw new Error('diagrama sem caixa');
  return (m.x + m.width / 2 - b.x) / b.width;
}

const dayRiff = (page: Page) => page.getByRole('region', { name: 'Riff do dia' });

test('primeira visita mostra "Comece aqui"', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  const start = page.getByRole('link', { name: 'Comece aqui' });
  await expect(start).toBeVisible();
  await expect(start).toHaveAttribute('href', '/shut-up-and-play/trilha/0/');
  await expect(
    page.getByRole('link', { name: 'Já toco, quero ir direto para as ferramentas' }),
  ).toHaveAttribute('href', '/shut-up-and-play/acordes/');
  // todo mundo já pode tocar um acorde na home, inclusive na primeira visita
  const board = page.getByRole('img', { name: /^Diagrama de Em/ });
  await expect(board).toBeVisible();
  // Sem o CSS do braço, o SVG continua visível, mas os trastes ficam sem traço.
  await expect(board.locator('line').first()).not.toHaveCSS('stroke', 'none');
  await expect(page.getByRole('button', { name: '▼ Tocar para baixo' })).toBeVisible();
  // riff e música são do painel de quem volta
  await expect(page.getByText(/Riff do dia|Para tocar depois|Música do dia/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('tema salvo já está no <html> no DOMContentLoaded (sem piscar)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sup:theme', 'seafoam');
    document.addEventListener('DOMContentLoaded', () => {
      (window as unknown as { __themeAtDCL: string | null }).__themeAtDCL =
        document.documentElement.getAttribute('data-theme');
    });
  });
  await page.goto('./');
  const atDCL = await page.evaluate(
    () => (window as unknown as { __themeAtDCL: string | null }).__themeAtDCL,
  );
  expect(atDCL).toBe('seafoam');
});

test('canhoto inverte a posição da corda grave e persiste após recarregar', async ({ page }) => {
  const errors = collectErrors(page);
  await returningVisitor(page);
  await page.goto('./');
  await expect(page.getByRole('img', { name: /^Diagrama de Em/ })).toBeVisible();
  expect(await lowStringX(page)).toBeLessThan(0.5);

  const lefty = page.getByRole('switch', { name: /Canhoto/ });
  await lefty.click();
  await expect(lefty).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-lefty', 'true');
  await expect.poll(() => lowStringX(page)).toBeGreaterThan(0.5);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-lefty', 'true');
  await expect(page.getByRole('switch', { name: /Canhoto/ })).toBeChecked();
  await expect(page.getByRole('img', { name: /^Diagrama de Em/ })).toBeVisible();
  expect(await lowStringX(page)).toBeGreaterThan(0.5);
  expect(errors).toEqual([]);
});

test('localStorage que lança exceção: padrões e nenhum erro no console', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('bloqueado', 'SecurityError');
    };
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sg-cherry');
  await expect(page.getByRole('link', { name: 'Comece aqui' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('trocar o tema atualiza o <html> e persiste', async ({ page }) => {
  await page.goto('./');
  const butterscotch = page.getByRole('radio', { name: /Butterscotch/ });
  await butterscotch.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'butterscotch');
  await expect(butterscotch).toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'butterscotch');
});

test('ajustes abrem com as quatro opções', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ajustes' }).click();
  const sheet = page.getByRole('dialog', { name: 'Ajustes' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('radio')).toHaveCount(6 + 3 + 3);
  await expect(sheet.getByText('espelha os diagramas; notas e nomes não mudam')).toBeVisible();

  await sheet.getByRole('radio', { name: 'Maior', exact: true }).check();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--font-scale')))
    .toBe('1.125');
  await sheet.getByRole('radio', { name: 'Ligado', exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');

  await sheet.getByRole('button', { name: 'Fechar' }).click();
  await expect(sheet).toBeHidden();
});

test('no iPhone, os botões de tocar têm pelo menos 44×44 px', async ({ page }, info) => {
  test.skip(info.project.name !== 'iPhone 15', 'só no iPhone');
  await returningVisitor(page);
  await page.goto('./');
  const buttons = page.getByRole('button', { name: /^[▼▲] Tocar/ });
  await expect(buttons).toHaveCount(2);
  for (const b of await buttons.all()) {
    const box = await b.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
});

test('desktop usa a largura da tela e não há faixa vazia', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'só no desktop');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  const box = await page.locator('main').boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(1200);
  await expect(page.locator('.finish-band')).toHaveCount(0);
});

test.describe('painel de quem volta não rola para o lado', () => {
  for (const width of [320, 700, 800, 960, 1024, 1280, 1320, 1360, 1440]) {
    test(`${width} px`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'larguras explícitas: só no desktop');
      await page.addInitScript(() => {
        localStorage.setItem(
          'sup:progress:v1',
          JSON.stringify({
            criteria: {},
            quizzes: {},
            lastVisited: { path: '/trilha/1/', title: 'Nível 1: Primeiros acordes', at: '2026-12-12T10:00:00Z' },
          }),
        );
      });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('./');
      await expect(page.getByRole('region', { name: 'Continuar de onde parei' })).toBeVisible();
      await expect(page.getByRole('img', { name: /^Diagrama de Em/ })).toBeVisible();
      await expect(dayRiff(page).getByRole('region', { name: /^Tab: Riff em/ })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => ({
        vw: document.documentElement.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
      }));
      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
      // nada do ChordCard passa da borda dele (o cartão do acorde pode ficar estreito sem rolar a página)
      const spill = await page.evaluate(() => {
        const card = document.querySelector('section[aria-labelledby="dia-titulo"] > h2 + *')!;
        const right = card.getBoundingClientRect().right;
        return Math.max(0, ...[...card.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right - right));
      });
      expect(spill).toBeLessThanOrEqual(0.5);
    });
  }
});

test.describe('com a letra maior dos Ajustes, o painel não rola para o lado', () => {
  for (const fontScale of [1.125, 1.25]) {
    test(`letra ${fontScale}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'larguras explícitas: só no desktop');
      await page.addInitScript((f) => localStorage.setItem('sup:settings:v1', JSON.stringify({ fontScale: f })), fontScale);
      await page.goto('./');
      await expect(dayRiff(page)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (const width of [1024, 1280, 1360, 1400, 1440, 1600, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const over = await page.evaluate(() => {
          const section = document.querySelector('section[aria-labelledby="dia-titulo"]')!;
          const right = section.getBoundingClientRect().right;
          const spill = Math.max(...[...section.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right - right));
          return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, spill: Math.max(0, Math.round(spill)) };
        });
        expect({ width, ...over }).toEqual({ width, page: 0, spill: 0 });
      }
    });
  }
});

test('painel em colunas só com a tela larga', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'larguras explícitas: só no desktop');
  await returningVisitor(page);
  await page.goto('./');
  const sameRow = async () => {
    const a = (await page.getByRole('region', { name: 'Continuar de onde parei' }).boundingBox())!;
    const b = (await page.getByRole('region', { name: 'Acorde do dia' }).boundingBox())!;
    return Math.abs(a.y - b.y) < 1;
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await sameRow()).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(await sameRow()).toBe(false);
});

test('♯ e ♭ ficam na altura das letras, e não abaixo da linha', async ({ page }) => {
  await page.goto('./');
  const low = await page.evaluate(async () => {
    const root = getComputedStyle(document.documentElement);
    const ctx = document.createElement('canvas').getContext('2d')!;
    const out: Record<string, number> = {};
    for (const font of ['--font-display', '--font-sans', '--font-mono']) {
      ctx.font = `400 100px ${root.getPropertyValue(font)}`;
      await document.fonts.load(ctx.font, 'A♯♭');
      for (const c of '♯♭') out[`${font} ${c}`] = Math.round(ctx.measureText(c).actualBoundingBoxDescent);
    }
    return out;
  });
  for (const [name, descent] of Object.entries(low)) expect(descent, name).toBeLessThanOrEqual(5);
});

test('visitar uma música faz a home mostrar "Continuar de onde parei" com ela', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('musicas/ac-dc--back-in-black/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Back In Black');
  // a trilha de visita grava em localStorage depois da hidratação
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('sup:progress:v1')))
    .toContain('lastVisited');
  await page.goto('./');
  const card = page.getByRole('region', { name: 'Continuar de onde parei' });
  await expect(card).toBeVisible();
  const link = card.getByRole('link', { name: /Back In Black/ });
  await expect(link).toHaveAttribute('href', '/shut-up-and-play/musicas/ac-dc--back-in-black/');
  await link.click();
  await expect(page).toHaveURL(/\/musicas\/ac-dc--back-in-black\/$/);
  expect(errors).toEqual([]);
});

test('com o nível 0 cumprido, o cartão da trilha mostra o nível 1 com "0 de 4"', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'sup:progress:v1',
      JSON.stringify({
        criteria: {
          'n0-acordes-ritmo': ['2026-12-10', '2026-12-11'],
          'n0-riffs-solo': ['2026-12-10', '2026-12-11'],
        },
        quizzes: { 'n0-teoria': [1, 1], 'n0-ouvido': [1, 1] },
      }),
    );
  });
  await page.goto('./');
  const card = page.getByRole('region', { name: 'Próximo passo da trilha' });
  await expect(card).toBeVisible();
  await expect(card.getByText(/Nível 1/)).toBeVisible();
  await expect(card.getByText('0 de 4')).toBeVisible();
  await expect(card.getByRole('link', { name: 'Abrir o nível 1' })).toHaveAttribute(
    'href',
    '/shut-up-and-play/trilha/1/',
  );
  expect(errors).toEqual([]);
});

test('rodapé da home: há espaço antes de "Créditos e licenças"', async ({ page }) => {
  await page.goto('./');
  expect(await page.locator('.credits').textContent()).toContain('(CC BY-SA 4.0). Créditos e licenças');
});

test('riff do dia: o link abre o mesmo riff no gerador, mesmo com outra afinação salva', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => localStorage.setItem('sup:settings:v1', JSON.stringify({ tuning: 'drop-c' })));
  await page.goto('./');
  const card = dayRiff(page);
  await expect(card.getByText('Este riff usa a afinação Padrão. A dos seus Ajustes é Drop C.')).toBeVisible();
  const title = await card.getByRole('heading', { level: 3 }).innerText();
  const grid = (p: Page) => p.getByRole('region', { name: `Tab: ${title}` }).locator('> div').first();
  const riff = await grid(page).innerText();
  const link = card.getByRole('link', { name: 'Abrir no gerador' });
  const box = (await link.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL(/\/shut-up-and-play\/gerador-de-riff\/\?tom=.*&afinacao=padrao&/);
  await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
  expect(await grid(page).innerText()).toBe(riff);
  expect(errors).toEqual([]);
});

test('som: tocar o acorde para o riff, e o riff volta a tocar depois', async ({ page }) => {
  const errors = collectErrors(page);
  await returningVisitor(page);
  await page.goto('./');
  const lit = page.locator('[data-col][data-active="true"]');
  const repeat = dayRiff(page).getByRole('button', { name: /^Repetir:/ });
  const stop = dayRiff(page).getByRole('button', { name: /^Parar:/ });
  await repeat.click();
  await expect(lit).toHaveCount(1);
  await page.getByRole('button', { name: 'Próxima digitação' }).click();
  await expect(stop).toBeVisible();
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await expect(repeat).toBeVisible();
  await expect(lit).toHaveCount(0);
  // mais que uma coluna: nada volta a acender
  await page.waitForTimeout(700);
  await expect(lit).toHaveCount(0);
  await repeat.click();
  await expect(lit).toHaveCount(1);
  await stop.click();
  await expect(page.getByText(/Não foi possível carregar o áudio/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('som: acorde e logo o riff, com o áudio ainda carregando, toca só o riff', async ({ page }) => {
  const errors = collectErrors(page);
  await returningVisitor(page);
  let deliver!: () => void;
  const held = new Promise<void>((r) => (deliver = r));
  await page.route('**/samples/**', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('./');
  // toda corda do diagrama que vibrar, por menos que dure
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).waitFor();
  await page.evaluate(() => {
    const w = window as unknown as { __vibrated: number };
    w.__vibrated = 0;
    new MutationObserver(() => (w.__vibrated += document.querySelectorAll('[class*="vibrating"]').length)).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  });
  const vibrated = () => page.evaluate(() => (window as unknown as { __vibrated: number }).__vibrated);
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await dayRiff(page).getByRole('button', { name: /^Repetir:/ }).click();
  deliver();
  await expect(page.locator('[data-col][data-active="true"]')).toHaveCount(1);
  expect(await vibrated()).toBe(0);
  // a medida enxerga o acorde quando ele toca
  await page.getByRole('button', { name: '▼ Tocar para baixo' }).click();
  await expect.poll(vibrated).toBeGreaterThan(0);
  await expect(page.getByText(/Não foi possível carregar o áudio/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('música do dia: no tom do acorde', async ({ page }) => {
  await returningVisitor(page);
  await page.goto('./');
  const day = page.getByRole('region', { name: 'Acorde do dia' });
  await expect(day.getByRole('heading', { name: 'Para tocar depois' })).toBeVisible();
  await expect(day.getByText('No tom de Mi menor, o acorde de hoje.')).toBeVisible();
  // 16/12/2026: Lá maior, com Highway to Hell (a única música verificada no tom)
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00'));
  await page.reload();
  await expect(page.getByRole('img', { name: /^Diagrama de A(?!m)/ })).toBeVisible();
  await expect(day.getByRole('heading', { name: 'Para tocar depois' })).toBeVisible();
  await expect(day.getByText('No tom de Lá, a nota principal do acorde de hoje.')).toBeVisible();
  await expect(day.getByRole('link', { name: /Highway to Hell/ })).toHaveAttribute('href', '/shut-up-and-play/musicas/ac-dc--highway-to-hell/');
});

test('primeira visita a 390×844: "Comece aqui" aparece sem rolar, acima da barra de baixo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  const start = page.getByRole('link', { name: 'Comece aqui' });
  await expect(start).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // o que está na tela no pé do botão é ele mesmo, e não a barra
  const onTop = await start.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
  });
  expect(onTop).toBe(true);
});

test.describe('primeira visita em tela pequena: "Comece aqui" sem rolar', () => {
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 667],
    [1280, 800],
  ] as const) {
    test(`${width}×${height}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'tamanhos explícitos: só no desktop');
      await page.setViewportSize({ width, height });
      await page.goto('./');
      const start = page.getByRole('link', { name: 'Comece aqui' });
      await expect(start).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const onTop = await start.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
      });
      expect(onTop).toBe(true);
    });
  }
});

test('quem volta não vê "Comece aqui" no topo', async ({ page }) => {
  await returningVisitor(page);
  await page.goto('./');
  await expect(page.getByRole('region', { name: 'Continuar de onde parei' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Comece aqui' })).toHaveCount(0);
});
