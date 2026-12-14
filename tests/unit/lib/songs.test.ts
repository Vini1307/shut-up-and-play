import { describe, expect, it } from 'vitest';
import { songSchema } from '../../../src/content/schemas';
import {
  artistSlug,
  reportIssueUrl,
  songDifficulty,
  songDisplayTitle,
  searchLinks,
  songSearchLinks,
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
