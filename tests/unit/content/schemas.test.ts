import { describe, expect, it } from 'vitest';
import { conceptSchema, levelSchema, songSchema } from '../../../src/content/schemas';

const source = (n: number) => ({
  title: `Fonte ${n}`,
  url: `https://example.com/${n}`,
  kind: 'tab' as const,
});

const baseSong = {
  titleOriginal: 'Everlong',
  artist: 'Foo Fighters',
  genre: 'rock',
  key: 'D',
  tuning: 'drop-d',
  examples: [{ conceptId: 'drop-d', section: 'riff da intro', level: 2 }],
  sources: [],
  verified: false,
};

describe('songSchema', () => {
  it('aceita uma música mínima válida', () => {
    expect(songSchema.safeParse(baseSong).success).toBe(true);
  });

  it('verified: true com 1 fonte é erro', () => {
    const r = songSchema.safeParse({ ...baseSong, verified: true, sources: [source(1)] });
    expect(r.success).toBe(false);
  });

  it('verified: true com 2 fontes é ok', () => {
    const r = songSchema.safeParse({
      ...baseSong,
      verified: true,
      sources: [source(1), source(2)],
    });
    expect(r.success).toBe(true);
  });

  it('titleOriginal japonês sem titleLatin é erro', () => {
    expect(songSchema.safeParse({ ...baseSong, titleOriginal: '紅蓮華' }).success).toBe(false);
    expect(
      songSchema.safeParse({ ...baseSong, titleOriginal: '紅蓮華', titleLatin: 'Gurenge' }).success,
    ).toBe(true);
  });

  it('tuning inexistente é erro', () => {
    expect(songSchema.safeParse({ ...baseSong, tuning: 'drop-z' }).success).toBe(false);
  });

  it('key inválida é erro, tons válidos passam', () => {
    expect(songSchema.safeParse({ ...baseSong, key: 'H' }).success).toBe(false);
    for (const key of ['Em', 'B♭', 'F#m', 'Dó', 'Bbm', 'Bm']) {
      expect(songSchema.safeParse({ ...baseSong, key }).success, key).toBe(true);
    }
  });

  it('examples vazio é erro', () => {
    expect(songSchema.safeParse({ ...baseSong, examples: [] }).success).toBe(false);
  });

  it('level fora de 0–7 é erro', () => {
    const examples = [{ conceptId: 'drop-d', section: 'riff', level: 8 }];
    expect(songSchema.safeParse({ ...baseSong, examples }).success).toBe(false);
  });

  it('aplica padrões', () => {
    const r = songSchema.parse(baseSong);
    expect(r.capo).toBe(0);
    expect(r.titleLatinOfficial).toBe(true);
    expect(r.fromPlaylist).toBe(true);
  });
});

describe('conceptSchema', () => {
  it('aceita frontmatter válido e rejeita kind desconhecido', () => {
    const ok = { title: 'Drop D', kind: 'afinacao', level: 2, summary: 'Uma frase.' };
    expect(conceptSchema.safeParse(ok).success).toBe(true);
    expect(conceptSchema.safeParse({ ...ok, kind: 'x' }).success).toBe(false);
  });
});

describe('levelSchema', () => {
  const track = {
    items: ['a'],
    conceptIds: ['drop-d'],
    criterion: { id: 'c', text: 't', kind: 'execucao' as const },
  };
  it('aceita nível válido', () => {
    const r = levelSchema.safeParse({
      level: 0,
      name: 'N',
      tracks: {
        'acordes-ritmo': track,
        'riffs-solo': track,
        teoria: { ...track, criterion: { id: 'q', text: 't', kind: 'quiz', minScore: 0.9, rounds: 2, questions: 10 } },
        ouvido: { ...track, criterion: { id: 'q2', text: 't', kind: 'quiz', minScore: 0.9, rounds: 2, questions: 10 } },
      },
    });
    expect(r.success).toBe(true);
  });
});
