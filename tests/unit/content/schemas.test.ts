import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'astro/zod';
import type { ChordQualityId, IntervalId, ScaleTypeId, TuningId } from '../../../src/theory';
import {
  bluesSongSchema,
  chordTypeSchema,
  conceptSchema,
  intervalSchema,
  levelSchema,
  progressionSchema,
  songSchema,
  scaleTypeSchema,
  techniqueSchema,
  tuningTextSchema,
} from '../../../src/content/schemas';
import type { TechniqueId } from '../../../src/lib/techniques';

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

  it('progression: acordes válidos passam, símbolo inválido falha, baixo com barra passa', () => {
    const prog = (chords: string[]) => [{ section: 'refrão', chords }];
    expect(songSchema.safeParse({ ...baseSong, progression: prog(['C', 'D', 'Em']) }).success).toBe(true);
    expect(songSchema.safeParse({ ...baseSong, progression: prog(['C', 'xyz']) }).success).toBe(false);
    expect(songSchema.safeParse({ ...baseSong, progression: prog(['D/F#']) }).success).toBe(true);
    expect(songSchema.safeParse({ ...baseSong, progression: prog(['D/H']) }).success).toBe(false);
    expect(songSchema.safeParse({ ...baseSong, progression: prog(['xyz/F#']) }).success).toBe(false);
    expect(songSchema.safeParse({ ...baseSong, progression: prog([]) }).success).toBe(false);
    expect(songSchema.safeParse({ ...baseSong, progression: prog(Array(17).fill('C')) }).success).toBe(false);
  });

  it('strum: padrão, bpm e source', () => {
    const strum = (over: Record<string, unknown>) => ({ ...baseSong, strum: { pattern: 'D D U U D U', source: 'Fonte', ...over } });
    expect(songSchema.safeParse(strum({})).success).toBe(true);
    expect(songSchema.safeParse(strum({ pattern: 'DQ' })).success).toBe(false);
    expect(songSchema.safeParse(strum({ pattern: 'D U' })).success).toBe(false);
    expect(songSchema.safeParse(strum({ pattern: 'DUD' })).success).toBe(false);
    expect(songSchema.safeParse(strum({ pattern: 'D  D U  U' })).success).toBe(true);
    expect(songSchema.safeParse(strum({ pattern: 'DU'.repeat(9) })).success).toBe(false);
    expect(songSchema.safeParse(strum({ bpm: 120 })).success).toBe(true);
    expect(songSchema.safeParse(strum({ bpm: 500 })).success).toBe(false);
    expect(songSchema.safeParse(strum({ bpm: 39 })).success).toBe(false);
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
  const drill = { id: 'd', goal: 'Cromático', how: 'Toque.', metronome: 'bpm=60', conceptId: 'drop-d' };
  const training = { warmup: [drill], chords: [drill], technique: [drill] };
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
      training,
    });
    expect(r.success).toBe(true);
  });

  it('recusa treino sem exercício num grupo, objetivo com mais de 60 caracteres e campo desconhecido', () => {
    const withTraining = (t: unknown) =>
      levelSchema.safeParse({
        level: 0,
        name: 'N',
        tracks: { 'acordes-ritmo': track, 'riffs-solo': track, teoria: track, ouvido: track },
        training: t,
      }).success;
    expect(withTraining(training)).toBe(true);
    expect(withTraining({ ...training, warmup: [] })).toBe(false);
    expect(withTraining({ ...training, chords: [{ ...drill, goal: 'a'.repeat(61) }] })).toBe(false);
    expect(withTraining({ ...training, technique: [{ ...drill, metronomo: 'bpm=60' }] })).toBe(false);
    expect(withTraining({ ...training, technique: [{ ...drill, targetBpm: 100 }] })).toBe(true);
    expect(withTraining({ ...training, technique: [{ ...drill, targetBpm: 300 }] })).toBe(false);
  });

  describe('tools do critério', () => {
    const withCriterion = (criterion: unknown) =>
      levelSchema.safeParse({
        level: 0,
        name: 'N',
        tracks: {
          'acordes-ritmo': { ...track, criterion },
          'riffs-solo': track,
          teoria: track,
          ouvido: track,
        },
        training,
      });
    const exec = { id: 'c', text: 't', kind: 'execucao' as const };
    const tool = { label: 'Metrônomo', tool: 'metronomo?bpm=80' };

    it('aceita de 1 a 4 itens', () => {
      for (const n of [1, 2, 3, 4]) {
        expect(withCriterion({ ...exec, tools: Array(n).fill(tool) }).success).toBe(true);
      }
    });

    it('recusa lista vazia, 5 itens ou item sem label ou tool', () => {
      expect(withCriterion({ ...exec, tools: [] }).success).toBe(false);
      expect(withCriterion({ ...exec, tools: Array(5).fill(tool) }).success).toBe(false);
      expect(withCriterion({ ...exec, tools: [{ label: '', tool: 'x' }] }).success).toBe(false);
      expect(withCriterion({ ...exec, tools: [{ label: 'x', tool: '' }] }).success).toBe(false);
    });

    it('recusa tools num critério de quiz (erro de conteúdo quebra o build)', () => {
      const quiz = { id: 'q', text: 't', kind: 'quiz' as const, minScore: 0.8, rounds: 2, questions: 10 };
      expect(withCriterion(quiz).success).toBe(true);
      expect(withCriterion({ ...quiz, tools: [tool] }).success).toBe(false);
    });
  });
});

