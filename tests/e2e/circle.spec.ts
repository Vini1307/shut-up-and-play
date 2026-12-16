import { expect, test, type Page } from '@playwright/test';

const CIRCLE = 'ciclo-das-quintas/';

/** Abre o ciclo e espera a ilha hidratar (o Astro tira o `ssr`): clique antes disso se perde. */
async function openHydrated(page: Page, search = '') {
  await page.goto(CIRCLE + search);
  await expect(page.locator('astro-island[component-export="CircleTool"]')).not.toHaveAttribute('ssr', /.*/);
}

const circle = (page: Page) => page.getByRole('radiogroup', { name: 'Ciclo das quintas' });
const sector = (page: Page, name: RegExp) => circle(page).getByRole('radio', { name });
const panelKey = (page: Page) => page.getByTestId('tom');

/** O ângulo desenhado agora, em graus de 0 a 359. Durante um giro, é o do meio do caminho. */
const drawnAngle = (page: Page) =>
  page.getByTestId('giro').evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return (Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI) + 360) % 360;
  });

test.describe('ciclo das quintas sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('o ciclo em Dó maior aparece, com o aviso', async ({ page }) => {
    await page.goto(CIRCLE);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ciclo das quintas');
    await expect(circle(page)).toBeVisible();
    await expect(circle(page).getByRole('radio')).toHaveCount(24);
    await expect(sector(page, /^Dó maior, /)).toHaveAttribute('aria-checked', 'true');
    await expect(panelKey(page)).toHaveText('Dó maior (C)');
    // getByText ignora o que está dentro de <noscript>
    const warning = page.locator('section.tool noscript p');
    await expect(warning).toBeVisible();
    await expect(warning).toContainText('precisa de JavaScript para trocar de tom');
  });
});

