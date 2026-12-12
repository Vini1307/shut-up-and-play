import { describe, expect, it } from 'vitest';
import { songSchema } from '../../../src/content/schemas';
import { buildSearchIndex, normalizeQuery, searchSongs } from '../../../src/lib/songSearch';

function entry(id: string, over: Record<string, unknown>) {
  return {
    id,
    data: songSchema.parse({
      key: 'E',
      tuning: 'padrao',
      examples: [{ conceptId: 'power-chords', section: 'riff', level: 2 }],
      ...over,
    }),
  };
}

const index = buildSearchIndex([
  entry('lisa--gurenge', { titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA', genre: 'anisong', tuning: 'padrao' }),
  entry('nirvana--come-as-you-are', { titleOriginal: 'Come As You Are', artist: 'Nirvana', genre: 'grunge', tuning: 'padrao' }),
  entry('coldplay--cafe', { titleOriginal: 'Café', artist: 'Ölsen', genre: 'rock', tuning: 'padrao' }),
]);

const ids = (r: { id: string }[]) => r.map((e) => e.id);

describe('normalizeQuery', () => {
  it('NFKC, minúsculas e trim', () => {
    expect(normalizeQuery('  ＧＵＲＥＮ  ')).toBe('guren');
  });
  it('remove diacríticos e converte katakana em hiragana', () => {
    expect(normalizeQuery('Café Ö')).toBe('cafe o');
    expect(normalizeQuery('グレンゲ')).toBe('ぐれんげ');
  });
  it('colapsa espaços', () => {
    expect(normalizeQuery('a   b')).toBe('a b');
  });
});

describe('searchSongs', () => {
  it.each(['ぐれんげ', 'グレンゲ', 'gurenge', 'GUREN', '紅蓮'])('"%s" acha Gurenge', (q) => {
    expect(ids(searchSongs(index, q))).toEqual(['lisa--gurenge']);
  });
  it('palavras em qualquer ordem', () => {
    expect(ids(searchSongs(index, 'come as'))).toEqual(['nirvana--come-as-you-are']);
    expect(ids(searchSongs(index, 'as come'))).toEqual(['nirvana--come-as-you-are']);
  });
  it('ignora acento', () => {
    expect(ids(searchSongs(index, 'cafe'))).toEqual(['coldplay--cafe']);
  });
  it('consulta vazia lista tudo', () => {
    expect(searchSongs(index, '')).toHaveLength(3);
    expect(searchSongs(index, '   ')).toHaveLength(3);
  });
  it('filtra por gênero', () => {
    expect(ids(searchSongs(index, '', { genre: 'grunge' }))).toEqual(['nirvana--come-as-you-are']);
  });
  it('sem resultado', () => {
    expect(searchSongs(index, 'xyz')).toEqual([]);
  });
  it('ordena título que começa antes de artista e resto', () => {
    const idx = buildSearchIndex([
      entry('c', { titleOriginal: 'Zeta', artist: 'Other', searchTerms: ['alpha'], genre: 'rock' }),
      entry('b', { titleOriginal: 'Beta', artist: 'Alpha Band', genre: 'rock' }),
      entry('a', { titleOriginal: 'Alpha Song', artist: 'Zed', genre: 'rock' }),
    ]);
    expect(ids(searchSongs(idx, 'alpha'))).toEqual(['a', 'b', 'c']);
  });
  it('expõe título de exibição e slug do artista', () => {
    const e = index.find((x) => x.id === 'lisa--gurenge')!;
    expect(e.title).toBe('紅蓮華 - Gurenge');
    expect(e.artistSlug).toBe('lisa');
  });
  it('filtra por afinação e combina filtros com consulta', () => {
    const idx = buildSearchIndex([
      entry('a', { titleOriginal: 'Alpha', artist: 'X', genre: 'rock', tuning: 'drop-d' }),
      entry('b', { titleOriginal: 'Alpine', artist: 'Y', genre: 'rock', tuning: 'padrao' }),
      entry('c', { titleOriginal: 'Alpaca', artist: 'Z', genre: 'metal', tuning: 'drop-d' }),
    ]);
    expect(ids(searchSongs(idx, '', { tuning: 'drop-d' }))).toEqual(['c', 'a']);
    expect(ids(searchSongs(idx, 'alp', { genre: 'rock', tuning: 'drop-d' }))).toEqual(['a']);
  });
  it('acha por artista e por searchTerms', () => {
    const idx = buildSearchIndex([
      entry('a', { titleOriginal: 'Song', artist: 'Foo Fighters', genre: 'rock' }),
      entry('b', { titleOriginal: 'Other', artist: 'Bar', searchTerms: ['apelido'], genre: 'rock' }),
    ]);
    expect(ids(searchSongs(idx, 'fighters'))).toEqual(['a']);
    expect(ids(searchSongs(idx, 'apelido'))).toEqual(['b']);
  });
  it('mantém a ordem após serializar o índice em JSON', () => {
    const idx = buildSearchIndex([
      entry('z-term', { titleOriginal: 'Aaa', artist: 'Aaa', searchTerms: ['gurenge', 'ぐれんげ'], genre: 'rock' }),
      entry('y-artist', { titleOriginal: 'Bbb', artist: 'Gurenge Band', genre: 'rock' }),
      entry('lisa--gurenge', { titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA', genre: 'anisong' }),
    ]);
    const copy = JSON.parse(JSON.stringify(idx));
    for (const q of ['gurenge', 'ぐれんげ', 'グレンゲ']) {
      const order = ids(searchSongs(copy, q));
      expect(order).toEqual(ids(searchSongs(idx, q)));
      expect(order[0]).toBe('lisa--gurenge');
    }
  });
});
