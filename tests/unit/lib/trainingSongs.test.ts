import { describe, expect, it } from 'vitest';
import { songSchema } from '../../../src/content/schemas';
import { trainingSongs } from '../../../src/lib/trainingSongs';

const level = {
  level: 1,
  tracks: {
    'acordes-ritmo': { conceptIds: ['acordes-abertos'] },
    'riffs-solo': { conceptIds: ['riff-cordas-graves', 'afinar-um-tom-abaixo'] },
  },
};

const entry = (id: string, examples: unknown[], over: Record<string, unknown> = {}) => ({
  id,
  data: songSchema.parse({
    titleOriginal: id,
    artist: 'Banda',
    genre: 'rock',
    key: 'E',
    tuning: 'padrao',
    verified: true,
    sources: [
      { title: 'A', url: 'https://a.example/x', kind: 'tab' },
      { title: 'B', url: 'https://b.example/y', kind: 'cifra' },
    ],
    examples,
    ...over,
  }),
});
const open = { conceptId: 'acordes-abertos', section: 'verso', level: 1 };

describe('trainingSongs', () => {
  it('só entra exemplo de Acordes & Ritmo ou Riffs & Solo do próprio nível, de música verificada', () => {
    const songs = [
      entry('toca', [open]),
      entry('escuta', [{ ...open, conceptId: 'acorde-maior-e-menor' }]),
      entry('outro-nivel', [{ ...open, level: 4 }]),
      entry('rascunho', [open], { verified: false }),
    ];
    expect(trainingSongs(songs, level)).toEqual([
      { id: 'toca', title: 'toca', artist: 'Banda', path: '/musicas/toca/', section: 'verso' },
    ]);
  });

  it('mostra um trecho só, o do primeiro exemplo que serve', () => {
    const songs = [
      entry('x', [
        { ...open, conceptId: 'acorde-maior-e-menor', section: 'abertura' },
        { ...open, conceptId: 'riff-cordas-graves', section: 'riff da intro' },
        { ...open, conceptId: 'afinar-um-tom-abaixo', section: 'afinação da música inteira' },
      ]),
    ];
    expect(trainingSongs(songs, level)[0]!.section).toBe('riff da intro');
  });

  it('`training` no exemplo: texto troca o trecho, false deixa o exemplo de fora', () => {
    const songs = [
      entry('parte', [{ ...open, training: 'só o começo' }]),
      entry('dificil', [{ ...open, training: false }]),
    ];
    expect(trainingSongs(songs, level).map((s) => [s.id, s.section])).toEqual([['parte', 'só o começo']]);
  });

  it('afinação diferente da padrão vai com o nome e a página', () => {
    expect(trainingSongs([entry('x', [open], { tuning: 'd-padrao' })], level)[0]!.tuning).toEqual({
      name: 'Um tom abaixo (D padrão)',
      path: '/afinacoes/d-padrao/',
    });
  });
});