describe('chordTypeSchema', () => {
  const base = {
    title: 'Acorde menor',
    sound: 'Soa triste.',
    whenToUse: 'Em partes calmas.',
    howTo: 'Toque a raiz primeiro.',
    tip: 'Ouça a terça.',
    theory: 'Raiz, terça menor e quinta.',
    commonMistake: 'Tocar a corda errada.',
    conceptIds: ['acorde-maior-e-menor'],
    related: ['maior', 'm7'],
  };

  it('aceita um tipo válido', () => {
    expect(chordTypeSchema.safeParse(base).error?.issues).toBeUndefined();
  });

  it('conceptIds é opcional', () => {
    const { conceptIds: _omit, ...rest } = base;
    expect(chordTypeSchema.safeParse(rest).success).toBe(true);
  });

  it('sem sound é erro', () => {
    const { sound: _omit, ...rest } = base;
    expect(chordTypeSchema.safeParse(rest).success).toBe(false);
  });

  it('related é tipado como ChordQualityId[]', () => {
    expectTypeOf<z.infer<typeof chordTypeSchema>['related']>().toEqualTypeOf<ChordQualityId[]>();
  });

  it("related: ['xyz'] é erro", () => {
    expect(chordTypeSchema.safeParse({ ...base, related: ['xyz'] }).success).toBe(false);
  });

  it('texto com mais de 400 caracteres é erro', () => {
    expect(chordTypeSchema.safeParse({ ...base, theory: 'a'.repeat(400) }).success).toBe(true);
    for (const field of ['title', 'sound', 'whenToUse', 'howTo', 'tip', 'theory', 'commonMistake']) {
      expect(chordTypeSchema.safeParse({ ...base, [field]: 'a'.repeat(401) }).success, field).toBe(false);
    }
  });
});