test.describe('ciclo das quintas', () => {
  test('clicar em Lá maior muda o painel e a URL, e recarregar mantém', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await openHydrated(page);
    await sector(page, /^Lá maior, /).click();
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(page).toHaveURL(/\/ciclo-das-quintas\/\?tom=la$/);
      await expect(panelKey(page)).toHaveText('Lá maior (A)');
      await expect(page.getByText('3 sustenidos: Fá♯, Dó♯ e Sol♯')).toBeVisible();
      await expect(sector(page, /^Lá maior, /)).toHaveAttribute('aria-checked', 'true');
      await expect.poll(() => drawnAngle(page)).toBe(270);
    }
    expect(errors).toEqual([]);
  });

  test('tom inválido na URL: abre em Dó maior e limpa a URL', async ({ page }) => {
    await openHydrated(page, '?tom=xx');
    await expect(page).toHaveURL(/\/ciclo-das-quintas\/$/);
    await expect(panelKey(page)).toHaveText('Dó maior (C)');
  });

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`movimento ${reducedMotion}: ${reducedMotion === 'reduce' ? 'o ângulo muda de uma vez' : 'o ciclo gira'}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openHydrated(page);
      await sector(page, /^Ré maior, /).click();
      await expect(panelKey(page)).toHaveText('Ré maior (D)');
      const ms = await page
        .getByTestId('giro')
        .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000);
      if (reducedMotion === 'reduce') {
        expect(ms).toBeLessThan(1);
        expect(await drawnAngle(page)).toBe(300);
      } else {
        expect(ms).toBeGreaterThan(100);
        await expect.poll(() => drawnAngle(page)).toBe(300);
      }
    });
  }

  test('teclado: uma parada de Tab, as setas andam e o foco fica visível', async ({ page }) => {
    await openHydrated(page);
    await page.locator('.tool-switch a').last().focus();
    await page.keyboard.press('Tab');
    await expect(sector(page, /^Dó maior, /)).toBeFocused();

    for (const [key, name, tom] of [
      ['ArrowRight', /^Sol maior, /, 'Sol maior (G)'],
      ['ArrowDown', /^Mi menor, /, 'Mi menor (Em)'],
      ['ArrowLeft', /^Lá menor, /, 'Lá menor (Am)'],
    ] as const) {
      await page.keyboard.press(key);
      await expect(sector(page, name)).toBeFocused();
      await expect(panelKey(page)).toHaveText(tom);
      // o segundo contorno do setor é o do foco
      const stroke = (el: Element) => getComputedStyle(el.querySelectorAll('path')[1]!).stroke;
      expect(await sector(page, name).evaluate(stroke)).not.toBe('none');
      expect(await sector(page, /^Ré maior, /).evaluate(stroke)).toBe('none');
    }

    await page.keyboard.press('Tab');
    expect(await circle(page).evaluate((el) => el.contains(document.activeElement))).toBe(false);
  });

  test('I – IV – V – I abre o montador no mesmo tom', async ({ page }) => {
    await openHydrated(page, '?tom=la');
    await page.getByRole('link', { name: 'I – IV – V – I', exact: true }).click();
    await expect(page).toHaveURL(/\/campo-harmonico\/\?tom=la&modo=maior&p=I-IV-V-I&bpm=80$/);
    await expect(panelKey(page)).toHaveText('Lá maior (A)');
    const bars = page.getByRole('list', { name: 'Compassos' }).getByRole('button');
    await expect(bars).toHaveCount(4);
    for (const [i, chord] of ['A', 'D', 'E', 'A'].entries()) await expect(bars.nth(i)).toContainText(chord);
  });

  test('links do painel e de "Veja também" respondem 200', async ({ page, request }) => {
    await openHydrated(page, '?tom=sol-bemol');
    const hrefs = await page
      .locator('.tool a[href], .see-also a[href]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThanOrEqual(8);
    for (const h of new Set(hrefs)) expect((await request.get(h)).status(), h).toBe(200);
  });
});

test.describe('ciclo das quintas a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  // Dó maior, os dois tons de rótulos mais longos e um menor
  for (const search of ['', '?tom=do-sustenido', '?tom=sol-bemol', '?tom=re-sustenido&modo=menor']) {
    test(`${search || 'padrão'}: cabe na tela, rótulos sem sobrepor e alvos de 44 px`, async ({ page }) => {
      await openHydrated(page, search);
      if (search) await expect(page).toHaveURL((u) => u.search === search);
      await page.evaluate(() => document.fonts.ready);

      const m = await circle(page).evaluate((svg) => {
        const scale = svg.getBoundingClientRect().width / (svg as SVGSVGElement).viewBox.baseVal.width;
        // a caixa do <text> tem a altura da linha; a tinta de uma maiúscula ocupa uns 0,75 em, no centro
        const labels = [...svg.querySelectorAll('text')].map((t) => {
          const b = t.getBoundingClientRect();
          const size = parseFloat(getComputedStyle(t).fontSize) * scale;
          const middle = (b.top + b.bottom) / 2;
          return {
            text: t.textContent,
            size,
            left: b.left,
            right: b.right,
            top: middle - size * 0.375,
            bottom: middle + size * 0.375,
          };
        });
        // medida no próprio setor, sem o giro: a caixa de um setor inclinado sai maior do que ele é
        const targets = [...svg.querySelectorAll('[data-ring="maior"]')].map((g) => {
          const b = g.querySelector('path')!.getBBox();
          return { name: g.getAttribute('aria-label'), width: b.width * scale, height: b.height * scale };
        });
        return {
          labels,
          targets,
          vw: document.documentElement.clientWidth,
          pageWidth: document.documentElement.scrollWidth,
        };
      });

      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);

      const overlaps = m.labels.flatMap((a, i) =>
        m.labels
          .slice(i + 1)
          .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          .map((b) => `${a.text} × ${b.text}`),
      );
      expect(m.labels.length).toBeGreaterThanOrEqual(31);
      expect(overlaps).toEqual([]);
      expect(Math.min(...m.labels.map((l) => l.size))).toBeGreaterThanOrEqual(12);

      expect(m.targets).toHaveLength(12);
      const buttons = await page
        .locator('astro-island[component-export="CircleTool"] button:visible')
        .evaluateAll((els) =>
          els.map((e) => {
            const b = e.getBoundingClientRect();
            return { name: e.textContent, width: b.width, height: b.height };
          }),
        );
      expect(buttons.length).toBeGreaterThan(0);
      for (const t of [...m.targets, ...buttons]) {
        expect(t.width, `largura de ${t.name}`).toBeGreaterThanOrEqual(44);
        expect(t.height, `altura de ${t.name}`).toBeGreaterThanOrEqual(44);
      }
    });
  }
});
