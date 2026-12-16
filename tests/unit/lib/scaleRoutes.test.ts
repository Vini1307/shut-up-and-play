import { describe, expect, it } from 'vitest';
import {
  SCALE_TYPE_IDS,
  resolveShapeParam,
  resolveTuningParam,
  sameSoundTitle,
  scaleFromSlugs,
  scaleName,
  scalePath,
  scaleStaticPaths,
  scaleTitle,
} from '../../../src/lib/scaleRoutes';
import { ROOTS, noteSymbol } from '../../../src/theory';

describe('scalePath', () => {
  it('usa o prefixo base e o formato /escalas/<raiz>/<tipo>/', () => {
    expect(scalePath('la', 'pentatonica-menor')).toBe('/shut-up-and-play/escalas/la/pentatonica-menor/');
  });
  it('acrescenta afinação e desenho', () => {
    expect(
      scalePath('la', 'pentatonica-menor', { tuning: 'drop-d', shape: 2 }).endsWith(
        '/escalas/la/pentatonica-menor/?afinacao=drop-d&desenho=2',
      ),
    ).toBe(true);
  });
  it('omite afinacao=padrao e desenho vazio', () => {
    expect(scalePath('do', 'maior', { tuning: 'padrao' })).toBe('/shut-up-and-play/escalas/do/maior/');
    expect(scalePath('do', 'maior', { tuning: 'padrao', shape: 3 })).toBe(
      '/shut-up-and-play/escalas/do/maior/?desenho=3',
    );
  });
  it('keepPadrao mantém ?afinacao=padrao explícito (e não muda as outras afinações)', () => {
    expect(scalePath('do', 'maior', { tuning: 'padrao', keepPadrao: true })).toBe(
      '/shut-up-and-play/escalas/do/maior/?afinacao=padrao',
    );
    expect(scalePath('do', 'maior', { tuning: 'drop-d', keepPadrao: true })).toBe(
      '/shut-up-and-play/escalas/do/maior/?afinacao=drop-d',
    );
    expect(scalePath('do', 'maior', { keepPadrao: true })).toBe('/shut-up-and-play/escalas/do/maior/');
  });
});

describe('scaleStaticPaths', () => {
  it('gera 204 caminhos (12 raízes × 17 tipos)', () => {
    const paths = scaleStaticPaths();
    expect(paths).toHaveLength(204);
    expect(new Set(paths.map((p) => p.params.tipo))).toEqual(new Set(SCALE_TYPE_IDS));
    expect(paths[0]!.params.raiz).toBe(paths[0]!.props.rootSlug);
    expect(paths[0]!.params.tipo).toBe(paths[0]!.props.type);
  });
});

describe('scaleFromSlugs', () => {
  it('resolve raiz e tipo', () => {
    const s = scaleFromSlugs('fa-sustenido', 'menor')!;
    expect(noteSymbol(s.tonic)).toBe('F♯');
    expect(s.rootSlug).toBe('fa-sustenido');
    expect(s.type).toBe('menor');
  });
  it('rejeita slugs inválidos', () => {
    expect(scaleFromSlugs('h', 'maior')).toBeNull();
    expect(scaleFromSlugs('la', 'jonio')).toBeNull();
    expect(scaleFromSlugs('constructor', 'maior')).toBeNull();
  });
});

describe('resolveShapeParam', () => {
  it('fora do intervalo cai no braço inteiro e remove o parâmetro', () => {
    expect(resolveShapeParam('?desenho=6', 5)).toEqual({ shape: null, canonicalSearch: '' });
    expect(resolveShapeParam('?desenho=0', 5)).toEqual({ shape: null, canonicalSearch: '' });
    expect(resolveShapeParam('?desenho=abc', 7)).toEqual({ shape: null, canonicalSearch: '' });
    expect(resolveShapeParam('?desenho=2.5', 7)).toEqual({ shape: null, canonicalSearch: '' });
  });
  it('preserva os outros parâmetros ao remover', () => {
    expect(resolveShapeParam('?afinacao=drop-d&desenho=9', 7)).toEqual({
      shape: null,
      canonicalSearch: '?afinacao=drop-d',
    });
  });
  it('válido não reescreve', () => {
    expect(resolveShapeParam('?desenho=2', 5)).toEqual({ shape: 2, canonicalSearch: null });
    expect(resolveShapeParam('?desenho=7', 7)).toEqual({ shape: 7, canonicalSearch: null });
  });
  it('sem parâmetro não reescreve', () => {
    expect(resolveShapeParam('', 5)).toEqual({ shape: null, canonicalSearch: null });
  });
  it('reexporta resolveTuningParam', () => {
    expect(resolveTuningParam('?afinacao=drop-d', 'padrao').tuning).toBe('drop-d');
  });
});

describe('scaleTitle', () => {
  const note = (slug: string) => ROOTS.find((r) => r.slug === slug)!.note;
  it('nome com a tônica em português e ♯/♭ unicode', () => {
    expect(scaleTitle(note('la'), 'pentatonica-menor')).toBe('Lá pentatônica menor');
    expect(scaleTitle(note('do'), 'pentatonica-maior')).toBe('Dó pentatônica maior');
    expect(scaleTitle(note('do'), 'maior')).toBe('Dó maior');
    expect(scaleTitle(note('fa-sustenido'), 'menor')).toBe('Fá♯ menor natural');
    expect(scaleTitle(note('mi-bemol'), 'blues')).toBe('Mi♭ blues');
    expect(scaleTitle(note('mi'), 'frigio-dominante')).toBe('Mi frígio dominante');
    expect(scaleTitle(note('la'), 'menor-harmonica')).toBe('Lá menor harmônica');
    expect(scaleTitle(note('mi'), 'in-sen')).toBe('Mi in-sen');
  });
  it('escreve a tônica com menos acidentes; o slug continua o de ROOTS', () => {
    expect(scaleTitle(note('do-sustenido'), 'maior')).toBe('Ré♭ maior');
    expect(scaleTitle(note('la-bemol'), 'menor')).toBe('Sol♯ menor natural');
    expect(scaleTitle(note('la-bemol'), 'frigio')).toBe('Sol♯ frígio');
    expect(scaleTitle(note('do-sustenido'), 'lidio')).toBe('Ré♭ lídio');
    const s = scaleFromSlugs('la-bemol', 'frigio')!;
    expect(noteSymbol(s.tonic)).toBe('G♯');
    expect(s.rootSlug).toBe('la-bemol');
  });
  it('scaleName: a tônica como foi dada, para comparar na mesma grafia da página', () => {
    expect(scaleName(note('la-bemol'), 'menor')).toBe('Lá♭ menor natural');
  });
  it('sameSoundTitle: o nome pela tônica da URL, só quando a grafia muda', () => {
    expect(sameSoundTitle(note('la-bemol'), 'frigio')).toBe('Lá♭ frígio');
    expect(sameSoundTitle(note('do-sustenido'), 'lidio')).toBe('Dó♯ lídio');
    expect(sameSoundTitle(note('do-sustenido'), 'maior')).toBe('Dó♯ maior');
    expect(sameSoundTitle(note('mi'), 'frigio')).toBeNull();
  });
});
