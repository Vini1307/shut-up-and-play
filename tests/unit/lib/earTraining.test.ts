import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EAR,
  DEFAULT_ITEMS,
  EAR_CHORDS,
  EAR_PRESETS,
  earItemIds,
  earPath,
  earSearch,
  readEarParams,
  type EarMode,
  type EarOptions,
} from '../../../src/lib/earTraining';
import { INTERVALS } from '../../../src/theory';

describe('earTraining: URL', () => {
  it('lista os itens na ordem canônica', () => {
    expect(earItemIds('intervalos')).toEqual(INTERVALS.map((i) => i.id));
    expect(earItemIds('acordes')).toEqual([...EAR_CHORDS]);
  });

  it('o padrão não aparece na URL', () => {
    expect(earSearch(DEFAULT_EAR)).toBe('');
    expect(DEFAULT_ITEMS.intervalos).toEqual(['quinta-justa', 'oitava']);
    expect(DEFAULT_ITEMS.acordes).toEqual(['maior', 'menor']);
  });

  for (const mode of ['intervalos', 'acordes'] as EarMode[]) {
    for (const preset of EAR_PRESETS[mode]) {
      for (const sound of ['subindo', 'descendo', 'juntas'] as const) {
        it(`ida e volta: ${mode} ${preset.id} ${sound}`, () => {
          const o: EarOptions = { mode, items: [...preset.items], sound };
          const search = earSearch(o);
          const { options, canonicalSearch } = readEarParams(search);
          expect(canonicalSearch).toBeNull();
          expect(options.mode).toBe(mode);
          expect(options.items).toEqual([...preset.items]);
          expect(options.sound).toBe(mode === 'acordes' ? 'subindo' : sound);
        });
      }
    }
  }

  it('escreve a URL do exemplo', () => {
    expect(earSearch({ mode: 'acordes', items: ['maior', 'menor', '7'], sound: 'descendo' })).toBe(
      '?modo=acordes&itens=maior,menor,7',
    );
    expect(earSearch({ mode: 'intervalos', items: ['terca-menor', 'terca-maior'], sound: 'descendo' })).toBe(
      '?itens=terca-menor,terca-maior&som=descendo',
    );
  });

  it('itens inválidos caem no padrão e reescrevem a URL', () => {
    const r = readEarParams('?itens=oitava');
    expect(r.options).toEqual(DEFAULT_EAR);
    expect(r.canonicalSearch).toBe('');
    expect(readEarParams('?itens=xis,zeta').options.items).toEqual(['quinta-justa', 'oitava']);
  });

  it('ignora ids desconhecidos e repetidos', () => {
    const r = readEarParams('?itens=oitava,xis,oitava,terca-maior');
    expect(r.options.items).toEqual(['terca-maior', 'oitava']);
    expect(r.canonicalSearch).toBe('?itens=terca-maior,oitava');
  });

  it('canoniza a ordem', () => {
    const r = readEarParams('?itens=oitava,quinta-justa');
    expect(r.options.items).toEqual(['quinta-justa', 'oitava']);
    expect(r.canonicalSearch).toBe('');
  });

  it('o padrão do modo vale para acordes', () => {
    const r = readEarParams('?modo=acordes&itens=dim');
    expect(r.options).toEqual({ mode: 'acordes', items: ['maior', 'menor'], sound: 'subindo' });
    expect(r.canonicalSearch).toBe('?modo=acordes');
  });

  it('acordes perdem o som', () => {
    const r = readEarParams('?modo=acordes&som=descendo');
    expect(r.options.sound).toBe('subindo');
    expect(r.canonicalSearch).toBe('?modo=acordes');
  });

  it('modo e som inválidos caem no padrão', () => {
    expect(readEarParams('?modo=x&som=y').canonicalSearch).toBe('');
    expect(readEarParams('?som=subindo').canonicalSearch).toBe('');
  });

  it('preserva parâmetros alheios', () => {
    const ok = readEarParams('?utm=x');
    expect(ok.options).toEqual(DEFAULT_EAR);
    expect(ok.canonicalSearch).toBeNull();
    const fix = readEarParams('?utm=x&itens=oitava');
    expect(fix.canonicalSearch).toBe('?utm=x');
    expect(readEarParams('?modo=acordes&utm=x').canonicalSearch).toBeNull();
  });

  it('URL canônica com vírgula literal não é reescrita', () => {
    expect(readEarParams('?itens=terca-menor,terca-maior').canonicalSearch).toBeNull();
  });

  it('aceita busca vazia ou só "?"', () => {
    expect(readEarParams('').canonicalSearch).toBeNull();
    expect(readEarParams('?').canonicalSearch).toBeNull();
  });

  it('earPath monta o caminho sem a base', () => {
    expect(earPath({})).toBe('/ouvido/');
    expect(earPath({ mode: 'acordes' })).toBe('/ouvido/?modo=acordes');
    expect(earPath({ sound: 'juntas' })).toBe('/ouvido/?som=juntas');
    expect(earPath({ mode: 'acordes', items: ['maior', 'menor', '7'] })).toBe(
      '/ouvido/?modo=acordes&itens=maior,menor,7',
    );
  });
});
