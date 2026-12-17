import { test as base, type BrowserContext } from '@playwright/test';

export * from '@playwright/test';

/**
 * Cala a saída de todas as páginas do contexto, sem mexer em mais nada: o que iria para a saída do
 * aparelho passa antes por um ganho zero. O relógio, o agendamento e os estados do áudio são os de
 * verdade. O Chrome também abre com `--mute-audio`; o WebKit não tem essa opção.
 */
export async function muteAudio(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const outs = new WeakMap<AudioNode, GainNode>();
    const { connect, disconnect } = AudioNode.prototype as unknown as Record<string, (this: AudioNode, ...a: unknown[]) => unknown>;
    const silent = (out: AudioDestinationNode): GainNode => {
      let gain = outs.get(out);
      if (!gain) {
        gain = out.context.createGain();
        gain.gain.value = 0;
        connect!.call(gain, out);
        outs.set(out, gain);
      }
      return gain;
    };
    const isOutput = (n: unknown): n is AudioDestinationNode =>
      n instanceof AudioDestinationNode && !(n.context instanceof OfflineAudioContext);
    Object.assign(AudioNode.prototype, {
      connect(this: AudioNode, to: unknown, ...rest: unknown[]) {
        if (!isOutput(to)) return connect!.call(this, to, ...rest);
        connect!.call(this, silent(to), ...rest);
        return to;
      },
      disconnect(this: AudioNode, ...args: unknown[]) {
        return disconnect!.apply(this, isOutput(args[0]) ? [silent(args[0]), ...args.slice(1)] : args);
      },
    });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.muted = true;
      return play.call(this);
    };
  });
}

/** O `test` de todo arquivo de e2e: o do Playwright, com o som calado. */
export const test = base.extend({
  context: async ({ context }, use) => {
    await muteAudio(context);
    await use(context);
  },
});
