import { describe, expect, it } from 'vitest';
import { songSchema } from '../../../src/content/schemas';
import { LEVEL_NAMES, bluesForLevel, levelPath, songsForLevel, toolPath } from '../../../src/lib/trail';
import type { SongData } from '../../../src/lib/songs';

const twoSources = [
  { title: 'A', url: 'https://a.example/x', kind: 'tab' },
  { title: 'B', url: 'https://b.example/y', kind: 'cifra' },
];

function song(over: Record<string, unknown> = {}): SongData {
  return songSchema.parse({
    titleOriginal: 'Everlong',
    artist: 'Foo Fighters',
    genre: 'rock',
    key: 'D',
    tuning: 'drop-d',
    verified: true,
    sources: twoSources,
    examples: [{ conceptId: 'drop-d', section: 'riff', level: 2 }],
    ...over,
  });
}

describe('songsForLevel', () => {
  const nutshell = song({
    titleOriginal: 'Nutshell',
    artist: 'Alice in Chains',
    examples: [
      { conceptId: 'acordes-abertos', section: 'verso', level: 1 },
      { conceptId: 'riff-cordas-graves', section: 'intro', level: 1 },
      { conceptId: 'power-chord', section: 'refrão', level: 2 },
    ],
  });
  const hidden = song({
    titleOriginal: 'Aaa',
    verified: false,
    examples: [{ conceptId: 'acordes-abertos', section: 'verso', level: 1 }],
  });
  const all = [song(), nutshell, hidden];

  it('inclui a música com exemplo no nível e só os exemplos do nível', () => {
    const r = songsForLevel(all, 1);
    expect(r).toHaveLength(1);
    expect(r[0]!.song).toBe(nutshell);
    expect(r[0]!.examples).toEqual([
      { conceptId: 'acordes-abertos', section: 'verso' },
      { conceptId: 'riff-cordas-graves', section: 'intro' },
    ]);
  });

  it('não inclui a música em nível sem exemplo', () => {
    expect(songsForLevel(all, 0)).toEqual([]);
  });

  it('exclui verified: false', () => {
    expect(songsForLevel(all, 1).map((x) => x.song)).not.toContain(hidden);
  });

  it('ordena pelo título exibido', () => {
    const r = songsForLevel(all, 2);
    expect(r.map((x) => x.song.titleOriginal)).toEqual(['Everlong', 'Nutshell']);
    const gurenge = song({ titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA' });
    const abc = song({ titleOriginal: 'Abc' });
    expect(songsForLevel([gurenge, abc], 2).map((x) => x.song)).toEqual([abc, gurenge]);
  });
});

describe('levelPath', () => {
  it('sem base', () => {
    expect(levelPath(2)).toBe('/trilha/2/');
  });
});

describe('LEVEL_NAMES', () => {
  it('8 nomes da tabela do PROMPT', () => {
    expect(LEVEL_NAMES).toHaveLength(8);
    expect(LEVEL_NAMES[0]).toBe('Primeiros passos');
    expect(LEVEL_NAMES[2]).toBe('Power chords, palm mute e shuffle');
    expect(LEVEL_NAMES[7]).toBe('Harmonia avançada e ritmo');
  });
});

describe('toolPath', () => {
  it('põe a barra final antes da query (trailingSlash: always)', () => {
    expect(toolPath('afinador')).toBe('/afinador/');
    expect(toolPath('acordes/mi/menor')).toBe('/acordes/mi/menor/');
    expect(toolPath('metronomo?bpm=60')).toBe('/metronomo/?bpm=60');
    expect(toolPath('campo-harmonico?tom=la&modo=maior&p=I-IV-V-IV&bpm=80')).toBe(
      '/campo-harmonico/?tom=la&modo=maior&p=I-IV-V-IV&bpm=80',
    );
  });

  it('não duplica barras', () => {
    expect(toolPath('/afinador/')).toBe('/afinador/');
    expect(toolPath('metronomo/?bpm=60')).toBe('/metronomo/?bpm=60');
  });
});

describe('bluesForLevel', () => {
  const songs = [
    { level: 3, order: 5, songId: 'a' },
    { level: 2, order: 1 },
    { level: 3, order: 2 },
    { level: 3, order: 9, songId: 'b' },
  ];

  it('filtra pelo nível e ordena por order', () => {
    expect(bluesForLevel(songs, 3, new Set()).map((s) => s.order)).toEqual([2, 5, 9]);
    expect(bluesForLevel(songs, 2, new Set())).toEqual([{ level: 2, order: 1 }]);
    expect(bluesForLevel(songs, 4, new Set())).toEqual([]);
  });

  it('tira as que já aparecem no bloco de músicas do nível', () => {
    expect(bluesForLevel(songs, 3, new Set(['a'])).map((s) => s.order)).toEqual([2, 9]);
  });

  it('não altera a lista de entrada', () => {
    const copy = [...songs];
    bluesForLevel(songs, 3, new Set());
    expect(songs).toEqual(copy);
  });
});
