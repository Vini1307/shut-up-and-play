// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { watchLoops } from '../../../src/lib/loopMotion';

type Cb = (entries: { target: Element; isIntersecting: boolean }[]) => void;

function setup(reduced: boolean) {
  document.documentElement.setAttribute('data-reduced-motion', String(reduced));
  const video = document.createElement('video');
  video.setAttribute('controls', '');
  video.play = vi.fn(() => Promise.resolve());
  video.pause = vi.fn();
  let cb: Cb = () => {};
  class FakeIO {
    constructor(c: Cb) {
      cb = c;
    }
    observe() {}
    disconnect() {}
  }
  const stop = watchLoops(document, [video], FakeIO as unknown as typeof IntersectionObserver);
  const see = (isIntersecting: boolean) => cb([{ target: video, isIntersecting }]);
  const flip = async (v: boolean) => {
    document.documentElement.setAttribute('data-reduced-motion', String(v));
    await Promise.resolve();
  };
  return { video, see, flip, stop };
}

describe('watchLoops', () => {
  it('visível e sem reduzir: toca, sem controles', () => {
    const { video, see } = setup(false);
    see(true);
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(video.controls).toBe(false);
    see(false);
    expect(video.pause).toHaveBeenCalled();
  });

  it('reduzir ligado: não toca e mostra controles', () => {
    const { video, see } = setup(true);
    expect(video.controls).toBe(true);
    see(true);
    expect(video.play).not.toHaveBeenCalled();
  });

  it('liga reduzir com o vídeo tocando: pausa e mostra controles', async () => {
    const { video, see, flip } = setup(false);
    see(true);
    await flip(true);
    expect(video.pause).toHaveBeenCalled();
    expect(video.controls).toBe(true);
  });

  it('desliga reduzir: tira controles e toca só o que está visível', async () => {
    const a = setup(true);
    a.see(true);
    await a.flip(false);
    expect(a.video.controls).toBe(false);
    expect(a.video.play).toHaveBeenCalledTimes(1);

    const b = setup(true);
    b.see(false);
    await b.flip(false);
    expect(b.video.controls).toBe(false);
    expect(b.video.play).not.toHaveBeenCalled();
  });

  it('toque no vídeo sem reduzir: pausa; outro toque: toca de novo', () => {
    const { video, see } = setup(false);
    see(true);
    Object.defineProperty(video, 'paused', { value: false, configurable: true });
    video.click();
    expect(video.pause).toHaveBeenCalledTimes(1);
    Object.defineProperty(video, 'paused', { value: true, configurable: true });
    video.click();
    expect(video.play).toHaveBeenCalledTimes(2);
  });

  it('vídeo pausado pela pessoa continua pausado ao voltar para a tela', () => {
    const { video, see } = setup(false);
    see(true);
    Object.defineProperty(video, 'paused', { value: false, configurable: true });
    video.click();
    Object.defineProperty(video, 'paused', { value: true, configurable: true });
    (video.play as ReturnType<typeof vi.fn>).mockClear();
    see(false);
    see(true);
    expect(video.play).not.toHaveBeenCalled();
    video.click();
    expect(video.play).toHaveBeenCalledTimes(1);
  });

  it('com reduzir ligado, o toque não mexe: os controles nativos cuidam', () => {
    const { video } = setup(true);
    video.click();
    expect(video.play).not.toHaveBeenCalled();
    expect(video.pause).not.toHaveBeenCalled();
  });
});
