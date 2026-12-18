import { describe, expect, it } from 'vitest';
import {
  chordFromSlugs,
  chordPath,
  chordStaticPaths,
  resolveTuningParam,
  rootSlugForNote,
} from '../../../src/lib/chordRoutes';
import { noteSymbol, parseNote } from '../../../src/theory';

describe('chordStaticPaths', () => {
  it('gera 240 páginas: 12 raízes × 20 tipos, extensões incluídas', () => {
    const paths = chordStaticPaths();
    expect(paths).toHaveLength(240);
    const tipos = new Set(paths.map((p) => p.params.tipo));
    expect(tipos.size).toBe(20);
    for (const ext of ['9', '11', '13', '7-sustenido-9']) expect(tipos.has(ext)).toBe(true);
    expect(paths[0]!.params.raiz).toBe(paths[0]!.props.rootSlug);
    expect(paths[0]!.params.tipo).toBe(paths[0]!.props.quality);
  });
});

describe('chordPath', () => {
  it('usa o prefixo base', () => {
    expect(chordPath('la', 'menor')).toBe('/shut-up-and-play/acordes/la/menor/');
  });
  it('acrescenta a afinação, exceto a padrão', () => {
    expect(chordPath('la', 'menor', 'drop-d').endsWith('?afinacao=drop-d')).toBe(true);
    expect(chordPath('la', 'menor', 'padrao')).toBe('/shut-up-and-play/acordes/la/menor/');
  });
});

describe('resolveTuningParam', () => {
  it('alias → ID canônico, reescrevendo a URL', () => {
    expect(resolveTuningParam('?afinacao=drop-d-bemol', 'padrao')).toEqual({
      tuning: 'drop-c-sustenido',
      canonicalSearch: '?afinacao=drop-c-sustenido',
    });
  });
  it('inválido cai para o fallback e é removido', () => {
    expect(resolveTuningParam('?afinacao=xyz', 'drop-d')).toEqual({
      tuning: 'drop-d',
      canonicalSearch: '',
    });
  });
  it('sem parâmetro não reescreve', () => {
    expect(resolveTuningParam('', 'padrao')).toEqual({ tuning: 'padrao', canonicalSearch: null });
  });
  it('ID canônico não reescreve', () => {
    expect(resolveTuningParam('?afinacao=drop-d', 'padrao')).toEqual({
      tuning: 'drop-d',
      canonicalSearch: null,
    });
  });
});

describe('chordFromSlugs', () => {
  it('resolve raiz e tipo', () => {
    const c = chordFromSlugs('si-bemol', '7m')!;
    expect(noteSymbol(c.root)).toBe('B♭');
    expect(c.rootSlug).toBe('si-bemol');
    expect(c.quality).toBe('7m');
  });
  it('resolve as extensões', () => {
    expect(chordFromSlugs('la', '9')).toMatchObject({ rootSlug: 'la', quality: '9' });
    expect(chordFromSlugs('mi', '7-sustenido-9')?.quality).toBe('7-sustenido-9');
  });
  it('rejeita raiz ou tipo inválido', () => {
    expect(chordFromSlugs('h', 'menor')).toBeNull();
    expect(chordFromSlugs('la', '15')).toBeNull();
    expect(chordFromSlugs('constructor', 'menor')).toBeNull();
  });
});

describe('rootSlugForNote', () => {
  it('enarmonia aponta para a raiz canônica', () => {
    expect(rootSlugForNote(parseNote('Db')!)).toBe('do-sustenido');
    expect(rootSlugForNote(parseNote('A#')!)).toBe('si-bemol');
    expect(rootSlugForNote(parseNote('C')!)).toBe('do');
  });
});
