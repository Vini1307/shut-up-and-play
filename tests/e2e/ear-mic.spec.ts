import { expect, test, type Page } from './muted';
import path from 'node:path';

const WAV = path.resolve(import.meta.dirname, '../fixtures/audio/a2-110hz.wav');

// launchOptions não pode ficar dentro de describe. Valem para o arquivo todo; só o Chrome as lê.
test.use({
  launchOptions: {
    args: [
      '--mute-audio',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${WAV}`,
    ],
  },
});

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'chromium', 'microfone falso só no Chrome');
});

async function start(page: Page, query = '') {
  await page.goto(`treinador-de-notas/${query}`);
  await expect(page.locator('astro-island[component-export="NoteTrainer"]')).not.toHaveAttribute('ssr', /.*/);
  await page.getByRole('button', { name: 'Ativar microfone e começar' }).click();
}

/**
 * Espera a nota `i` e diz se é Lá. Contador e nome saem do mesmo quadro: Lá é acertado sozinho e
 * some em cerca de 1 s, rápido demais para duas consultas separadas.
 */
async function isLa(page: Page, i: number): Promise<boolean> {
  const name = await page.waitForFunction((counter) => {
    const ps = [...document.querySelectorAll('section.tool p')].map((p) => p.textContent);
    if (!ps.includes(counter)) return null;
    return ps.includes('Lá') ? 'Lá' : 'outra';
  }, `Nota ${i} de 10`);
  return (await name.jsonValue()) === 'Lá';
}

test('"Pular" até Lá: acerta sozinho, avança e conta no placar', async ({ page }) => {
  await start(page);
  await expect(page.getByText('O som do microfone é analisado no seu aparelho e não sai dele.')).toHaveCount(0);
  let hits = 0;
  for (let i = 1; i <= 10; i++) {
    if (await isLa(page, i)) {
      hits++;
      await page.waitForFunction(() => document.querySelector('section.tool')!.textContent!.includes('Certo! ✓'));
      // sem clicar em nada: a próxima volta espera a nota seguinte
    } else {
      await page.getByRole('button', { name: 'Pular' }).click();
    }
  }
  expect(hits).toBeGreaterThanOrEqual(1);
  await expect(page.getByText(`Você acertou ${hits} de 10`)).toBeVisible();
  await expect(page.getByText('Com ajuda do braço: 0')).toBeVisible();
});

test('o CSS do braço aberto no treinador chega no build: não sai preto', async ({ page }) => {
  await start(page);
  // Lá avança sozinho e fecha o braço: sai dele antes de abrir
  if (await isLa(page, 1)) await isLa(page, 2);
  await page.getByRole('button', { name: 'Mostrar no braço' }).click();
  const board = page.getByRole('img', { name: /no braço até a casa 12/ });
  await expect(board).toBeVisible();
  const fill = await board
    .locator('rect')
    .first()
    .evaluate((r) => getComputedStyle(r).fill);
  expect(fill).not.toBe('rgb(0, 0, 0)');
});

test.describe('a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('a rodada com o braço aberto não tem rolagem horizontal', async ({ page }) => {
    await start(page, '?notas=todas');
    if (await isLa(page, 1)) await isLa(page, 2);
    await page.getByRole('button', { name: 'Mostrar no braço' }).click();
    await expect(page.getByRole('img', { name: /no braço até a casa 12/ })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => ({
      vw: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
  });
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 664 },
]) {
  for (const query of ['', '?tempo=6']) {
    const { width, height } = viewport;
    test.describe(`rodada inteira na tela a ${width}×${height}${query && ', com tempo'}`, () => {
      test.use({ viewport });

      test('ao começar, na nota seguinte e ao continuar', async ({ page }) => {
        // microfone mudo: com o 110 Hz do arquivo, Lá avançaria sozinho
        await page.addInitScript(() => {
          navigator.mediaDevices.getUserMedia = async () =>
            new AudioContext().createMediaStreamDestination().stream;
        });
        /** Espera o contador, a nota, o resultado e os botões inteiros entre o topo e a barra fixa. */
        const fits = async (counter: string) => {
          await expect(page.getByText(counter, { exact: true })).toBeVisible();
          await expect
            .poll(() =>
              page.evaluate((text) => {
                const tool = document.querySelector('section.tool')!;
                const p = [...tool.querySelectorAll('p')].find((x) => x.textContent === text)!;
                const stage = p.parentElement!.parentElement!;
                const skip = [...tool.querySelectorAll('button')].find((b) => b.textContent === 'Pular')!;
                const nav = document.querySelector('.main-nav')!;
                const fixed = getComputedStyle(nav).position === 'fixed';
                const bottom = fixed ? nav.getBoundingClientRect().top : innerHeight;
                const parts = [p, stage.children[1]!, stage.querySelector('[role="status"]')!, skip];
                return parts
                  .map((el) => el.getBoundingClientRect())
                  .filter((r) => r.top < 0 || r.bottom > bottom || r.height === 0)
                  .map((r) => [r.top, r.bottom, bottom]);
              }, counter),
            )
            .toEqual([]);
        };
        await start(page, query);
        await fits('Nota 1 de 10');
        // a rolagem suave terminou; daqui em diante, já na tela, nada se mexe
        await page.waitForTimeout(600);
        const y = await page.evaluate(() => scrollY);
        await page.getByRole('button', { name: 'Pular' }).click();
        await fits('Nota 2 de 10');
        await page.waitForTimeout(600);
        expect(await page.evaluate(() => scrollY)).toBe(y);

        // rolou a página: a nota seguinte a traz de volta
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await page
          .getByRole('button', { name: 'Pular' })
          .evaluate((b: HTMLButtonElement) => b.click());
        await fits('Nota 3 de 10');

        // a aba escondida desliga o microfone
        await page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
          Reflect.deleteProperty(document, 'visibilityState');
          scrollTo({ top: 0, behavior: 'instant' });
        });
        await page
          .getByRole('button', { name: 'Continuar' })
          .evaluate((b: HTMLButtonElement) => b.click());
        await fits('Nota 3 de 10');
      });
    });
  }
}
