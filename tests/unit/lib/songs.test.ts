import { describe, expect, it } from 'vitest';
import { songSchema } from '../../../src/content/schemas';
import {
  artistSlug,
  reportIssueUrl,
  songDifficulty,
  songDisplayTitle,
  searchLinks,
  songSearchLinks,
  songsForConcept,
  songsWithQuality,
  splitJapaneseRuns,
  type SongData,
} from '../../../src/lib/songs';

function song(over: Record<string, unknown> = {}): SongData {
  return songSchema.parse({
    titleOriginal: 'Everlong',
    artist: 'Foo Fighters',
    genre: 'rock',
    key: 'D',
    tuning: 'drop-d',
    examples: [{ conceptId: 'drop-d', section: 'riff', level: 2 }],
    ...over,
  });
}

describe('songDisplayTitle', () => {
  it('japonês: original - latino', () => {
    expect(songDisplayTitle(song({ titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA' }))).toBe('紅蓮華 - Gurenge');
  });
  it('ocidental: só o título', () => {
    expect(songDisplayTitle(song())).toBe('Everlong');
  });
});

describe('artistSlug', () => {
  it('slugs ASCII', () => {
    expect(artistSlug('LiSA')).toBe('lisa');
    expect(artistSlug('Foo Fighters')).toBe('foo-fighters');
    expect(artistSlug('System Of A Down')).toBe('system-of-a-down');
    expect(artistSlug('Mötley Crüe')).toBe('motley-crue');
  });
  it('artista japonês vira romaji, nunca vazio', () => {
    const s = artistSlug('ずっと真夜中でいいのに。');
    expect(s).not.toBe('');
    expect(s).toMatch(/^[a-z0-9-]+$/);
  });
  it('slug vazio é erro', () => {
    expect(() => artistSlug('!!!')).toThrow();
  });
});

describe('searchLinks', () => {
  it('busca o texto livre no YouTube e no Spotify', () => {
    const l = searchLinks('Master of Puppets Metallica');
    expect(l.youtube).toBe('https://www.youtube.com/results?search_query=Master%20of%20Puppets%20Metallica');
    expect(l.spotify).toBe('https://open.spotify.com/search/Master%20of%20Puppets%20Metallica');
  });
});

describe('songSearchLinks', () => {
  it('monta links de busca sem searchLinks', () => {
    const l = songSearchLinks(song({ titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA' }));
    expect(l.youtube).toContain('search_query=LiSA%20%E7%B4%85');
    expect(l.spotify).toBe('https://open.spotify.com/search/LiSA%20%E7%B4%85%E8%93%AE%E8%8F%AF');
  });
  it('usa searchLinks quando existe', () => {
    const l = songSearchLinks(song({ searchLinks: { youtube: 'https://youtu.be/x' } }));
    expect(l.youtube).toBe('https://youtu.be/x');
    expect(l.spotify).toContain('open.spotify.com/search/');
  });
});

describe('songDifficulty', () => {
  const lv = (...ls: number[]) => song({ examples: ls.map((level) => ({ conceptId: 'a', section: 's', level })) });
  it('usa o menor nível', () => {
    expect(songDifficulty(lv(1, 6))).toBe(1);
    expect(songDifficulty(lv(7))).toBe(5);
    expect(songDifficulty(lv(3))).toBe(3);
  });
  it('cobre todas as faixas', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => songDifficulty(lv(n)))).toEqual([1, 1, 2, 3, 3, 4, 4, 5]);
  });
});

describe('reportIssueUrl', () => {
  const ref = {
    id: 'lisa--gurenge',
    title: '紅蓮華 - Gurenge',
    pageUrl: 'https://vini1307.github.io/shut-up-and-play/musicas/lisa--gurenge/',
  };
  it('música', () => {
    const u = reportIssueUrl('musica', ref);
    expect(u.startsWith('https://github.com/Vini1307/shut-up-and-play/issues/new?template=corrigir-musica.yml')).toBe(true);
    const p = new URL(u).searchParams;
    expect(p.get('title')).toBe('[Música] 紅蓮華 - Gurenge');
    expect(p.get('pagina')).toBe(ref.pageUrl);
  });
  it('acorde', () => {
    const u = reportIssueUrl('acorde', { ...ref, title: 'Em' });
    expect(u).toContain('template=corrigir-acorde.yml');
    expect(new URL(u).searchParams.get('title')).toBe('[Acorde] Em');
  });
});

describe('songsWithQuality', () => {
  const entry = (id: string, progression?: { section: string; chords: string[] }[], over: Record<string, unknown> = {}) => ({
    id,
    data: song({
      artist: id,
      verified: true,
      sources: [
        { title: 'A', url: 'https://a.example/x', kind: 'tab' },
        { title: 'B', url: 'https://b.example/y', kind: 'cifra' },
      ],
      ...(progression ? { progression } : {}),
      ...over,
    }),
  });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);

  it('acha Dmaj7 para 7m e C#7 para 7, com o trecho da progressão', () => {
    const blueBird = entry('blue-bird', [{ section: 'refrão', chords: ['Dmaj7', 'C#7', 'F#m', 'Bm7'] }]);
    expect(songsWithQuality([blueBird], '7m')).toEqual([{ id: 'blue-bird', song: blueBird.data, section: 'refrão' }]);
    expect(ids(songsWithQuality([blueBird], '7'))).toEqual(['blue-bird']);
    expect(songsWithQuality([blueBird], 'm7b5')).toEqual([]);
  });

  it('ignora rascunho e música sem progression', () => {
    const parts = [{ section: 'verso', chords: ['Dmaj7'] }];
    expect(songsWithQuality([entry('rascunho', parts, { verified: false }), entry('sem-acordes')], '7m')).toEqual([]);
  });

  it('o baixo depois da barra não conta: D/F# é maior', () => {
    const list = [entry('a', [{ section: 'verso', chords: ['D/F#'] }])];
    expect(ids(songsWithQuality(list, 'maior'))).toEqual(['a']);
  });

  it('cada música sai uma vez só, com a primeira parte que tem o acorde', () => {
    const list = [
      entry('a', [
        { section: 'intro', chords: ['Am', 'G'] },
        { section: 'verso', chords: ['E7', 'A7'] },
        { section: 'refrão', chords: ['E7'] },
      ]),
    ];
    expect(songsWithQuality(list, '7').map((x) => [x.id, x.section])).toEqual([['a', 'verso']]);
  });

  it('ordena pelo artista, em pt-BR', () => {
    const parts = [{ section: 'verso', chords: ['Am7'] }];
    const list = [entry('z', parts, { artist: 'Zé' }), entry('e', parts, { artist: 'Érica' }), entry('f', parts, { artist: 'Fábio' })];
    expect(ids(songsWithQuality(list, 'm7'))).toEqual(['e', 'f', 'z']);
  });
});

describe('songsForConcept', () => {
  const entry = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    data: song({
      titleOriginal: id,
      verified: true,
      examples: [{ conceptId: 'royal-road', section: 'refrão', level: 5 }],
      sources: [
        { title: 'A', url: 'https://a.example/x', kind: 'tab' },
        { title: 'B', url: 'https://b.example/y', kind: 'cifra' },
      ],
      ...over,
    }),
  });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);

  it('da playlist primeiro, depois por artista em pt-BR', () => {
    const list = [
      entry('fora', { artist: 'Abc', fromPlaylist: false }),
      entry('z', { artist: 'Zé' }),
      entry('e', { artist: 'Érica' }),
      entry('f', { artist: 'Fábio' }),
    ];
    expect(ids(songsForConcept(list, 'royal-road'))).toEqual(['e', 'f', 'z', 'fora']);
    expect(songsForConcept(list, 'royal-road')[0]!.section).toBe('refrão');
  });

  it('ignora rascunho e música de outro conceito', () => {
    const list = [
      entry('rascunho', { verified: false }),
      entry('outro', { examples: [{ conceptId: 'marusa', section: 'verso', level: 7 }] }),
    ];
    expect(songsForConcept(list, 'royal-road')).toEqual([]);
  });
});

describe('splitJapaneseRuns', () => {
  it('separa cada trecho em kana ou kanji do resto do texto', () => {
    expect(splitJapaneseRuns('A 丸サ進行 (marusa shinkō) é')).toEqual([
      { text: 'A ', ja: false },
      { text: '丸サ進行', ja: true },
      { text: ' (marusa shinkō) é', ja: false },
    ]);
  });
  it('texto sem japonês sai inteiro; só japonês também', () => {
    expect(splitJapaneseRuns('Blues')).toEqual([{ text: 'Blues', ja: false }]);
    expect(splitJapaneseRuns('群青')).toEqual([{ text: '群青', ja: true }]);
  });
});