describe('tuningTextSchema', () => {
  const base = {
    summary: 'Uma frase.',
    sound: 'Soa grave.',
    styles: 'Rock e metal.',
    howTo: 'Afine a corda 6 primeiro.',
    tip: 'Afine sempre subindo até a nota.',
    commonMistake: 'Esquecer de reafinar.',
    conceptIds: ['drop-d'],
    related: ['padrao', 'drop-c'],
  };

  it('aceita um texto válido', () => {
    expect(tuningTextSchema.safeParse(base).error?.issues).toBeUndefined();
  });

  it('conceptIds e enharmonic são opcionais', () => {
    const { conceptIds: _omit, ...rest } = base;
    expect(tuningTextSchema.safeParse(rest).success).toBe(true);
    expect(tuningTextSchema.safeParse({ ...base, enharmonic: 'C♯ e D♭ são a mesma nota.' }).success).toBe(true);
  });

  it('sem sound é erro', () => {
    const { sound: _omit, ...rest } = base;
    expect(tuningTextSchema.safeParse(rest).success).toBe(false);
  });

  it('related é tipado como TuningId[]', () => {
    expectTypeOf<z.infer<typeof tuningTextSchema>['related']>().toEqualTypeOf<TuningId[]>();
  });

  it("related: ['xyz'] é erro", () => {
    expect(tuningTextSchema.safeParse({ ...base, related: ['xyz'] }).success).toBe(false);
  });

  it('related vazio é erro, e mais de 4 também', () => {
    expect(tuningTextSchema.safeParse({ ...base, related: [] }).success).toBe(false);
    const five = ['padrao', 'drop-c', 'drop-b', 'open-g', 'open-d'];
    expect(tuningTextSchema.safeParse({ ...base, related: five }).success).toBe(false);
    expect(tuningTextSchema.safeParse({ ...base, related: five.slice(0, 4) }).success).toBe(true);
  });

  it('texto com mais de 400 caracteres é erro', () => {
    expect(tuningTextSchema.safeParse({ ...base, howTo: 'a'.repeat(400) }).success).toBe(true);
    for (const field of ['summary', 'sound', 'styles', 'howTo', 'tip', 'commonMistake', 'enharmonic']) {
      expect(tuningTextSchema.safeParse({ ...base, [field]: 'a'.repeat(401) }).success, field).toBe(false);
    }
  });
});

describe('scaleTypeSchema', () => {
  const base = {
    title: 'Escala maior',
    personality: 'A escala alegre.',
    sound: 'Soa alegre.',
    whenToUse: 'Em melodias.',
    howTo: 'Toque do grave ao agudo.',
    tip: 'Comece devagar.',
    theory: 'T T S T T T S.',
    commonMistake: 'Correr demais.',
    relativeText: 'Mesmas notas, outra tônica.',
    conceptIds: ['notas-naturais-e-semitons'],
    related: ['menor', 'pentatonica-maior'],
  };
  const fields = ['title', 'personality', 'sound', 'whenToUse', 'howTo', 'tip', 'theory', 'commonMistake', 'relativeText'];

  it('aceita um texto válido', () => {
    expect(scaleTypeSchema.safeParse(base).error?.issues).toBeUndefined();
  });

  it('conceptIds é opcional', () => {
    const { conceptIds: _omit, ...rest } = base;
    expect(scaleTypeSchema.safeParse(rest).success).toBe(true);
  });

  it('todo campo de texto é obrigatório e não pode ser vazio', () => {
    for (const field of fields) {
      const { [field]: _omit, ...rest } = base as Record<string, unknown>;
      expect(scaleTypeSchema.safeParse(rest).success, field).toBe(false);
      expect(scaleTypeSchema.safeParse({ ...base, [field]: '' }).success, field).toBe(false);
    }
  });

  it('related é tipado como ScaleTypeId[]', () => {
    expectTypeOf<z.infer<typeof scaleTypeSchema>['related']>().toEqualTypeOf<ScaleTypeId[]>();
  });

  it("related: ['xyz'] é erro", () => {
    expect(scaleTypeSchema.safeParse({ ...base, related: ['xyz'] }).success).toBe(false);
  });

  it('related vazio é erro, e mais de 4 também', () => {
    expect(scaleTypeSchema.safeParse({ ...base, related: [] }).success).toBe(false);
    const five = ['maior', 'menor', 'pentatonica-menor', 'pentatonica-maior', 'blues'];
    expect(scaleTypeSchema.safeParse({ ...base, related: five }).success).toBe(false);
    expect(scaleTypeSchema.safeParse({ ...base, related: five.slice(0, 4) }).success).toBe(true);
  });

  it('texto com mais de 400 caracteres é erro', () => {
    expect(scaleTypeSchema.safeParse({ ...base, theory: 'a'.repeat(400) }).success).toBe(true);
    for (const field of fields) {
      expect(scaleTypeSchema.safeParse({ ...base, [field]: 'a'.repeat(401) }).success, field).toBe(false);
    }
  });
});

