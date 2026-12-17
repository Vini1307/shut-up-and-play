import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test as raw } from '@playwright/test';
import { expect, muteAudio, test } from './muted';

/** Cada ligação que chega à saída de verdade, vista por baixo do que cala o som. */
type Spy = { outs: AudioNode[]; leaks: number; peak: () => number };

raw('mudo: tudo que chega à saída passa pelo ganho zero, e o áudio roda como sempre', async ({ page, context }) => {
  // entra antes do `muteAudio`, então fica por baixo dele. O que não for ganho zero nem é ligado:
  // se o mudo quebrar, o teste falha em silêncio
  await context.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown;
    let meter: AnalyserNode | undefined;
    const spy: Spy = {
      outs: [],
      leaks: 0,
      peak: () => {
        if (!meter) return 0;
        const buf = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(buf);
        return Math.max(...buf.map(Math.abs));
      },
    };
    Object.assign(window, { spy });
    Object.assign(AudioNode.prototype, {
      connect(this: AudioNode, ...args: unknown[]) {
        const to = args[0];
        if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) {
          if (!(this instanceof GainNode) || this.gain.value !== 0) {
            spy.leaks++;
            return to;
          }
          spy.outs.push(this);
        } else if (to instanceof GainNode && to.gain.value === 0 && !meter) {
          // o que entra no ganho zero: prova que há som sendo tocado, e não só silêncio
          meter = to.context.createAnalyser();
          connect.call(this, meter);
        }
        return connect.apply(this, args);
      },
    });
  });
  await muteAudio(context);

  await page.goto('gerador-de-riff/?compassos=1&bpm=180');
  await page.getByRole('button', { name: /^Repetir:/ }).click();
  await expect(page.locator('[data-col][data-active="true"]')).toHaveCount(1);
  const read = () =>
    page.evaluate(() => {
      const { spy } = window as unknown as { spy: Spy };
      return {
        leaks: spy.leaks,
        gains: spy.outs.map((n) => (n as GainNode).gain.value),
        state: (spy.outs[0]?.context as AudioContext | undefined)?.state,
      };
    });
  expect(await read()).toEqual({ leaks: 0, gains: [0], state: 'running' });
  await expect.poll(() => page.evaluate(() => (window as unknown as { spy: Spy }).spy.peak())).toBeGreaterThan(0.01);
  expect(await read()).toEqual({ leaks: 0, gains: [0], state: 'running' });
});

test('o `test` dos outros arquivos já vem mudo, também em outra aba', async ({ page, context }) => {
  // só lê a função: nada toca aqui
  for (const p of [page, await context.newPage()]) {
    await p.goto('./');
    expect(await p.evaluate(() => String(AudioNode.prototype.connect))).not.toContain('[native code]');
  }
});

raw('todo arquivo de e2e usa o `test` mudo', () => {
  const dir = import.meta.dirname;
  const files = readdirSync(dir).filter((f) => f.endsWith('.spec.ts') && f !== 'muted.spec.ts');
  const read = (f: string) => readFileSync(path.join(dir, f), 'utf8');
  expect(files.length).toBeGreaterThan(20);
  expect(files.filter((f) => /from '@playwright\/test'|\.newContext\(|browser\.newPage\(|launchPersistentContext/.test(read(f)))).toEqual([]);
  // `launchOptions` de um arquivo substitui a da configuração inteira
  expect(files.filter((f) => read(f).includes('launchOptions: {') && !read(f).includes("'--mute-audio'"))).toEqual([]);
});
