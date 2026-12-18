import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import TechniqueMedia from '../../../src/components/technique/TechniqueMedia.astro';
// fixture fora de src/ e de public/: nunca é publicada
import fixture from '../../fixtures/img/mao-certo.jpg';

const item = {
  image: fixture as ImageMetadata,
  alt: 'Lateral da mão encostada nas cordas em cima da ponte',
  label: 'certo' as const,
  caption: 'A lateral da mão encosta nas cordas perto da ponte.',
};

let render: (items: unknown[]) => Promise<string>;

beforeAll(async () => {
  const container = await AstroContainer.create();
  render = (items) => container.renderToString(TechniqueMedia, { props: { items } });
});

describe('TechniqueMedia', () => {
  it('foto: figure com img e alt, selo "Certo" em texto e figcaption', async () => {
    const html = await render([item]);
    expect(html).toContain('<figure');
    expect(html).toMatch(/<img[^>]*alt="Lateral da mão encostada nas cordas em cima da ponte"/);
    expect(html).toMatch(/<[^>]*data-media-label[^>]*>\s*Certo\s*</);
    expect(html).toMatch(/<figcaption[^>]*>\s*A lateral da mão encosta nas cordas perto da ponte\.\s*<\/figcaption>/);
    expect(html).toContain('<picture');
    expect(html).not.toContain('<video');
  });

  it('os textos dos selos', async () => {
    const html = await render([
      { ...item, label: 'errado' },
      { ...item, label: 'antes' },
      { ...item, label: 'depois' },
      { ...item, label: 'mão' },
    ]);
    for (const text of ['Errado', 'Antes', 'Depois', 'Mão']) {
      expect(html, text).toMatch(new RegExp(`data-media-label[^>]*>\\s*${text}\\s*<`));
    }
  });

  it('loop: video muted loop playsinline preload=none, com webm e mp4, sem autoplay', async () => {
    const html = await render([{ ...item, loop: 'palm-mute' }]);
    const video = /<video[^>]*>/.exec(html)?.[0] ?? '';
    expect(video).toMatch(/\bmuted\b/);
    expect(video).toMatch(/\bloop\b/);
    expect(video).toMatch(/\bplaysinline\b/);
    expect(video).toMatch(/preload="none"/);
    expect(video).toMatch(/\bposter="/);
    expect(video).not.toMatch(/autoplay/);
    // controls no HTML: sem JS o vídeo ainda toca; o script tira quando o movimento é permitido
    expect(video).toMatch(/\bcontrols\b/);
    expect(html).toMatch(/<source[^>]*src="[^"]*\/loops\/palm-mute\.webm"[^>]*type="video\/webm"|<source[^>]*type="video\/webm"[^>]*src="[^"]*\/loops\/palm-mute\.webm"/);
    expect(html).toMatch(/<source[^>]*src="[^"]*\/loops\/palm-mute\.mp4"[^>]*type="video\/mp4"|<source[^>]*type="video\/mp4"[^>]*src="[^"]*\/loops\/palm-mute\.mp4"/);
    expect(html).not.toMatch(/autoplay/);
  });

  it('dica de toque só na legenda de loop', async () => {
    const loop = await render([{ ...item, loop: 'palm-mute' }]);
    expect(loop).toMatch(/<figcaption[^>]*>[^]*Toque no vídeo para pausar\.[^]*<\/figcaption>/);
    const photo = await render([item]);
    expect(photo).not.toContain('Toque no vídeo');
  });
});