describe('progressionSchema', () => {
  const base = {
    name: 'Teste',
    mode: 'maior',
    bars: ['I', 'V'],
    defaultTonic: 'do',
    summary: 'Resumo.',
    level: 1,
    order: 1,
  };

  it('aceita uma progressão válida, inclusive compasso dividido', () => {
    expect(progressionSchema.safeParse(base).success).toBe(true);
    expect(progressionSchema.safeParse({ ...base, bars: ['vi7_v7'] }).success).toBe(true);
  });

  it('grau inválido é erro', () => {
    expect(progressionSchema.safeParse({ ...base, bars: ['I', 'xyz'] }).success).toBe(false);
    expect(progressionSchema.safeParse({ ...base, bars: ['I_xyz'] }).success).toBe(false);
  });

  it('13 compassos é erro, 0 também', () => {
    expect(progressionSchema.safeParse({ ...base, bars: Array(13).fill('I') }).success).toBe(false);
    expect(progressionSchema.safeParse({ ...base, bars: [] }).success).toBe(false);
  });
});

describe('intervalSchema', () => {
  const ref = {
    song: 'Parabéns pra você',
    where: 'da 2ª para a 3ª nota',
    direction: 'sobe',
    source: 'https://example.com/a',
  };
  const base = {
    title: 'Segunda maior',
    sound: 'Soa como um passo.',
    whereOnNeck: 'Na mesma corda, 2 casas à frente.',
    tip: 'Dois tons fazem uma terça.',
    commonMistake: 'Confundir com a menor.',
    references: [ref],
    conceptIds: ['acorde-maior-e-menor'],
    related: ['segunda-menor', 'setima-menor'],
  };
  const fields = ['title', 'sound', 'whereOnNeck', 'tip', 'commonMistake'];

  it('aceita um intervalo válido, com artist e songId opcionais', () => {
    expect(intervalSchema.safeParse(base).error?.issues).toBeUndefined();
    const full = { ...base, references: [{ ...ref, artist: 'X', songId: 'nirvana--smells-like-teen-spirit' }] };
    expect(intervalSchema.safeParse(full).success).toBe(true);
  });

  it('conceptIds é opcional', () => {
    const { conceptIds: _omit, ...rest } = base;
    expect(intervalSchema.safeParse(rest).success).toBe(true);
  });

  it('campo de texto vazio ou acima de 400 caracteres é erro', () => {
    for (const field of fields) {
      expect(intervalSchema.safeParse({ ...base, [field]: '' }).success, field).toBe(false);
      expect(intervalSchema.safeParse({ ...base, [field]: 'a'.repeat(400) }).success, field).toBe(true);
      expect(intervalSchema.safeParse({ ...base, [field]: 'a'.repeat(401) }).success, field).toBe(false);
    }
    expect(intervalSchema.safeParse({ ...base, references: [{ ...ref, where: '' }] }).success).toBe(false);
  });

  it('references: de 1 a 4 itens', () => {
    expect(intervalSchema.safeParse({ ...base, references: [] }).success).toBe(false);
    expect(intervalSchema.safeParse({ ...base, references: Array(4).fill(ref) }).success).toBe(true);
    expect(intervalSchema.safeParse({ ...base, references: Array(5).fill(ref) }).success).toBe(false);
  });

  it('direction desconhecida é erro', () => {
    expect(intervalSchema.safeParse({ ...base, references: [{ ...ref, direction: 'harmonico' }] }).success).toBe(false);
  });

  it('source precisa ser uma URL https', () => {
    expect(intervalSchema.safeParse({ ...base, references: [{ ...ref, source: 'http://example.com' }] }).success).toBe(false);
    expect(intervalSchema.safeParse({ ...base, references: [{ ...ref, source: 'texto' }] }).success).toBe(false);
  });

  it('related: tipado, de 1 a 3, e id desconhecido é erro', () => {
    expectTypeOf<z.infer<typeof intervalSchema>['related']>().toEqualTypeOf<IntervalId[]>();
    expect(intervalSchema.safeParse({ ...base, related: ['xyz'] }).success).toBe(false);
    expect(intervalSchema.safeParse({ ...base, related: [] }).success).toBe(false);
    expect(
      intervalSchema.safeParse({ ...base, related: ['oitava', 'tritono', 'quinta-justa', 'segunda-menor'] }).success,
    ).toBe(false);
  });
});

