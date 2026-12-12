import { describe, expect, it } from 'vitest';
import { defaultAccents } from '../../../src/audio/metronome/pattern';
import { DEFAULT_PARAMS, parseParams, toSearch, type MetronomeParams } from '../../../src/audio/metronome/params';

describe('parseParams', () => {
  it('URL inválida volta à faixa ou ao padrão', () => {
    const r = parseParams('?bpm=9999&compasso=xyz&swing=-3&acentos=zz');
    expect(r.params).toEqual({ bpm: 250, meter: '4/4', subdivision: 1, swing: 50, accents: defaultAccents('4/4') });
    expect(r.canonicalSearch).toBe('?bpm=250');
  });
  it('12/8 guarda o swing', () => {
    const r = parseParams('?bpm=80&compasso=12-8&swing=60');
    expect(r.params.meter).toBe('12/8');
    expect(r.params.swing).toBe(60);
    expect(r.canonicalSearch).toBe('?compasso=12-8&swing=60');
  });
  it('aceita sem ? e tolera bpm ruim', () => {
    expect(parseParams('bpm=100').params.bpm).toBe(100);
    expect(parseParams('?bpm=abc').params.bpm).toBe(80);
    expect(parseParams('?bpm=90.6').params.bpm).toBe(91);
    expect(parseParams('?bpm=5').params.bpm).toBe(30);
  });
  it('acentos com tamanho errado voltam ao padrão', () => {
    expect(parseParams('?acentos=an').params.accents).toEqual(defaultAccents('4/4'));
    expect(parseParams('?acentos=amnn').params.accents).toEqual(['a', 'm', 'n', 'n']);
  });
  it('URL canônica ou vazia dá null', () => {
    expect(parseParams('').canonicalSearch).toBeNull();
    expect(parseParams('?bpm=100&sub=2').canonicalSearch).toBeNull();
  });
});

describe('toSearch', () => {
  it('padrão é vazio', () => expect(toSearch(DEFAULT_PARAMS)).toBe(''));
  it('ordem das chaves', () => {
    const p: MetronomeParams = { bpm: 100, meter: '7/8', subdivision: 2, swing: 60, accents: ['a', 'm', 'a', 'n', 'a', 'n', 'n'] };
    expect(toSearch(p)).toBe('?bpm=100&compasso=7-8&sub=2&swing=60&acentos=amanann');
  });
  it('ida e volta', () => {
    const ps: MetronomeParams[] = [
      { bpm: 140, meter: '6/8', subdivision: 1, swing: 50, accents: ['a', 'm'] },
      { bpm: 60, meter: '4/4', subdivision: 4, swing: 67, accents: defaultAccents('4/4') },
      { bpm: 80, meter: '7/8', subdivision: 1, swing: 50, accents: ['a', 'n', 'n', 'n', 'a', 'n', 'n'] },
    ];
    for (const p of ps) expect(parseParams(toSearch(p)).params).toEqual(p);
  });
});

describe('DEFAULT_PARAMS', () => {
  it('é imutável: acentos não podem ser alterados por quem importa o padrão', () => {
    expect(Object.isFrozen(DEFAULT_PARAMS)).toBe(true);
    expect(Object.isFrozen(DEFAULT_PARAMS.accents)).toBe(true);
  });
});
