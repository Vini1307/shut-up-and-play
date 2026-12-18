import satori from 'satori';
import { describe, expect, it } from 'vitest';
import { ogCardForChord, ogCardForSong, ogCardForTechnique, ogPath, ogStaticPaths } from '../../../src/lib/og';
import { ogFontStack, ogFonts } from '../../../src/lib/ogFonts';
import { renderOgPng } from '../../../src/lib/ogRender';
import type { SongData } from '../../../src/lib/songs';

const song = (over: Partial<SongData>): SongData =>
  ({ titleOriginal: 'Everlong', artist: 'Foo Fighters', key: 'D', tonicOnly: false, tuning: 'padrao', capo: 0, ...over }) as SongData;

describe('ogCardForSong', () => {
  it('artista, título e tom', () => {
    expect(ogCardForSong(song({}))).toEqual({
      kind: 'musica',
      eyebrow: 'Foo Fighters',
      title: 'Everlong',
      meta: ['Tom: Ré maior'],
    });
  });
  it('mantém o título original em japonês', () => {
    const c = ogCardForSong(song({ titleOriginal: '残酷な天使のテーゼ', titleLatin: 'Zankoku na Tenshi no Te-ze', artist: 'Yoko Takahashi', key: 'Em' }));
    expect(c.title).toBe('残酷な天使のテーゼ - Zankoku na Tenshi no Te-ze');
    expect(c.meta).toEqual(['Tom: Mi menor']);
  });
  it('só a tônica quando tonicOnly, e a afinação se não for a padrão', () => {
    const c = ogCardForSong(song({ tonicOnly: true, tuning: 'drop-d' as SongData['tuning'] }));
    expect(c.meta).toEqual(['Tom: Ré', 'Afinação: Drop D']);
  });
});

describe('ogCardForChord e ogCardForTechnique', () => {
  it('acorde: nome e notas', () => {
    const c = ogCardForChord('do', 'maior');
    expect(c.kind).toBe('acorde');
    expect(c.title).toBe('Dó maior · C');
    expect(c.subtitle).toBe('C E G');
  });
  it('técnica', () => {
    const c = ogCardForTechnique('Palm mute', 'Abafe as cordas com a lateral da mão.');
    expect(c).toMatchObject({ kind: 'tecnica', eyebrow: 'Técnica', title: 'Palm mute' });
  });
});

describe('ogPath', () => {
  it('põe a base e troca a barra final por .png', () => {
    expect(ogPath('/musicas/everlong/')).toBe('/shut-up-and-play/og/musicas/everlong.png');
    expect(ogPath('/acordes/do/maior/')).toBe('/shut-up-and-play/og/acordes/do/maior.png');
  });
  it('a home vira o cartão geral', () => {
    expect(ogPath('/')).toBe('/shut-up-and-play/og/geral.png');
  });
});

describe('ogStaticPaths', () => {
  it('cobre geral, 240 acordes e 12 técnicas, sem repetir', () => {
    const paths = ogStaticPaths([]).map((p) => p.params.path);
    expect(paths).toContain('geral');
    expect(paths.filter((p) => p.startsWith('acordes/'))).toHaveLength(240);
    expect(paths.filter((p) => p.startsWith('tecnicas/'))).toHaveLength(12);
    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe('ogFonts', () => {
  const h = (children: string) => ({ type: 'div', props: { style: { display: 'flex', fontFamily: ogFontStack('Big Shoulders Display'), fontSize: 60 }, children } });
  const svg = async (text: string) => satori(h(text) as never, { width: 400, height: 100, fonts: await ogFonts() });

  it('cobre kana e kanji: cada caractere tem glifo próprio, não o quadrado de "sem glifo"', async () => {
    const tofu = await svg('\u{10FFFF}');
    for (const ch of [...'残酷な天使のテーゼ']) {
      const s = await svg(ch);
      expect(s, ch).toMatch(/<path[^>]* d="M[^"]+"/);
      expect(s, ch).not.toBe(tofu);
    }
  });
  it('♯ e ♭ saem da fonte Acidentes, não do Noto Sans JP (que os desenha largos)', async () => {
    const all = await ogFonts();
    const noJp = all.filter((f) => !f.name.startsWith('Noto Sans JP'));
    const text = 'F♯m7(♭5) 𝄪';
    // com ou sem o Noto Sans JP na lista, o desenho é o mesmo: nenhum acidente chegou nele
    expect(await svg(text)).toBe(await satori(h(text) as never, { width: 400, height: 100, fonts: noJp }));
    // sem a Acidentes, o ♯ cairia no Noto Sans JP e sairia outro desenho
    const noAcc = all.filter((f) => f.name !== 'Acidentes');
    expect(await satori(h('F♯') as never, { width: 400, height: 100, fonts: noAcc })).not.toBe(await svg('F♯'));
  });
  it('traz as três famílias do site', async () => {
    const fonts = await ogFonts();
    const names = new Set(fonts.map((f) => `${f.name} ${f.weight}`));
    for (const n of ['Big Shoulders Display 800', 'IBM Plex Sans 400', 'IBM Plex Sans 600', 'Noto Sans JP japanese 400', 'Noto Sans JP 109 400']) expect(names).toContain(n);
  });
});

describe('renderOgPng', () => {
  it('PNG 1200x630 de até 120 KB, inclusive com japonês', async () => {
    for (const card of [
      ogCardForSong(song({ titleOriginal: '残酷な天使のテーゼ', titleLatin: 'Zankoku na Tenshi no Te-ze', artist: 'Yoko Takahashi' })),
      ogCardForChord('do', 'maior'),
    ]) {
      const png = await renderOgPng(card);
      expect([...png.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
      expect(png.readUInt32BE(16)).toBe(1200);
      expect(png.readUInt32BE(20)).toBe(630);
      expect(png.length).toBeLessThan(120 * 1024);
    }
  }, 60_000);
});