describe('techniqueSchema', () => {
  const example = {
    song: 'Música',
    artist: 'Artista',
    section: 'riff principal',
    outsidePlaylist: true,
    sources: [
      { title: 'Fonte 1', url: 'https://example.com/1' },
      { title: 'Fonte 2', url: 'https://example.com/2' },
    ],
  };
  const exercise = { caption: 'Corda 6 solta com palm mute.', tab: '0.6{pm} 0.6{pm} | 0.6 0.6', bpm: 70 };
  const base = {
    title: 'Palm mute',
    hand: 'direita',
    level: 2,
    summary: 'Abafar as cordas.',
    whatIs: 'É encostar a mão nas cordas.',
    howTo: ['Passo 1.', 'Passo 2.', 'Passo 3.'],
    tip: 'Dica.',
    commonMistake: 'Erro.',
    exercises: [exercise],
    metronome: { bpm: 70, sub: 2 },
    examples: [example],
    conceptIds: ['palm-mute'],
    related: ['downpicking'],
  };
  const textFields = ['title', 'summary', 'whatIs', 'tip', 'commonMistake'];

  it('aceita uma técnica válida, com campos opcionais', () => {
    expect(techniqueSchema.safeParse(base).error?.issues).toBeUndefined();
    const full = {
      ...base,
      exercises: [{ ...exercise, tuning: 'open-g', subdivision: 1 }],
      examples: [{ ...example, version: 'gravação de estúdio', songId: 'x--y' }],
    };
    expect(techniqueSchema.safeParse(full).error?.issues).toBeUndefined();
    const { conceptIds: _omit, ...rest } = base;
    expect(techniqueSchema.safeParse(rest).success).toBe(true);
    expect(techniqueSchema.safeParse({ ...base, examples: [] }).success).toBe(true);
  });

  it('aceita media com 1 item válido e rejeita label fora da lista, vazio e mais de 3', () => {
    const item = { image: 'palm-mute-certo', label: 'certo', caption: 'A lateral da mão encosta na ponte.' };
    expect(techniqueSchema.safeParse({ ...base, media: [item] }).error?.issues).toBeUndefined();
    expect(techniqueSchema.safeParse({ ...base, media: [{ ...item, label: 'mão', loop: 'palm-mute' }] }).success).toBe(true);
    expect(techniqueSchema.safeParse({ ...base, media: [{ ...item, label: 'bonito' }] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, media: [] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, media: [item, item, item, item] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, media: [{ ...item, caption: '' }] }).success).toBe(false);
  });

  it('campo de texto vazio ou acima de 400 caracteres é erro', () => {
    for (const field of textFields) {
      expect(techniqueSchema.safeParse({ ...base, [field]: '' }).success, field).toBe(false);
      expect(techniqueSchema.safeParse({ ...base, [field]: 'a'.repeat(400) }).success, field).toBe(true);
      expect(techniqueSchema.safeParse({ ...base, [field]: 'a'.repeat(401) }).success, field).toBe(false);
    }
    expect(techniqueSchema.safeParse({ ...base, howTo: ['', 'b', 'c'] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, exercises: [{ ...exercise, caption: '' }] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, examples: [{ ...example, section: '' }] }).success).toBe(false);
  });

  it('howTo: de 3 a 6 passos', () => {
    expect(techniqueSchema.safeParse({ ...base, howTo: ['a', 'b'] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, howTo: Array(6).fill('a') }).success).toBe(true);
    expect(techniqueSchema.safeParse({ ...base, howTo: Array(7).fill('a') }).success).toBe(false);
  });

  it('hand desconhecida é erro', () => {
    expect(techniqueSchema.safeParse({ ...base, hand: 'canhota' }).success).toBe(false);
  });

  it('exercises: de 1 a 3, e tab inválida para a afinação é erro', () => {
    expect(techniqueSchema.safeParse({ ...base, exercises: [] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, exercises: Array(4).fill(exercise) }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, exercises: [{ ...exercise, tab: '0.7' }] }).success).toBe(false);
    expect(
      techniqueSchema.safeParse({ ...base, exercises: [{ ...exercise, tab: '0.7', tuning: '7-cordas-padrao' }] }).success,
    ).toBe(true);
    expect(techniqueSchema.safeParse({ ...base, exercises: [{ ...exercise, tab: '5.3{h}' }] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, exercises: [{ ...exercise, subdivision: 5 }] }).success).toBe(false);
  });

  it('examples: no máximo 2, cada um com pelo menos 2 fontes https', () => {
    expect(techniqueSchema.safeParse({ ...base, examples: Array(3).fill(example) }).success).toBe(false);
    const one = { ...example, sources: [example.sources[0]] };
    expect(techniqueSchema.safeParse({ ...base, examples: [one] }).success).toBe(false);
    const http = { ...example, sources: [example.sources[0], { title: 'X', url: 'http://example.com' }] };
    expect(techniqueSchema.safeParse({ ...base, examples: [http] }).success).toBe(false);
    const { outsidePlaylist: _o, ...noFlag } = example;
    expect(techniqueSchema.safeParse({ ...base, examples: [noFlag] }).success).toBe(false);
  });

  it('metronome: bpm e sub válidos', () => {
    expect(techniqueSchema.safeParse({ ...base, metronome: { bpm: 70, sub: 5 } }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, metronome: { bpm: 10, sub: 2 } }).success).toBe(false);
  });

  it('related: tipado, de 1 a 3, e id desconhecido é erro', () => {
    expectTypeOf<z.infer<typeof techniqueSchema>['related']>().toEqualTypeOf<TechniqueId[]>();
    expect(techniqueSchema.safeParse({ ...base, related: ['xyz'] }).success).toBe(false);
    expect(techniqueSchema.safeParse({ ...base, related: [] }).success).toBe(false);
    expect(
      techniqueSchema.safeParse({ ...base, related: ['bend', 'vibrato', 'slide', 'dedilhado'] }).success,
    ).toBe(false);
  });
});

describe('bluesSongSchema', () => {
  const base = {
    song: 'Hide Away',
    artist: 'Freddie King',
    concept: 'Shuffle de 12 compassos em Mi.',
    section: 'o tema',
    level: 4,
    outsidePlaylist: true,
    sources: [
      { title: 'Fonte 1', url: 'https://example.com/1' },
      { title: 'Fonte 2', url: 'https://example.com/2' },
    ],
    order: 1,
  };

  it('aceita uma música válida, com campos opcionais', () => {
    expect(bluesSongSchema.safeParse(base).error?.issues).toBeUndefined();
    const full = { ...base, version: 'gravação de 1960', songId: 'freddie-king--hide-away', conceptIds: ['shuffle-12-compassos'] };
    expect(bluesSongSchema.safeParse(full).error?.issues).toBeUndefined();
  });

  it('recusa música com 1 fonte só', () => {
    expect(bluesSongSchema.safeParse({ ...base, sources: [base.sources[0]] }).success).toBe(false);
  });

  it('recusa fonte sem https://', () => {
    const http = { ...base, sources: [base.sources[0], { title: 'X', url: 'http://example.com' }] };
    expect(bluesSongSchema.safeParse(http).success).toBe(false);
  });

  it('campos obrigatórios, nível 0–7 e order inteiro', () => {
    for (const field of ['song', 'artist', 'concept', 'section', 'outsidePlaylist', 'order', 'level']) {
      const { [field]: _omit, ...rest } = base as Record<string, unknown>;
      expect(bluesSongSchema.safeParse(rest).success, field).toBe(false);
    }
    expect(bluesSongSchema.safeParse({ ...base, song: '' }).success).toBe(false);
    expect(bluesSongSchema.safeParse({ ...base, level: 8 }).success).toBe(false);
    expect(bluesSongSchema.safeParse({ ...base, order: 1.5 }).success).toBe(false);
  });
});
